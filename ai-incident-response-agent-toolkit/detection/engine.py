"""Detection engine — risk scoring threshold-based detection.

Applies weighted risk scoring to SyntheticEvents. When an actor's cumulative
risk score crosses the threshold (>= 3 points), an Incident is immediately
instantiated for downstream correlation, autonomous investigation, and containment.
"""

from __future__ import annotations

import os
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any

from simulator.event_model import SyntheticEvent

# ─── Incident data model ─────────────────────────────────────────────────────

IncidentStatus = str  # DETECTED | INVESTIGATING | CONFIRMED | RESPONSE_PENDING | CONTAINED | CLOSED
IncidentSeverity = str  # LOW | MEDIUM | HIGH | CRITICAL


@dataclass
class Incident:
    """A detected security incident derived from risk-scored correlated events."""

    incident_id: str = field(default_factory=lambda: f"INC-{uuid.uuid4().hex[:6].upper()}")
    scenario_id: str = ""
    detected_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    severity: IncidentSeverity = "MEDIUM"
    status: IncidentStatus = "DETECTED"
    trigger_event_id: str = ""
    related_event_ids: list[str] = field(default_factory=list)
    rule_name: str = "credential_compromise_chain"
    rule_description: str = ""
    actor: str = ""
    source_ip: str = ""
    affected_resources: list[str] = field(default_factory=list)
    event_types_seen: list[str] = field(default_factory=list)
    risk_score: int = 0
    # Populated after GenAI investigation
    ai_narrative: str = ""
    recommended_action: str = ""
    containment_reason: str = ""

    def transition(self, new_status: IncidentStatus) -> None:
        self.status = new_status

    def to_dict(self) -> dict[str, Any]:
        return {
            "incident_id": self.incident_id,
            "scenario_id": self.scenario_id,
            "detected_at": self.detected_at,
            "severity": self.severity,
            "status": self.status,
            "trigger_event_id": self.trigger_event_id,
            "related_event_ids": self.related_event_ids,
            "rule_name": self.rule_name,
            "rule_description": self.rule_description,
            "actor": self.actor,
            "source_ip": self.source_ip,
            "affected_resources": self.affected_resources,
            "event_types_seen": self.event_types_seen,
            "risk_score": self.risk_score,
            "ai_narrative": self.ai_narrative,
            "recommended_action": self.recommended_action,
            "containment_reason": self.containment_reason,
        }


# ─── Event Classification & Point Weights ─────────────────────────────────────

# Event types that individually raise suspicion (privilege-escalation + persistence path)
PRIVILEGE_ESC_EVENTS = {
    "AttachRolePolicy",
    "PutRolePolicy",
    "CreatePolicyVersion",
    "SetDefaultPolicyVersion",
    "AttachUserPolicy",
    "PutUserPolicy",
}
PERSISTENCE_EVENTS = {"CreateAccessKey", "CreateLoginProfile", "UpdateLoginProfile"}
SENSITIVE_ACCESS = {"GetObject", "GetSecretValue", "GetParameter", "GetCredentialsForIdentity"}
DISCOVERY_EVENTS = {"ListBuckets", "ListObjects", "ListKeys", "ListRoles", "ListUsers", "DescribeInstances"}
LATERAL_EVENTS = {"AssumeRole", "AssumeRoleWithSAML", "AssumeRoleWithWebIdentity"}

