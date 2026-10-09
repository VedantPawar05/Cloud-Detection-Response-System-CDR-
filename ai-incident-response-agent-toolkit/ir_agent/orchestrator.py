"""The IR-agent investigation loop.

Runs a local LLM (Ollama) tool-use loop:
1. Load the cloud's specialist system prompt + tenant profile.
2. Build the tool definitions from `config/tools.yaml`.
3. Seed the conversation with the Point A signal.
4. Loop:
     - Call local LLM with available tools listed explicitly with schemas.
     - For each requested tool_call in the response, execute the tool and
       append the result. Track staged-containment actions separately so
       the report can render an approval gate for each.
     - Stop when model returns no tool calls or exhausts MAX_ITERATIONS.
5. Hand the final assistant message off to the report builder.

DEVEL GROUP · Red Spears Labs · https://www.devel.group · Apache-2.0
"""

from __future__ import annotations

import inspect
import json
import logging
import os
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any

from ir_agent.config import (
    ToolSpec,
    detect_cloud,
    load_system_prompt,
    load_tenant,
    load_tools,
    tool_by_name,
)
from ir_agent.graph.builder import build_graph_from_events
from ir_agent.graph.schema import Investigation
from ir_agent.llm.client import DEFAULT_MODEL, LocalLLMClient, get_client

log = logging.getLogger("ir_agent.orchestrator")

# Default to 15 iterations for small local models — reduces runaway loops.
MAX_ITERATIONS = int(os.environ.get("IR_AGENT_MAX_ITERATIONS", "15"))
# How many times the same tool+args may repeat before we break out.
MAX_TOOL_REPEATS = int(os.environ.get("IR_AGENT_MAX_TOOL_REPEATS", "2"))
# After this many successful tool calls, inject a forced synthesis prompt.
FORCE_SYNTHESIS_AFTER = int(os.environ.get("IR_AGENT_FORCE_SYNTHESIS_AFTER", "5"))


@dataclass
class StagedAction:
    """A containment action the model proposed but did NOT execute."""
    tool_id: str
    parameters: dict[str, Any]
    result: dict[str, Any]
    proposed_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


@dataclass
class InvestigationResult:
    cloud: str
    signal: dict[str, Any]
    iterations: int
    final_message: str
    tool_calls: list[dict[str, Any]]
    staged_actions: list[StagedAction]
    investigation: Investigation | None = None
    stopped_reason: str = "end_turn"


