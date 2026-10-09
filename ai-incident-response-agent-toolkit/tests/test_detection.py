"""Tests for the detection engine — Phase 2."""

from __future__ import annotations

import pytest

from simulator.event_model import SyntheticEvent
from simulator.environment import SimulatedEnvironment
from simulator.scenarios.credential_compromise import CredentialCompromiseScenario
from detection.engine import DetectionEngine, Incident, _severity_from_events


def _make_event(event_type: str, actor: str = "alice", scenario_id: str = "SIM-TEST") -> SyntheticEvent:
    return SyntheticEvent(
        event_type=event_type,
        actor=actor,
        source_ip="198.51.100.1",
        cloud_service="iam",
        resource="arn:sim:iam:::user/alice",
        action=event_type,
        severity="MEDIUM",
        scenario_id=scenario_id,
    )


class TestDetectionEngine:
    def setup_method(self):
        self.engine = DetectionEngine()

    # ── Rule: credential_compromise_chain ────────────────────────────────

    def test_detects_full_attack_sequence(self):
        """Full credential compromise sequence triggers detection."""
        env = SimulatedEnvironment()
        sim = CredentialCompromiseScenario(env=env, delay_seconds=0)
        events = sim.all_events()
        incidents = self.engine.run(events)
        assert len(incidents) >= 1
        assert incidents[0].rule_name == "credential_compromise_chain"

    def test_severity_is_critical_for_full_chain(self):
        """Full chain (priv-esc + sensitive access) should be CRITICAL."""
        events = [
            _make_event("ConsoleLogin"),
            _make_event("AssumeRole"),
            _make_event("AttachRolePolicy"),  # priv-esc
            _make_event("GetObject"),          # sensitive access
        ]
        incidents = self.engine.run(events)
        assert incidents
        assert incidents[0].severity == "CRITICAL"

    def test_does_not_trigger_on_harmless_sequence(self):
        """Only benign events (no suspicious chain) should not trigger."""
        events = [
            _make_event("DescribeInstances"),
            _make_event("ListRegions"),
            _make_event("DescribeVpcs"),
        ]
        incidents = self.engine.run(events)
        assert len(incidents) == 0, f"Unexpected incidents: {incidents}"

    def test_trigger_event_is_populated(self):
        events = [
            _make_event("ConsoleLogin"),
            _make_event("AssumeRole"),
            _make_event("AttachRolePolicy"),
            _make_event("GetObject"),
        ]
        incidents = self.engine.run(events)
        assert incidents[0].trigger_event_id != ""

    def test_incident_has_actor(self):
        events = [
            _make_event("ConsoleLogin", actor="bob"),
            _make_event("AssumeRole", actor="bob"),
            _make_event("GetObject", actor="bob"),
        ]
        incidents = self.engine.run(events)
        assert incidents
        assert incidents[0].actor == "bob"

    def test_incident_has_related_event_ids(self):
        events = [
            _make_event("ConsoleLogin"),
            _make_event("AssumeRole"),
            _make_event("GetObject"),
        ]
        incidents = self.engine.run(events)
        assert incidents
        assert len(incidents[0].related_event_ids) >= 3

    def test_affected_resources_populated(self):
        events = [
            _make_event("ConsoleLogin"),
            _make_event("AssumeRole"),
            _make_event("GetObject"),
        ]
        incidents = self.engine.run(events)
        assert incidents
        assert len(incidents[0].affected_resources) >= 1

    def test_different_actors_produce_separate_incidents(self):
        """Events from two different actors should each trigger detection."""
        events_a = [
            _make_event("ConsoleLogin", actor="alice"),
            _make_event("AssumeRole", actor="alice"),
            _make_event("AttachRolePolicy", actor="alice"),
            _make_event("GetObject", actor="alice"),
        ]
        events_b = [
            _make_event("ConsoleLogin", actor="bob"),
            _make_event("AssumeRole", actor="bob"),
            _make_event("AttachRolePolicy", actor="bob"),
            _make_event("GetObject", actor="bob"),
        ]
        incidents = self.engine.run(events_a + events_b)
        actors = {i.actor for i in incidents}
        assert "alice" in actors
        assert "bob" in actors

    def test_severity_helper_critical(self):
        types = {"AttachRolePolicy", "GetObject"}
        assert _severity_from_events(types) == "CRITICAL"

    def test_severity_helper_high(self):
        types = {"AttachRolePolicy"}
        assert _severity_from_events(types) == "HIGH"

    def test_severity_helper_medium(self):
        types = {"AssumeRole"}
        assert _severity_from_events(types) == "MEDIUM"

    def test_severity_helper_low(self):
        types = {"DescribeInstances"}
        assert _severity_from_events(types) == "LOW"

    def test_incident_status_is_detected(self):
        events = [
            _make_event("ConsoleLogin"),
            _make_event("AssumeRole"),
            _make_event("AttachRolePolicy"),
        ]
        incidents = self.engine.run(events)
        assert incidents
        assert incidents[0].status == "DETECTED"

    def test_incident_has_rule_description(self):
        events = [
            _make_event("ConsoleLogin"),
            _make_event("AssumeRole"),
            _make_event("AttachRolePolicy"),
        ]
        incidents = self.engine.run(events)
        assert incidents
        assert len(incidents[0].rule_description) > 10