# Explicit Risk-Scoring Map
EVENT_RISK_WEIGHTS: dict[str, int] = {
    # Initial Access & Authentication (+1 point)
    "ConsoleLogin": 1,
    "GetCallerIdentity": 1,
    "AssumeRole": 1,
    "AssumeRoleWithSAML": 1,
    "AssumeRoleWithWebIdentity": 1,
    # Discovery (+1 point)
    "ListBuckets": 1,
    "ListObjects": 1,
    "ListKeys": 1,
    "ListRoles": 1,
    "ListUsers": 1,
    "DescribeInstances": 0,
    "ListRegions": 0,
    "DescribeVpcs": 0,
    # Privilege Escalation (+2 points)
    "AttachRolePolicy": 2,
    "PutRolePolicy": 2,
    "AttachUserPolicy": 2,
    "PutUserPolicy": 2,
    "CreatePolicyVersion": 2,
    "SetDefaultPolicyVersion": 2,
    # Persistence (+2 points)
    "CreateAccessKey": 2,
    "CreateLoginProfile": 2,
    "UpdateLoginProfile": 2,
    # Sensitive Data & Resource Access (+2 points)
    "GetObject": 2,
    "GetSecretValue": 2,
    "GetParameter": 2,
    "GetCredentialsForIdentity": 2,
    "PutBucketPolicy": 2,
    "RunInstances": 2,
}

# Threshold required to trigger autonomous alarm (default: 3 points)
DEFAULT_RISK_THRESHOLD = int(os.environ.get("RISK_SCORE_THRESHOLD", "3"))


def _severity_from_events(event_types: set[str], risk_score: int = 0) -> IncidentSeverity:
    """Computes severity based on risk points and critical phase intersections."""
    if (event_types & PRIVILEGE_ESC_EVENTS and event_types & SENSITIVE_ACCESS) or risk_score >= 5:
        return "CRITICAL"
    if (event_types & PRIVILEGE_ESC_EVENTS or event_types & PERSISTENCE_EVENTS) or risk_score >= 4:
        return "HIGH"
    if (event_types & LATERAL_EVENTS or event_types & SENSITIVE_ACCESS) or risk_score >= 3:
        return "MEDIUM"
    return "LOW"


class DetectionEngine:
    """Applies point-based risk scoring thresholds to a batch of SyntheticEvents."""

    def __init__(self, threshold: int = DEFAULT_RISK_THRESHOLD) -> None:
        self.threshold = threshold

    def run(self, events: list[SyntheticEvent]) -> list[Incident]:
        """Scans events per actor, accumulating risk scores against threshold."""
        incidents: list[Incident] = []

        # Group events by actor for per-identity scoring
        by_actor: dict[str, list[SyntheticEvent]] = {}
        for e in events:
            by_actor.setdefault(e.actor, []).append(e)

        for actor, actor_events in by_actor.items():
            incident = self._score_actor_events(actor, actor_events)
            if incident:
                incidents.append(incident)

        return incidents

    def _score_actor_events(self, actor: str, events: list[SyntheticEvent]) -> Incident | None:
        """
        Calculates cumulative risk score for an actor.
        If cumulative risk_score >= threshold, triggers an Incident.
        """
        seen_types = {e.event_type for e in events}
        total_risk_score = 0

        for e in events:
            weight = EVENT_RISK_WEIGHTS.get(
                e.event_type,
                2 if e.severity in ("HIGH", "CRITICAL") else 0,
            )
            total_risk_score += weight

        # Threshold evaluation
        if total_risk_score < self.threshold:
            return None

        # Find first high-severity event that escalated the threshold
        trigger = next(
            (e for e in sorted(events, key=lambda x: x.timestamp) if e.severity in ("HIGH", "CRITICAL")),
            events[0],
        )

        severity = _severity_from_events(seen_types, risk_score=total_risk_score)
        resources = list({e.resource for e in events if e.resource})

        return Incident(
            scenario_id=events[0].scenario_id,
            severity=severity,
            status="DETECTED",
            trigger_event_id=trigger.event_id,
            related_event_ids=[e.event_id for e in events],
            rule_name="credential_compromise_chain",
            rule_description=(
                f"Autonomous risk-scoring threshold exceeded (Cumulative Score: {total_risk_score}/{self.threshold}). "
                f"Observed attack sequence across {len(seen_types)} event types."
            ),
            actor=actor,
            source_ip=events[0].source_ip,
            affected_resources=resources,
            event_types_seen=sorted(seen_types),
            risk_score=total_risk_score,
        )