def investigate(
    signal: dict[str, Any],
    *,
    cloud: str | None = None,
    enrich: list[str] | None = None,
    sample_telemetry: bool = False,
) -> InvestigationResult:
    """Run a full investigation starting from a Point A signal.

    Args:
        signal: the Point A JSON dict.
        cloud: 'aws' | 'azure' | 'gcp' | 'windows' (forces routing).
            If None, inferred from the signal field set.
        enrich: list of enrichment provider IDs to enable. None = all,
            [] = none. Use `parse_enrich_flag` on the CLI string.
        sample_telemetry: when True, telemetry tools read from
            sample-telemetry/ instead of making live cloud SDK calls.
    """
    cloud = cloud or detect_cloud(signal)
    log.info(
        "starting investigation cloud=%s enrich=%s sample=%s",
        cloud, enrich if enrich is not None else "all", sample_telemetry,
    )

    tenant = load_tenant(cloud)
    specs = load_tools(cloud=cloud, enrich=enrich)
    system_prompt = _build_system_prompt(cloud, tenant, specs)

    client = get_client()
    ollama_tools = [s.to_ollama_tool() for s in specs]

    # Sample-mode flag tells telemetry tools to read from sample-telemetry/
    # instead of calling the live cloud SDK.
    if sample_telemetry:
        os.environ["IR_AGENT_SAMPLE_MODE"] = "1"

    messages: list[dict[str, Any]] = [
        {
            "role": "user",
            "content": _initial_user_message(signal, cloud, tenant, specs),
        }
    ]

    tool_calls: list[dict[str, Any]] = []
    staged_actions: list[StagedAction] = []
    final_text = ""
    stopped_reason = "end_turn"
    iterations = 0

    # Duplicate-call detection: tracks (tool_id, frozen_args) -> repeat count
    recent_call_counts: dict[tuple[str, str], int] = {}
    # Accumulated evidence summary sent to the model (compressed)
    evidence_lines: list[str] = []

    for iterations in range(1, MAX_ITERATIONS + 1):
        log.info("Starting investigation loop iteration %d/%d", iterations, MAX_ITERATIONS)

        # After enough evidence, force a synthesis instead of another tool call
        if len(tool_calls) >= FORCE_SYNTHESIS_AFTER:
            log.info(
                "Collected %d tool results — forcing final report synthesis.",
                len(tool_calls),
            )
            evidence_block = "\n".join(evidence_lines)
            synthesis_msg = (
                f"You have now collected enough evidence ({len(tool_calls)} tool results).\n\n"
                f"Evidence summary:\n{evidence_block}\n\n"
                f"STOP calling tools. Write the final six-section incident report now. "
                f"Do NOT output any JSON tool call. Output only the report text."
            )
            messages.append({"role": "user", "content": synthesis_msg})
            try:
                synth_response = client.generate_chat(
                    system_prompt=system_prompt,
                    messages=messages,
                    tools=None,  # no tools offered — force text response
                )
            except Exception as exc:
                log.error("Final synthesis LLM call failed: %s", exc)
                break
            if synth_response.content:
                final_text = synth_response.content
                log.info("Synthesis complete. response_len=%d", len(final_text))
            stopped_reason = "end_turn"
            break

        try:
            response = client.generate_chat(
                system_prompt=system_prompt,
                messages=messages,
                tools=ollama_tools,
            )
        except Exception as exc:
            log.error("LLM call failed on iteration %d: %s", iterations, exc)
            raise

        log.info(
            "iter=%d finish_reason=%s tool_calls=%d response_len=%d",
            iterations,
            response.finish_reason,
            len(response.tool_calls),
            len(response.content),
        )

        if response.content:
            final_text = response.content

        messages.append({"role": "assistant", "content": response.content})

        if not response.tool_calls:
            log.info("No further tool calls requested by local LLM. Ending investigation loop.")
            break

        # Execute each tool call the model requested
        tool_result_parts: list[str] = []
        stop_due_to_repeat = False

        for tc in response.tool_calls:
            # Duplicate-call check
            call_key = (tc.name, json.dumps(tc.arguments, sort_keys=True, default=str))
            repeat_count = recent_call_counts.get(call_key, 0) + 1
            recent_call_counts[call_key] = repeat_count
            if repeat_count > MAX_TOOL_REPEATS:
                log.warning(
                    "Tool '%s' with same args repeated %d times — breaking loop to avoid spinning.",
                    tc.name, repeat_count,
                )
                stop_due_to_repeat = True
                break

            spec = tool_by_name(specs, tc.name)
            tool_result = _execute_tool(spec, tc.arguments)

            effective_id = spec.id if spec else tc.name
            tool_calls.append(
                {
                    "tool_id": effective_id,
                    "params": tc.arguments,
                    "result": tool_result,
                }
            )

            if spec and spec.destructive:
                staged_actions.append(
                    StagedAction(
                        tool_id=spec.id,
                        parameters=tc.arguments,
                        result=tool_result,
                    )
                )

            result_str = json.dumps(tool_result, default=str)
            tool_result_parts.append(
                f"Tool '{effective_id}' result:\n```json\n{result_str}\n```"
            )
            # Keep compressed evidence for final synthesis
            evidence_lines.append(f"- {effective_id}({tc.arguments}): {result_str[:300]}")

        if stop_due_to_repeat:
            log.info("Forcing synthesis after repeated tool call.")
            stopped_reason = "repeated_tool"
            break

        if not tool_result_parts:
            break

        # Batch all tool results into one user message with clear guidance
        combined_results = "\n\n".join(tool_result_parts)
        tool_msg = (
            f"{combined_results}\n\n"
            f"Based on these results, continue the investigation. "
            f"Call a DIFFERENT tool or a tool with different arguments if you need more evidence, "
            f"or write the final six-section incident report if the investigation is complete.\n"
            f"When calling a tool, output ONLY a JSON block with 'tool' and 'arguments' keys — "
            f"using the exact parameter names listed in the tool schema above."
        )
        messages.append({"role": "user", "content": tool_msg})

    else:
        log.warning("hit iteration budget MAX_ITERATIONS=%d", MAX_ITERATIONS)
        stopped_reason = "iteration_budget"

    # Ensure a comprehensive, evidence-based final report narrative is generated
    is_structured_report = (
        bool(final_text)
        and "Executive Summary" in final_text
        and ("Attack Sequence" in final_text or "Timeline" in final_text)
        and ("Response" in final_text or "Containment" in final_text)
        and not final_text.strip().startswith("```json")
    )

    if not is_structured_report:
        log.info("Generating comprehensive evidence-based incident narrative synthesis...")
        evidence_block = "\n".join(evidence_lines) if evidence_lines else "No external tool queries executed. Base findings on correlated telemetry timeline."
        
        # Extract timeline summary from signal if available
        timeline_summary = ""
        timeline_events = signal.get("timeline_events")
        if timeline_events and isinstance(timeline_events, list):
            tl_lines = []
            for ev in timeline_events:
                tl_lines.append(
                    f"- Step {ev.get('step')}: [{ev.get('status')}] {ev.get('event_type')} "
                    f"service={ev.get('service')} resource={ev.get('resource')} "
                    f"details={ev.get('details')}"
                )
            timeline_summary = "\n".join(tl_lines)
        elif signal.get("correlated_timeline"):
            timeline_summary = signal.get("correlated_timeline", "")

        synthesis_msg = (
            "Investigation evidence gathering is complete.\n\n"
            f"### Correlated Telemetry & Event Timeline:\n{timeline_summary}\n\n"
            f"### Tool Query Results:\n{evidence_block}\n\n"
            "Now produce the definitive, evidence-based Cloud Incident Investigation Report based ONLY on observed facts.\n\n"
            "Your report MUST include the following structured sections:\n"
            "### 1. Executive Summary\n"
            "4-6 concise sentences describing what occurred, identity involved, source IP, credential compromise mechanism, and current status.\n\n"
            "### 2. Attack Sequence & Timeline Analysis\n"
            "Chronological breakdown of each step (e.g. ConsoleLogin -> AssumeRole -> ListBuckets -> ListObjects -> GetObject -> CreateAccessKey), explicitly distinguishing SUCCESSFUL operations from DENIED/BLOCKED operations.\n\n"
            "### 3. Affected Identities & Resources\n"
            "Compromised IAM user/actor, assumed roles, targeted S3 buckets, and specific sensitive files accessed.\n\n"
            "### 4. Observed Impact & Sensitive Actions\n"
            "Concrete impact (sensitive financial data accessed vs blocked persistence attempts).\n\n"
            "### 5. Threat & ATT&CK Analysis\n"
            "Threat mechanism with MITRE ATT&CK techniques (e.g. T1078.004, T1580, T1530, T1098.001).\n\n"
            "### 6. Recommended Controlled Response\n"
            "Specific containment measures (disable compromised IAM user, revoke session credentials, terminate active sessions).\n\n"
            "Strict Guidelines:\n"
            "- Base all findings STRICTLY on actual event evidence above.\n"
            "- Do NOT invent unobserved resources, IPs, or users.\n"
            "- If CreateAccessKey or any action was denied/blocked, state clearly that it was DENIED.\n"
            "- Do NOT output conversational filler (e.g. 'Sure', 'Here is the report'). Start directly with '### 1. Executive Summary'."
        )
        messages.append({"role": "user", "content": synthesis_msg})
        try:
            synth_response = client.generate_chat(
                system_prompt=system_prompt,
                messages=messages,
                tools=None,
            )
            if synth_response.content and len(synth_response.content.strip()) > 30:
                final_text = synth_response.content
                log.info("Final synthesis complete. response_len=%d", len(final_text))
        except Exception as exc:
            log.error("Final synthesis LLM call failed: %s", exc)

    investigation = build_graph_from_events(
        cloud=cloud,
        signal=signal,
        tool_calls=tool_calls,
        narrative=final_text,
    )

    return InvestigationResult(
        cloud=cloud,
        signal=signal,
        iterations=iterations,
        final_message=final_text,
        tool_calls=tool_calls,
        staged_actions=staged_actions,
        investigation=investigation,
        stopped_reason=stopped_reason,
    )


