"""Extended report renderer for Phase 2 demo incidents.

Extends the existing ir_agent.report.renderer by enriching the report
payload with detection/correlation/containment context from the demo
workflow.  The existing render_report() function is called unchanged.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from ir_agent.report.renderer import render_report
from ir_agent.orchestrator import InvestigationResult
from correlation.engine import CorrelatedIncident
from detection.engine import Incident


def render_demo_report(
    result: InvestigationResult,
    correlated: CorrelatedIncident,
    containment_result: dict[str, Any] | None,
    html_path: Path,
    json_path: Path,
) -> None:
    """
    Render the full demo report combining:
      - InvestigationResult (from existing GenAI pipeline)
      - CorrelatedIncident (detection + correlation context)
      - Containment result (simulated response action)

    The HTML report is the CDR template, enriched with
    demo-specific sections and structured metrics.
    The JSON report is extended with additional demo keys.
    """
    demo_payload = _build_demo_payload(correlated, containment_result)
    demo_prefix = _build_demo_prefix(correlated, containment_result)

    # Temporarily patch the final_message to include demo context
    original_msg = result.final_message
    result.final_message = demo_prefix + ("\n\n" + original_msg if original_msg else "")

    # Let the existing renderer do the heavy lifting with structured demo context
    render_report(result, html_path=html_path, json_path=json_path, demo=demo_payload)

    # Restore original message
    result.final_message = original_msg

    # Extend the JSON report with demo-specific data
    existing = json.loads(json_path.read_text(encoding="utf-8"))
    existing["demo"] = demo_payload
    json_path.write_text(json.dumps(existing, indent=2, default=str), encoding="utf-8")


def _build_demo_prefix(
    correlated: CorrelatedIncident,
    containment_result: dict[str, Any] | None,
) -> str:
    """Build a rich text block summarizing detection + containment."""
    inc = correlated.incident
    lines = [
        "=" * 60,
        "CLOUD DETECTION & RESPONSE — INCIDENT REPORT",
        "Generative AI-Based Cloud Detection and Response System",
        "=" * 60,
        "",
        f"Incident ID  : {inc.incident_id}",
        f"Scenario     : {inc.scenario_id}",
        f"Severity     : {inc.severity}",
        f"Status       : {inc.status}",
        f"Detected At  : {inc.detected_at}",
        "",
        "── Detection ──────────────────────────────────────────",
        f"Rule         : {inc.rule_name}",
        f"Description  : {inc.rule_description}",
        f"Actor        : {inc.actor}",
        f"Source IP    : {inc.source_ip}",
        f"Events Seen  : {', '.join(inc.event_types_seen)}",
        "",
        "── Correlated Timeline ─────────────────────────────────",
        f"Total Events : {correlated.event_count}",
        f"Services     : {', '.join(correlated.unique_services)}",
        f"Resources    : {', '.join(correlated.unique_resources[:5])}",
        "",
    ]

    for i, step in enumerate(correlated.timeline, 1):
        lines.append(
            f"  [{i:02d}] {step['timestamp'][:19]}Z  "
            f"{step['event_type']:<22} "
            f"service={step['cloud_service']:<6} "
            f"severity={step['severity']}"
        )

    lines += [""]

    if containment_result:
        lines += [
            "── Containment Response ─────────────────────────────────",
            f"Action       : {containment_result.get('display', containment_result.get('action_name', 'N/A'))}",
            f"Success      : {containment_result.get('success', False)}",
            f"New Status   : {containment_result.get('new_status', 'N/A')}",
            "",
        ]

    lines += [
        "── GenAI Investigation Narrative ───────────────────────",
        "",
    ]

    return "\n".join(lines)


def _build_demo_payload(
    correlated: CorrelatedIncident,
    containment_result: dict[str, Any] | None,
) -> dict[str, Any]:
    """Build the demo-specific JSON payload."""
    inc = correlated.incident
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "incident": inc.to_dict(),
        "correlation": {
            "event_count": correlated.event_count,
            "unique_services": correlated.unique_services,
            "unique_resources": correlated.unique_resources,
            "timeline": correlated.timeline,
        },
        "containment": containment_result,
    }
