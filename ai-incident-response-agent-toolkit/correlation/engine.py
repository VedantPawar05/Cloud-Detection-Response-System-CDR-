"""Event Correlation Engine.

Groups related SyntheticEvents into a structured timeline attached to an
Incident.  Correlation criteria:

  1. Same scenario_id    — events from the same simulation run
  2. Same actor          — same identity performing actions
  3. Same source_ip      — (optional reinforcement)
  4. Temporal proximity  — events within WINDOW_SECONDS of each other

The result enriches an existing Incident with a sorted event timeline
and summary statistics.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any

from simulator.event_model import SyntheticEvent
from detection.engine import Incident

WINDOW_SECONDS = 300   # 5-minute correlation window


@dataclass
class CorrelatedIncident:
    """An Incident enriched with a correlated event timeline."""

    incident: Incident
    events: list[SyntheticEvent] = field(default_factory=list)

    @property
    def timeline(self) -> list[dict[str, Any]]:
        return [
            {
                "timestamp": e.timestamp,
                "event_id": e.event_id,
                "event_type": e.event_type,
                "actor": e.actor,
                "cloud_service": e.cloud_service,
                "resource": e.resource,
                "action": e.action,
                "severity": e.severity,
            }
            for e in sorted(self.events, key=lambda x: x.timestamp)
        ]

    @property
    def event_count(self) -> int:
        return len(self.events)

    @property
    def unique_services(self) -> list[str]:
        return sorted({e.cloud_service for e in self.events})

    @property
    def unique_resources(self) -> list[str]:
        return sorted({e.resource for e in self.events if e.resource})

    def summary(self) -> dict[str, Any]:
        return {
            "incident_id": self.incident.incident_id,
            "scenario_id": self.incident.scenario_id,
            "severity": self.incident.severity,
            "status": self.incident.status,
            "actor": self.incident.actor,
            "source_ip": self.incident.source_ip,
            "event_count": self.event_count,
            "unique_services": self.unique_services,
            "unique_resources": self.unique_resources,
            "rule_name": self.incident.rule_name,
            "timeline": self.timeline,
        }


class CorrelationEngine:
    """Correlate a pool of SyntheticEvents with a detected Incident."""

    def correlate(
        self,
        incident: Incident,
        all_events: list[SyntheticEvent],
    ) -> CorrelatedIncident:
        """
        Return a CorrelatedIncident for the given Incident.

        Matching criteria (all must pass):
          - Same actor as the Incident
          - Same scenario_id (or the event's ID is in incident.related_event_ids)
          - Timestamp within WINDOW_SECONDS of the earliest related event
        """
        # Anchor time = timestamp of the trigger event (or now)
        trigger_event = next(
            (e for e in all_events if e.event_id == incident.trigger_event_id),
            None,
        )
        anchor_ts = (
            _parse_ts(trigger_event.timestamp)
            if trigger_event
            else datetime.now(timezone.utc)
        )

        correlated: list[SyntheticEvent] = []
        for e in all_events:
            # Must match actor
            if e.actor != incident.actor:
                continue
            # Scenario alignment (prefer scenario match; fall back to event-id match)
            scenario_match = (
                e.scenario_id == incident.scenario_id
                or e.event_id in incident.related_event_ids
            )
            if not scenario_match:
                continue
            # Temporal proximity
            event_ts = _parse_ts(e.timestamp)
            delta = abs((event_ts - anchor_ts).total_seconds())
            if delta <= WINDOW_SECONDS:
                correlated.append(e)

        # Deduplicate by event_id preserving order
        seen: set[str] = set()
        unique: list[SyntheticEvent] = []
        for e in sorted(correlated, key=lambda x: x.timestamp):
            if e.event_id not in seen:
                seen.add(e.event_id)
                unique.append(e)

        return CorrelatedIncident(incident=incident, events=unique)


def _parse_ts(ts: str) -> datetime:
    """Parse an ISO-8601 timestamp to an aware datetime."""
    try:
        dt = datetime.fromisoformat(ts)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return datetime.now(timezone.utc)