def _build_system_prompt(cloud: str, tenant: dict[str, Any], specs: list[ToolSpec]) -> str:
    """Compose the master contract + cloud specialist + tenant profile + tool schema guide."""
    master = load_system_prompt("ir-agent")
    specialist = load_system_prompt(f"{cloud}-ir")
    tenant_json = json.dumps(tenant, indent=2, default=str)

    # Build detailed tool schema listing so the model knows exact parameter names
    tool_schema_lines: list[str] = []
    for s in specs:
        props = s.input_schema.get("properties", {})
        required = s.input_schema.get("required", [])
        param_descs = []
        for param_name, param_meta in props.items():
            req_marker = " (required)" if param_name in required else " (optional)"
            ptype = param_meta.get("type", "string")
            pdesc = param_meta.get("description", "")
            penum = param_meta.get("enum")
            if penum:
                pdesc += f" One of: {penum}"
            param_descs.append(f"    - \"{param_name}\" ({ptype}{req_marker}): {pdesc}")
        params_block = "\n".join(param_descs) if param_descs else "    (no parameters)"
        first_desc_line = s.description.strip().splitlines()[0]
        tool_schema_lines.append(
            f"Tool: {s.id}\n"
            f"  Description: {first_desc_line}\n"
            f"  Parameters:\n{params_block}"
        )

    tool_schema = "\n\n".join(tool_schema_lines)

    example_json = json.dumps(
        {
            "tool": "aws.cloudtrail.lookup",
            "arguments": {
                "attribute": "AccessKeyId",
                "value": "AKIASIM-CREDENTIAL-COMPROMISE",
            },
        },
        indent=2,
    )

    return (
        f"{master}\n\n---\n\n"
        f"{specialist}\n\n---\n\n"
        f"## CURRENT TENANT PROFILE\n\n"
        f"```json\n{tenant_json}\n```\n\n"
        f"---\n\n"
        f"## AVAILABLE INVESTIGATION TOOLS\n\n"
        f"{tool_schema}\n\n"
        f"---\n\n"
        f"## HOW TO CALL A TOOL\n\n"
        f"To execute a tool, output ONLY a JSON code block with this exact structure. "
        f"You MUST use the exact parameter names listed in the tool schema above.\n\n"
        f"```json\n{example_json}\n```\n\n"
        f"After tool results are returned to you, either call the next tool or write the final report.\n"
    )


