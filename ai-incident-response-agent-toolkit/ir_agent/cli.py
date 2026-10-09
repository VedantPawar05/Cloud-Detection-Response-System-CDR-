"""ir-agent CLI entrypoint.

  ir-agent investigate --signal alerts/aws-guardduty-cred-exfil.json
  ir-agent investigate --signal <file> --cloud aws --enrich vt,abuseipdb,shodan
  ir-agent investigate --signal <file> --sample      # runs against sample-telemetry/

  ir-agent demo --scenario credential_compromise
  ir-agent demo --scenario credential_compromise --fast --yes
  ir-agent demo --mode external --cloud-url http://localhost:9000

DEVEL GROUP · Red Spears Labs · https://www.devel.group · Apache-2.0
"""

from __future__ import annotations

import json
import logging
import os
import sys
from pathlib import Path

# Ensure UTF-8 output on Windows so Unicode characters in report paths print safely.
if sys.stdout.encoding and sys.stdout.encoding.lower() not in ("utf-8", "utf8"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[union-attr]
    except Exception:
        pass

import click
from rich.console import Console
from rich.logging import RichHandler

import time

from ir_agent.config import parse_enrich_flag
from ir_agent.orchestrator import investigate
from ir_agent.report.renderer import render_report

console = Console()


@click.group()
@click.option(
    "--log-level",
    default=os.environ.get("IR_AGENT_LOG_LEVEL", "INFO"),
    type=click.Choice(["DEBUG", "INFO", "WARNING", "ERROR"], case_sensitive=False),
)
def main(log_level: str) -> None:
    """AI-driven incident response — reconstruct, map, contain."""
    logging.basicConfig(
        level=log_level.upper(),
        format="%(message)s",
        datefmt="%H:%M:%S",
        handlers=[RichHandler(console=console, rich_tracebacks=True, show_path=False)],
    )


@main.command("investigate")
@click.option(
    "--signal",
    "signal_path",
    type=click.Path(exists=True, dir_okay=False, path_type=Path),
    required=True,
    help="Path to the Point A signal JSON file.",
)
@click.option(
    "--cloud",
    type=click.Choice(["aws", "azure", "gcp", "windows"], case_sensitive=False),
    default=None,
    help="Force routing — aws / azure / gcp / windows. Inferred from the signal when omitted.",
)
@click.option(
    "--enrich",
    "enrich_raw",
    type=str,
    default=None,
    help="Enrichment subset. Comma-separated provider IDs (virustotal, "
         "abuseipdb, shodan, malwarebazaar, yara), short aliases "
         "(vt, ai, sh, mb), 'all' (default), or 'none' to disable.",
)
@click.option(
    "--sample/--live",
    default=False,
    help="Use the synthetic breach dataset under sample-telemetry/ "
         "(no live cloud calls). Default: --live.",
)
@click.option(
    "--out",
    "out_dir",
    type=click.Path(file_okay=False, path_type=Path),
    default=Path(os.environ.get("IR_AGENT_OUTPUT_DIR", "./out")),
    help="Output directory for report.html and report.json.",
)
def investigate_cmd(
    signal_path: Path,
    cloud: str | None,
    enrich_raw: str | None,
    sample: bool,
    out_dir: Path,
) -> None:
    """Reconstruct the attack path starting at Point A."""
    signal = json.loads(signal_path.read_text(encoding="utf-8"))

    try:
        enrich = parse_enrich_flag(enrich_raw)
    except ValueError as exc:
        raise click.BadParameter(str(exc), param_hint="--enrich")

    cloud_lbl = (cloud or "auto").upper()
    enrich_lbl = "all" if enrich is None else (",".join(enrich) if enrich else "none")
    console.rule(
        f"[bold cyan]validating... expanding... mapping ATT&CK... "
        f"[dim](cloud={cloud_lbl} · enrich={enrich_lbl})[/dim]"
    )
    result = investigate(
        signal=signal,
        cloud=cloud.lower() if cloud else None,
        enrich=enrich,
        sample_telemetry=sample,
    )
    console.rule(f"[bold green]reconstruction complete · {result.iterations} iterations")

    out_dir.mkdir(parents=True, exist_ok=True)
    html_path = out_dir / "report.html"
    json_path = out_dir / "report.json"

    render_report(result, html_path=html_path, json_path=json_path)

    console.print(f"[bold]Attack path reconstructed ->[/bold] {html_path}")
    console.print(f"[bold]Machine-readable graph    ->[/bold] {json_path}")
    if result.staged_actions:
        console.print(
            f"\n[bold yellow]{len(result.staged_actions)} containment actions staged "
            f"pending human approval.[/bold yellow]"
        )


@main.command("demo")
@click.option(
    "--scenario",
    type=click.Choice(["credential_compromise"]),
    default="credential_compromise",
    show_default=True,
    help="Attack scenario to execute.",
)
@click.option(
    "--mode",
    type=click.Choice(["auto", "external", "local"]),
    default="auto",
    show_default=True,
    help="Integration mode: 'external' (Project 1 Simulated Cloud), 'local' (offline fallback), or 'auto'.",
)
@click.option(
    "--cloud-url",
    default=os.environ.get("SIMULATED_CLOUD_URL", "http://localhost:9000"),
    show_default=True,
    help="Base URL for external Simulated Cloud environment.",
)
@click.option(
    "--fast",
    is_flag=True,
    default=False,
    help="Run without inter-event delays.",
)
@click.option(
    "--yes",
    "auto_approve",
    is_flag=True,
    default=False,
    help="Auto-approve containment (non-interactive mode for CI/testing).",
)
@click.option(
    "--out",
    "out_dir",
    type=click.Path(file_okay=False, path_type=Path),
    default=Path(os.environ.get("IR_AGENT_OUTPUT_DIR", "./out")),
    help="Output directory for report.html and report.json.",
)
def demo_cmd(
    scenario: str,
    mode: str,
    cloud_url: str,
    fast: bool,
    auto_approve: bool,
    out_dir: Path,
) -> None:
    """Run the Cloud Detection & Response demo workflow."""
    from simulator.event_store import EventStore
    from detection.engine import DetectionEngine
    from correlation.engine import CorrelationEngine
    from ir_agent.genai_bridge import run_genai_investigation
    from ir_agent.response_actions import get_recommended_action, execute_action, PREDEFINED_ACTIONS
    from ir_agent.report.demo_renderer import render_demo_report

    out_dir.mkdir(parents=True, exist_ok=True)
    delay = 0.0 if fast else 1.0
    store_path = out_dir / "events.jsonl"
    store = EventStore(store_path)
    store.clear()

    # Determine execution mode (external vs local)
    use_external = False
    cloud_client = None

    if mode in ("auto", "external"):
        try:
            from ir_agent.cloud.client import SimulatedCloudClient
            cloud_client = SimulatedCloudClient(base_url=cloud_url, timeout=3.0)
            cloud_client.get_cloud_overview()
            use_external = True
        except Exception as exc:
            if mode == "external":
                console.print(f"[bold red][ERROR][/bold red] External Simulated Cloud is unreachable at {cloud_url}: {exc}")
                sys.exit(1)
            else:
                console.print(f"[dim][INFO] External cloud not detected at {cloud_url}. Falling back to local offline mode.[/dim]")
                use_external = False

    # ── Banner ────────────────────────────────────────────────────────────
    console.print()
    console.rule("[bold cyan]CLOUD DETECTION & RESPONSE DEMO")
    console.print("[bold cyan]   Generative AI-Based Cloud Detection and Response System[/bold cyan]")
    mode_str = f"EXTERNAL SIMULATED CLOUD ({cloud_url})" if use_external else "LOCAL OFFLINE SIMULATION"
    console.print(f"[dim]   Mode: {mode_str}[/dim]")
    console.rule("[bold cyan]")
    console.print()

    events = []
    env = None

    if use_external and cloud_client:
        # ── External Cloud Attack Flow ─────────────────────────────────────
        from ir_agent.cloud.attack_controller import ControlledAttackController
        from ir_agent.cloud.collector import CloudEventCollector
        from ir_agent.cloud.containment import verify_external_containment

        console.print("[bold yellow][SIMULATED CLOUD][/bold yellow] Resetting cloud environment state...")
        cloud_client.reset_cloud_state()

        console.print(f"[bold yellow][ATTACK CONTROLLER][/bold yellow] Executing controlled scenario against {cloud_url}...")
        controller = ControlledAttackController(client=cloud_client)
        attack_ops = controller.run_credential_compromise(
            attacker_id="test-attacker",
            source_ip="10.0.0.25",
            delay_seconds=delay,
            reset_cloud=False,
        )
        console.print(f"[bold yellow][ATTACK CONTROLLER][/bold yellow] Executed {len(attack_ops)} HTTP operations against Project 1.")

        console.print("[bold cyan][EVENT COLLECTOR][/bold cyan] Ingesting authentic CloudTrail audit events (GET /api/audit/events)...")
        collector = CloudEventCollector(client=cloud_client)
        events = collector.fetch_events(identity="test-attacker")

        for event in events:
            store.append(event)
            tag = "[green][CLOUD EVENT][/green]"
            console.print(
                f"{tag} [bold]{event.event_type:<20}[/bold] "
                f"id={event.event_id} actor={event.actor} service={event.cloud_service} "
                f"[{'red' if event.severity in ('HIGH','CRITICAL') else 'yellow'}]severity={event.severity}[/]"
            )
            if delay > 0:
                time.sleep(delay * 0.2)

        env = cloud_client  # Used as environment target for containment actions
    else:
        # ── Local Simulation Flow (Phase 2 legacy) ─────────────────────────
        from simulator.environment import SimulatedEnvironment
        from simulator.scenarios.credential_compromise import CredentialCompromiseScenario

        console.print("[bold yellow][SIMULATOR][/bold yellow] Initialising local environment...")
        env = SimulatedEnvironment()
        SCENARIOS_MAP = {"credential_compromise": CredentialCompromiseScenario}
        sim = SCENARIOS_MAP[scenario](env=env, delay_seconds=delay)

        console.print(f"[bold yellow][SIMULATOR][/bold yellow] Starting scenario: [bold]{scenario}[/bold]")
        console.print(f"[bold yellow][SIMULATOR][/bold yellow] Scenario ID: {sim.scenario_id}")
        console.print()

        for event in sim.generate_events():
            store.append(event)
            events.append(event)
            blocked = event.metadata.get("blocked", False)
            tag = "[dim][BLOCKED][/dim]" if blocked else "[green][EVENT]  [/green]"
            console.print(
                f"{tag} [bold]{event.event_type:<22}[/bold] "
                f"actor={event.actor} service={event.cloud_service} "
                f"[{'red' if event.severity in ('HIGH','CRITICAL') else 'yellow'}]severity={event.severity}[/]"
            )
            if delay > 0:
                time.sleep(delay)

    console.print()

    # ── Phase 2: Detection ───────────────────────────────────────────────
    console.print("[bold magenta][DETECTION][/bold magenta] Running detection rules on ingested cloud events...")
    detector = DetectionEngine()
    incidents = detector.run(events)

    if not incidents:
        console.print("[bold magenta][DETECTION][/bold magenta] No incidents detected — exiting.")
        return

    incident = incidents[0]
    console.print(
        f"[bold magenta][DETECTION][/bold magenta] [bold red]Suspicious activity detected![/bold red]"
    )
    console.print(
        f"[bold magenta][DETECTION][/bold magenta] Severity: "
        f"[bold red]{incident.severity}[/bold red]  "
        f"Rule: {incident.rule_name}  "
        f"Trigger Event ID: {incident.trigger_event_id}"
    )
    console.print()

    # ── Phase 3: Correlation ─────────────────────────────────────────────
    console.print("[bold blue][CORRELATION][/bold blue] Correlating cloud events into attack chain...")
    correlator = CorrelationEngine()
    correlated = correlator.correlate(incident, events)

    console.print(
        f"[bold blue][CORRELATION][/bold blue] {correlated.event_count} events correlated"
    )
    console.print(
        f"[bold blue][CORRELATION][/bold blue] Incident ID: "
        f"[bold]{incident.incident_id}[/bold]"
    )
    console.print(
        f"[bold blue][CORRELATION][/bold blue] Timeline: "
        + " -> ".join(e["event_type"] for e in correlated.timeline)
    )
    console.print()

    incident.transition("INVESTIGATING")

    # ── Phase 4: GenAI Investigation ─────────────────────────────────────
    console.print("[bold green][GENAI][/bold green] Dispatching correlated evidence to local LLM...")
    console.print("[bold green][GENAI][/bold green] Model: [dim]Ollama (local)[/dim]")

    try:
        result = run_genai_investigation(correlated, sample_telemetry=True)
        incident.ai_narrative = result.final_message
        console.print(
            f"[bold green][GENAI][/bold green] Investigation complete — "
            f"{result.iterations} iteration(s)"
        )
    except Exception as exc:
        console.print(f"[bold green][GENAI][/bold green] [red]Investigation error: {exc}[/red]")
        incident.ai_narrative = f"GenAI investigation failed: {exc}"
        result = None

    incident.transition("CONFIRMED")

    if result and result.final_message:
        snippet = result.final_message[:600].strip()
        if snippet:
            console.print()
            console.print("[bold green][GENAI][/bold green] Investigation narrative (excerpt):")
            console.print(f"[dim]{snippet}...[/dim]")

    console.print()

    # ── Phase 5: Response Recommendation ─────────────────────────────────
    action_name = get_recommended_action(incident)
    action_info = PREDEFINED_ACTIONS[action_name]
    incident.recommended_action = action_name
    incident.transition("RESPONSE_PENDING")

    console.print("[bold yellow][RESPONSE][/bold yellow] Recommended containment action:")
    console.print(f"  [bold]{action_info['display']}[/bold]")
    console.print(f"  {action_info['description']}")
    console.print()

    # ── Phase 6: Human Approval ───────────────────────────────────────────
    if auto_approve:
        approved = True
        console.print("[bold yellow][APPROVAL][/bold yellow] Auto-approved (--yes flag).")
    else:
        approved = click.confirm(
            f"  Approve containment? ({action_name})",
            default=False,
        )

    containment_result: dict | None = None
    if approved:
        # ── Phase 7: Authoritative Containment ───────────────────────────
        console.print()
        console.print("[bold yellow][CONTAINMENT][/bold yellow] Executing containment action...")
        containment_result = execute_action(action_name, env, incident)
        incident.containment_reason = action_name
        incident.transition("CONTAINED")

        console.print(
            f"[bold yellow][CONTAINMENT][/bold yellow] [bold green]Containment executed![/bold green]"
        )
        console.print(
            f"[bold yellow][CONTAINMENT][/bold yellow] Target: {incident.actor} | Status: {containment_result.get('status', 'CONTAINED')}"
        )

        # ── Phase 8: Containment Verification ────────────────────────────
        console.print()
        console.print("[bold yellow][VERIFICATION][/bold yellow] Performing post-containment verification test...")

        if use_external and cloud_client:
            from ir_agent.cloud.containment import verify_external_containment
            verification = verify_external_containment(
                client=cloud_client,
                identity_id=incident.actor,
                bucket_name="finance-data",
                key="financial_report.pdf",
            )
            console.print(f"[bold yellow][VERIFICATION][/bold yellow] Test Access Attempt: POST /api/s3/get-object -> allowed: {verification['allowed']} (reason: {verification['reason']})")
            if verification["denied_event_found"]:
                console.print(f"[bold yellow][VERIFICATION][/bold yellow] Denied Audit Event in CloudTrail: [bold green]CONFIRMED[/bold green]")
            if verification["verified"]:
                console.print(f"[bold green][VERIFICATION][/bold green] [bold green]CONTAINMENT VERIFIED[/bold green]")
            else:
                console.print(f"[bold red][VERIFICATION][/bold red] [yellow]Warning: Containment could not be fully verified.[/yellow]")
        else:
            can_proceed = env.can_proceed(incident.actor, incident.source_ip)
            if not can_proceed:
                console.print("[bold green][VERIFICATION][/bold green] [bold green]CONTAINMENT VERIFIED (local)[/bold green]")
            else:
                console.print("[bold yellow][VERIFICATION][/bold yellow] [yellow]Warning: actor not fully blocked.[/yellow]")
    else:
        console.print()
        console.print("[bold yellow][RESPONSE][/bold yellow] [yellow]Containment declined by operator.[/yellow]")
        incident.transition("CONFIRMED")

    # ── Phase 9: Report Generation ────────────────────────────────────────
    incident.transition("CLOSED")
    html_path = out_dir / "report.html"
    json_path = out_dir / "report.json"

    console.print()
    console.print("[bold][REPORT][/bold] Generating incident report...")

    if result is not None:
        render_demo_report(
            result=result,
            correlated=correlated,
            containment_result=containment_result,
            html_path=html_path,
            json_path=json_path,
        )
    else:
        import json as _json
        json_path.write_text(
            _json.dumps(
                {"incident": incident.to_dict(), "correlated": correlated.summary()},
                indent=2,
                default=str,
            ),
            encoding="utf-8",
        )

    console.print()
    console.rule("[bold green]DEMO COMPLETE")
    console.print(f"[bold]Incident report -> [/bold]{html_path}")
    console.print(f"[bold]Machine-readable -> [/bold]{json_path}")
    console.print(f"[bold]Event store      -> [/bold]{store_path}")
    console.print()
    console.print("[dim]Final incident state:[/dim]")
    console.print(f"  Incident ID : {incident.incident_id}")
    console.print(f"  Severity    : {incident.severity}")
    console.print(f"  Status      : [bold]{incident.status}[/bold]")
    console.print(f"  Actor       : {incident.actor}")
    console.print()


if __name__ == "__main__":
    main(sys.argv[1:])  # pragma: no cover
