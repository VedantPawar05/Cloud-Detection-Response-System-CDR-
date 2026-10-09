"""GenAI bridge — connects the detection/correlation layer to the existing
investigation orchestrator.

Takes a CorrelatedIncident and transforms it into the Point A signal format
expected by ir_agent.orchestrator.investigate().  This lets us reuse the
entire existing LLM tool-use loop without modification.
"""

from __future__ import annotations

import json
from typing import Any

from correlation.engine import CorrelatedIncident
from detection.engine import Incident
from ir_agent.orchestrator import InvestigationResult, investigate


def incident_to_signal(correlated: CorrelatedIncident) -> dict[str, Any]:
    """
    Convert a CorrelatedIncident into an ir_agent Point A signal dict.

    The signal carries all correlated event context so the LLM receives
    rich information without needing live cloud API calls.
    """
    inc = correlated.incident
    timeline_json = json.dumps(correlated.timeline, indent=2, default=str)
    
    # Build clean structured timeline records with explicit status (SUCCESS vs DENIED)
    timeline_records = []
    for step_num, e in enumerate(sorted(correlated.events, key=lambda x: x.timestamp), 1):
        status = e.metadata.get("result", "DENIED" if e.metadata.get("blocked") else "SUCCESS")
        timeline_records.append({
            "step": step_num,
            "timestamp": e.timestamp,
            "event_id": e.event_id,
            "event_type": e.event_type,
            "actor": e.actor,
            "source_ip": e.source_ip,
            "service": e.cloud_service,
            "resource": e.resource,
            "status": status,
            "details": e.metadata.get("reason") or e.metadata.get("target") or "",
        })

    summary_json = json.dumps(
        {
            "incident_id": inc.incident_id,
            "scenario_id": inc.scenario_id,
            "severity": inc.severity,
            "actor": inc.actor,
            "source_ip": inc.source_ip,
            "rule": inc.rule_name,
            "rule_description": inc.rule_description,
            "event_types_seen": inc.event_types_seen,
            "affected_resources": inc.affected_resources,
        },
        indent=2,
    )

    return {
        # Fields that ir_agent.config.detect_cloud() needs to route to AWS
        "source": "guardduty",
        "cloud": "aws",
        "account_id": "444455556666",
        "region": "us-east-1",
        "resource_arn": f"arn:aws:iam::444455556666:user/{inc.actor}",
        "access_key_id": "AKIASIM-CREDENTIAL-COMPROMISE",
        # Simulation-specific context
        "incident_id": inc.incident_id,
        "scenario_id": inc.scenario_id,
        "severity": inc.severity,
        "actor": inc.actor,
        "source_ip": inc.source_ip,
        "detection_rule": inc.rule_name,
        "event_count": str(correlated.event_count),
        "unique_services": ", ".join(correlated.unique_services),
        "event_types_seen": ", ".join(inc.event_types_seen),
        # Rich description the LLM will use as primary context
        "description": (
            f"[SIMULATED] Credential compromise detected for actor '{inc.actor}' "
            f"from IP {inc.source_ip}. Rule: {inc.rule_name}. "
            f"Severity: {inc.severity}. "
            f"Events observed: {', '.join(inc.event_types_seen)}. "
            f"Affected resources: {', '.join(inc.affected_resources[:5])}. "
            f"Correlated {correlated.event_count} events."
        ),
        "correlated_timeline": timeline_json,
        "timeline_events": timeline_records,
        "incident_summary": summary_json,
        "finding_id": inc.incident_id,
        "type": "CredentialCompromise:IAMUser/AnomalousAPIActivity",
        "first_seen": correlated.timeline[0]["timestamp"] if correlated.timeline else "",
    }


def run_genai_investigation(
    correlated: CorrelatedIncident,
    sample_telemetry: bool = True,
) -> InvestigationResult:
    """
    Feed the correlated incident into the existing investigation orchestrator.

    Parameters
    ----------
    correlated:
        The correlated incident from detection + correlation engines.
    sample_telemetry:
        When True (default for demo), uses sample-telemetry/ data instead
        of live AWS API calls. Set False if real credentials are available.

    Returns
    -------
    InvestigationResult from the existing ir_agent orchestrator.
    """
    signal = incident_to_signal(correlated)
    return investigate(
        signal=signal,
        cloud="aws",
        enrich=[],          # disable enrichment in demo to avoid external calls
        sample_telemetry=sample_telemetry,
    )