def _initial_user_message(
    signal: dict[str, Any], cloud: str, tenant: dict[str, Any], specs: list[ToolSpec]
) -> str:
    # Extract useful values from signal
    actor = signal.get("actor", "")
    source_ip = signal.get("source_ip", "")
    detection_rule = signal.get("detection_rule", "")
    severity = signal.get("severity", "")
    event_count = signal.get("event_count", "")

    # Build timeline view if available
    timeline_view = ""
    timeline_events = signal.get("timeline_events")
    if timeline_events and isinstance(timeline_events, list):
        lines = ["\n### Correlated Event Timeline (Observed Telemetry):"]
        for ev in timeline_events:
            step = ev.get("step", "-")
            etype = ev.get("event_type", "")
            svc = ev.get("service", "")
            res = ev.get("resource", "")
            status = ev.get("status", "SUCCESS")
            details = ev.get("details", "")
            detail_str = f" ({details})" if details else ""
            lines.append(f"- Step {step}: [{status}] {etype} on {svc}:{res}{detail_str}")
        timeline_view = "\n".join(lines) + "\n"

    access_key = signal.get("access_key_id", "")
    first_hint = ""
    if access_key:
        first_hint = (
            f"\nStart by calling `aws.cloudtrail.lookup` with "
            f"attribute=\"AccessKeyId\" and value=\"{access_key}\" "
            f"to examine the detailed audit telemetry."
        )
    elif actor:
        first_hint = (
            f"\nStart by calling `aws.cloudtrail.lookup` with "
            f"attribute=\"Username\" and value=\"{actor}\" "
            f"to examine the detailed audit telemetry."
        )
    else:
        first_hint = "\nBegin the investigation by querying the relevant telemetry tools for this signal."

    return (
        f"# POINT A — INVESTIGATION REQUEST\n\n"
        f"Cloud: **{cloud.upper()}**\n"
        f"Severity: **{severity}** | Actor: **{actor}** | Source IP: **{source_ip}**\n"
        f"Detection Rule: **{detection_rule}** ({event_count} correlated events)\n\n"
        f"## Triggering Signal Context\n\n"
        f"```json\n{json.dumps(signal, indent=2, default=str)}\n```\n"
        f"{timeline_view}\n"
        f"## Instructions\n"
        f"1. Run the investigation loop using available tools to validate and expand on the evidence.\n"
        f"2. Note all confirmed actions, identifying affected resources, sensitive files, and distinguishing SUCCESS from DENIED operations.\n"
        f"3. When tool results are returned or investigation is complete, output the final structured incident report.\n"
        f"4. When calling a tool, output ONLY a JSON block with keys 'tool' and 'arguments' matching the tool schemas.\n"
        f"{first_hint}\n"
    )


