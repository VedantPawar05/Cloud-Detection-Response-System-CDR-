"""Detection engine — deterministic rule-based detection.

Rules are applied to a list of SyntheticEvents.  When a rule fires it
produces an Incident object for downstream correlation and GenAI
investigation.

Design goal: simple, explainable rules with no ML dependencies.
"""

from __future__ import annotations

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
    """A detected security incident derived from correlated events."""

    incident_id: str = field(default_factory=lambda: f"INC-{uuid.uuid4().hex[:6].upper()}")
    scenario_id: str = ""
    detected_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    severity: IncidentSeverity = "MEDIUM"
    status: IncidentStatus = "DETECTED"
    trigger_event_id: str = ""
    related_event_ids: list[str] = field(default_factory=list)
    rule_name: str = ""
    rule_description: str = ""
    actor: str = ""
    source_ip: str = ""
    affected_resources: list[str] = field(default_factory=list)
    event_types_seen: list[str] = field(default_factory=list)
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
            "ai_narrative": self.ai_narrative,
            "recommended_action": self.recommended_action,
            "containment_reason": self.containment_reason,
        }


# ─── Detection rules ─────────────────────────────────────────────────────────

# Event types that individually raise suspicion (privilege-escalation + persistence path)
PRIVILEGE_ESC_EVENTS = {"AttachRolePolicy", "PutRolePolicy", "CreatePolicyVersion", "SetDefaultPolicyVersion"}
PERSISTENCE_EVENTS   = {"CreateAccessKey", "CreateLoginProfile", "UpdateLoginProfile"}
SENSITIVE_ACCESS     = {"GetObject", "GetSecretValue", "GetParameter", "GetCredentialsForIdentity"}
DISCOVERY_EVENTS     = {"ListBuckets", "ListObjects", "ListKeys", "ListRoles", "ListUsers"}
LATERAL_EVENTS       = {"AssumeRole", "AssumeRoleWithSAML", "AssumeRoleWithWebIdentity"}

# The full high-risk chain that, when seen together for one actor, triggers CRITICAL
CREDENTIAL_COMPROMISE_CHAIN = {"ConsoleLogin"} | LATERAL_EVENTS | PRIVILEGE_ESC_EVENTS | SENSITIVE_ACCESS


def _severity_from_events(event_types: set[str]) -> IncidentSeverity:
    if event_types & PRIVILEGE_ESC_EVENTS and event_types & SENSITIVE_ACCESS:
        return "CRITICAL"
    if event_types & PRIVILEGE_ESC_EVENTS or event_types & PERSISTENCE_EVENTS:
        return "HIGH"
    if event_types & LATERAL_EVENTS or event_types & SENSITIVE_ACCESS:
        return "MEDIUM"
    return "LOW"


class DetectionEngine:
    """Apply deterministic rules to a batch of SyntheticEvents."""

    def run(self, events: list[SyntheticEvent]) -> list[Incident]:
        """Return a (possibly empty) list of detected Incidents."""
        incidents: list[Incident] = []

        # Group events by actor for per-identity analysis
        by_actor: dict[str, list[SyntheticEvent]] = {}
        for e in events:
            by_actor.setdefault(e.actor, []).append(e)

        for actor, actor_events in by_actor.items():
            incident = self._rule_credential_compromise(actor, actor_events)
            if incident:
                incidents.append(incident)

        return incidents

    # ── Rule: credential compromise chain ────────────────────────────────────

    def _rule_credential_compromise(
        self, actor: str, events: list[SyntheticEvent]
    ) -> Incident | None:
        """
        Fires when an actor performs:
          - A login/assume-role AND
          - A privilege-escalation OR persistence action AND
          - A sensitive resource access (discovery or data access)

        This covers the classic initial-access → escalation → collection chain.
        """
        seen_types = {e.event_type for e in events}

        has_initial = bool(seen_types & ({"ConsoleLogin", "GetCallerIdentity"} | LATERAL_EVENTS))
        has_escalation = bool(seen_types & (PRIVILEGE_ESC_EVENTS | PERSISTENCE_EVENTS))
        has_access = bool(seen_types & (SENSITIVE_ACCESS | DISCOVERY_EVENTS))

        # Need at least two of the three phases to fire
        phases_met = sum([has_initial, has_escalation, has_access])
        if phases_met < 2:
            return None

        # Find trigger event (first high-severity event)
        trigger = next(
            (e for e in sorted(events, key=lambda x: x.timestamp) if e.severity in ("HIGH", "CRITICAL")),
            events[0],
        )

        severity = _severity_from_events(seen_types)
        resources = list({e.resource for e in events if e.resource})

        return Incident(
            scenario_id=events[0].scenario_id,
            severity=severity,
            status="DETECTED",
            trigger_event_id=trigger.event_id,
            related_event_ids=[e.event_id for e in events],
            rule_name="credential_compromise_chain",
            rule_description=(
                "Actor performed login/lateral-movement followed by privilege-escalation "
                "and/or sensitive resource access — matches credential compromise pattern."
            ),
            actor=actor,
            source_ip=events[0].source_ip,
            affected_resources=resources,
            event_types_seen=sorted(seen_types),
        )
