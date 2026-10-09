"""Tests for the correlation engine — Phase 2."""

from __future__ import annotations

import pytest
from datetime import datetime, timezone, timedelta

from simulator.event_model import SyntheticEvent
from simulator.environment import SimulatedEnvironment
from simulator.scenarios.credential_compromise import CredentialCompromiseScenario
from detection.engine import DetectionEngine, Incident
from correlation.engine import CorrelationEngine, CorrelatedIncident


def _make_incident(actor: str = "alice", scenario_id: str = "SIM-TEST") -> Incident:
    return Incident(
        scenario_id=scenario_id,
        actor=actor,
        source_ip="198.51.100.1",
        severity="HIGH",
        rule_name="credential_compromise_chain",
        rule_description="Test rule",
        event_types_seen=["ConsoleLogin", "AssumeRole"],
        affected_resources=["arn:sim:iam:::user/alice"],
    )


def _make_event(
    event_type: str,
    actor: str = "alice",
    scenario_id: str = "SIM-TEST",
    ts_offset_seconds: int = 0,
) -> SyntheticEvent:
    ts = (datetime.now(timezone.utc) + timedelta(seconds=ts_offset_seconds)).isoformat()
    return SyntheticEvent(
        event_type=event_type,
        actor=actor,
        source_ip="198.51.100.1",
        cloud_service="iam",
        resource="arn:sim:iam:::user/alice",
        action=event_type,
        severity="MEDIUM",
        scenario_id=scenario_id,
        timestamp=ts,
    )


class TestCorrelationEngine:
    def setup_method(self):
        self.engine = CorrelationEngine()

    def test_correlates_same_actor_events(self):
        incident = _make_incident(actor="alice", scenario_id="SIM-A")
        events = [
            _make_event("ConsoleLogin", actor="alice", scenario_id="SIM-A"),
            _make_event("AssumeRole", actor="alice", scenario_id="SIM-A"),
            _make_event("GetObject", actor="alice", scenario_id="SIM-A"),
        ]
        correlated = self.engine.correlate(incident, events)
        assert correlated.event_count == 3

    def test_excludes_different_actor_events(self):
        incident = _make_incident(actor="alice", scenario_id="SIM-A")
        events = [
            _make_event("ConsoleLogin", actor="alice", scenario_id="SIM-A"),
            _make_event("AssumeRole", actor="bob", scenario_id="SIM-A"),  # different actor
        ]
        correlated = self.engine.correlate(incident, events)
        assert correlated.event_count == 1
        assert all(e.actor == "alice" for e in correlated.events)

    def test_excludes_different_scenario_events(self):
        incident = _make_incident(actor="alice", scenario_id="SIM-A")
        events = [
            _make_event("ConsoleLogin", actor="alice", scenario_id="SIM-A"),
            _make_event("AssumeRole", actor="alice", scenario_id="SIM-B"),  # different scenario
        ]
        correlated = self.engine.correlate(incident, events)
        assert correlated.event_count == 1

    def test_timeline_is_sorted_by_timestamp(self):
        incident = _make_incident(actor="alice", scenario_id="SIM-A")
        events = [
            _make_event("GetObject", actor="alice", scenario_id="SIM-A", ts_offset_seconds=10),
            _make_event("ConsoleLogin", actor="alice", scenario_id="SIM-A", ts_offset_seconds=0),
            _make_event("AssumeRole", actor="alice", scenario_id="SIM-A", ts_offset_seconds=5),
        ]
        correlated = self.engine.correlate(incident, events)
        types = [e["event_type"] for e in correlated.timeline]
        assert types == ["ConsoleLogin", "AssumeRole", "GetObject"]

    def test_unique_services_populated(self):
        incident = _make_incident(actor="alice", scenario_id="SIM-A")
        e1 = SyntheticEvent(event_type="ConsoleLogin", actor="alice", cloud_service="iam", scenario_id="SIM-A")
        e2 = SyntheticEvent(event_type="GetObject", actor="alice", cloud_service="s3", scenario_id="SIM-A")
        correlated = self.engine.correlate(incident, [e1, e2])
        assert "iam" in correlated.unique_services
        assert "s3" in correlated.unique_services

    def test_full_pipeline_correlation(self):
        """Full pipeline: generate -> detect -> correlate."""
        env = SimulatedEnvironment()
        sim = CredentialCompromiseScenario(env=env, delay_seconds=0)
        events = sim.all_events()

        detector = DetectionEngine()
        incidents = detector.run(events)
        assert incidents

        correlated = self.engine.correlate(incidents[0], events)
        assert correlated.event_count == len(events)
        assert correlated.incident.incident_id == incidents[0].incident_id

    def test_no_duplicate_events_in_correlation(self):
        incident = _make_incident(actor="alice", scenario_id="SIM-A")
        # Add the same event twice (same event_id)
        e = _make_event("ConsoleLogin", actor="alice", scenario_id="SIM-A")
        correlated = self.engine.correlate(incident, [e, e])
        assert correlated.event_count == 1  # deduplicated

    def test_summary_contains_expected_keys(self):
        incident = _make_incident(actor="alice", scenario_id="SIM-A")
        events = [_make_event("ConsoleLogin", actor="alice", scenario_id="SIM-A")]
        correlated = self.engine.correlate(incident, events)
        summary = correlated.summary()
        expected = {
            "incident_id", "scenario_id", "severity", "status",
            "actor", "source_ip", "event_count", "unique_services",
            "unique_resources", "rule_name", "timeline",
        }
        assert expected <= set(summary.keys())

    def test_correlated_incident_event_count(self):
        incident = _make_incident(actor="alice", scenario_id="SIM-A")
        events = [
            _make_event("ConsoleLogin", actor="alice", scenario_id="SIM-A"),
            _make_event("AssumeRole", actor="alice", scenario_id="SIM-A"),
        ]
        correlated = self.engine.correlate(incident, events)
        assert correlated.event_count == 2