def _execute_tool(spec: ToolSpec | None, params: dict[str, Any]) -> dict[str, Any]:
    if spec is None:
        return {"error": "unknown tool — not in allowed tool list"}
    try:
        log.info("tool=%s params=%s", spec.id, list(params.keys()))
        fn = spec.callable
        sig = inspect.signature(fn)
        valid_args = set(sig.parameters.keys())

        normalized = dict(params)

        # Normalize common LLM parameter aliasing for telemetry & enrichment tools
        if spec.id in ("aws.cloudtrail.lookup", "aws__cloudtrail__lookup"):
            # If the model passed specific key names instead of attribute/value
            if "attribute" not in normalized or "value" not in normalized:
                for key in ("AccessKeyId", "Username", "EventName", "EventSource", "ResourceName", "EventId"):
                    if key in normalized:
                        normalized["attribute"] = key
                        normalized["value"] = str(normalized.pop(key))
                        break
                    if key.lower() in normalized:
                        normalized["attribute"] = key
                        normalized["value"] = str(normalized.pop(key.lower()))
                        break
                if "access_key_id" in normalized:
                    normalized["attribute"] = "AccessKeyId"
                    normalized["value"] = str(normalized.pop("access_key_id"))
                elif "user_name" in normalized or "username" in normalized:
                    normalized["attribute"] = "Username"
                    normalized["value"] = str(normalized.pop("user_name", normalized.pop("username", "")))
                elif "actor" in normalized:
                    normalized["attribute"] = "Username"
                    normalized["value"] = str(normalized.pop("actor"))
                elif "event_name" in normalized:
                    normalized["attribute"] = "EventName"
                    normalized["value"] = str(normalized.pop("event_name"))

            # Safe fallbacks if still missing
            if "attribute" not in normalized or not normalized["attribute"]:
                normalized["attribute"] = "Username"
            if "value" not in normalized or not normalized["value"] or normalized["value"] in ("<value_value>", "<attribute_value>"):
                normalized["value"] = "test-attacker"

        if "indicator" in valid_args and "indicator" not in normalized:
            for alt in ("parameter", "value", "target", "ip", "domain", "hash", "url", "indicator_value"):
                if alt in normalized:
                    normalized["indicator"] = normalized.pop(alt)
                    break
        if "ip" in valid_args and "ip" not in normalized:
            for alt in ("indicator", "target", "value", "ip_address", "address"):
                if alt in normalized:
                    normalized["ip"] = normalized.pop(alt)
                    break
        if "attribute" in valid_args and "attribute" not in normalized:
            for alt in ("filter_attribute", "lookup_attribute", "lookup_by"):
                if alt in normalized:
                    normalized["attribute"] = normalized.pop(alt)
                    break
        if "value" in valid_args and "value" not in normalized:
            for alt in ("filter_value", "lookup_value", "query_value"):
                if alt in normalized:
                    normalized["value"] = normalized.pop(alt)
                    break

        # Strip parameters not accepted by the function
        has_varkw = any(p.kind == inspect.Parameter.VAR_KEYWORD for p in sig.parameters.values())
        if not has_varkw:
            filtered_params = {k: v for k, v in normalized.items() if k in valid_args}
        else:
            filtered_params = normalized

        result = fn(**filtered_params)
        if not isinstance(result, dict):
            result = {"value": result}
        return result
    except Exception as exc:  # noqa: BLE001 — return errors to model
        log.exception("tool failure: %s", spec.id)
        return {"error": str(exc), "type": type(exc).__name__}
