"""Tests for the attack simulator — Phase 2."""

from __future__ import annotations

import pytest
from pathlib import Path
import tempfile

from simulator.event_model import SyntheticEvent
from simulator.event_store import EventStore
from simulator.environment import SimulatedEnvironment
from simulator.scenarios.credential_compromise import (
    CredentialCompromiseScenario,
    ATTACK_SEQUENCE,
    SCENARIO_NAME,
    ATTACKER_ACTOR,
    ATTACKER_IP,
)


# ─── Event model ────────────────────────────────────────────────────────────

class TestSyntheticEvent:
    def test_creates_with_defaults(self):
        e = SyntheticEvent()
        assert e.event_id  # auto-generated UUID
        assert e.timestamp  # auto-generated
        assert e.severity == "LOW"

    def test_to_dict_roundtrip(self):
        e = SyntheticEvent(event_type="ConsoleLogin", actor="alice", severity="HIGH")
        d = e.to_dict()
        e2 = SyntheticEvent.from_dict(d)
        assert e2.event_type == "ConsoleLogin"
        assert e2.actor == "alice"
        assert e2.severity == "HIGH"
        assert e2.event_id == e.event_id

    def test_schema_fields_present(self):
        e = SyntheticEvent()
        d = e.to_dict()
        required = {
            "event_id", "timestamp", "event_type", "actor", "source_ip",
            "cloud_service", "resource", "action", "severity", "scenario_id", "metadata",
        }
        assert required <= set(d.keys()), f"Missing fields: {required - set(d.keys())}"


# ─── Event store ─────────────────────────────────────────────────────────────

class TestEventStore:
    def test_append_and_read(self, tmp_path):
        store = EventStore(tmp_path / "events.jsonl")
        e1 = SyntheticEvent(event_type="ConsoleLogin", actor="alice")
        e2 = SyntheticEvent(event_type="AssumeRole", actor="alice")
        store.append(e1)
        store.append(e2)
        all_events = store.read_all()
        assert len(all_events) == 2
        assert all_events[0].event_type == "ConsoleLogin"
        assert all_events[1].event_type == "AssumeRole"

    def test_read_by_scenario(self, tmp_path):
        store = EventStore(tmp_path / "events.jsonl")
        e1 = SyntheticEvent(event_type="ConsoleLogin", scenario_id="SIM-A")
        e2 = SyntheticEvent(event_type="AssumeRole", scenario_id="SIM-B")
        store.append_many([e1, e2])
        found = store.read_by_scenario("SIM-A")
        assert len(found) == 1
        assert found[0].event_type == "ConsoleLogin"

    def test_clear(self, tmp_path):
        store = EventStore(tmp_path / "events.jsonl")
        store.append(SyntheticEvent(event_type="ConsoleLogin"))
        store.clear()
        assert store.read_all() == []

    def test_len(self, tmp_path):
        store = EventStore(tmp_path / "events.jsonl")
        store.append(SyntheticEvent())
        store.append(SyntheticEvent())
        assert len(store) == 2


# ─── Simulated environment ───────────────────────────────────────────────────

class TestSimulatedEnvironment:
    def test_initial_state_active(self):
        env = SimulatedEnvironment()
        assert not env.is_identity_blocked("test-attacker")
        assert env.can_proceed("test-attacker", "1.2.3.4")

    def test_disable_identity(self):
        env = SimulatedEnvironment()
        result = env.disable_identity("test-attacker")
        assert result["success"]
        assert env.is_identity_blocked("test-attacker")
        assert not env.can_proceed("test-attacker", "1.2.3.4")

    def test_revoke_credentials(self):
        env = SimulatedEnvironment()
        result = env.revoke_credentials("test-attacker")
        assert result["success"]
        assert env.is_identity_blocked("test-attacker")

    def test_block_ip(self):
        env = SimulatedEnvironment()
        env.block_ip("198.51.100.42")
        assert env.is_ip_blocked("198.51.100.42")
        assert not env.can_proceed("any-actor", "198.51.100.42")

    def test_restore_identity(self):
        env = SimulatedEnvironment()
        env.disable_identity("test-attacker")
        env.restore_identity("test-attacker")
        assert not env.is_identity_blocked("test-attacker")
        assert env.can_proceed("test-attacker", "1.2.3.4")

    def test_containment_is_reversible(self):
        env = SimulatedEnvironment()
        env.revoke_credentials("test-attacker")
        assert env.is_identity_blocked("test-attacker")
        env.restore_identity("test-attacker")
        assert not env.is_identity_blocked("test-attacker")


# ─── Credential compromise scenario ─────────────────────────────────────────

class TestCredentialCompromiseScenario:
    def test_generates_expected_event_types(self):
        env = SimulatedEnvironment()
        sim = CredentialCompromiseScenario(env=env, delay_seconds=0)
        events = sim.all_events()
        event_types = [e.event_type for e in events]
        expected_types = [row[0] for row in ATTACK_SEQUENCE]
        assert event_types == expected_types

    def test_events_have_consistent_actor(self):
        env = SimulatedEnvironment()
        sim = CredentialCompromiseScenario(env=env, delay_seconds=0)
        events = sim.all_events()
        actors = {e.actor for e in events if e.event_type != "AccessDenied"}
        assert actors == {ATTACKER_ACTOR}

    def test_events_have_consistent_scenario_id(self):
        env = SimulatedEnvironment()
        sim = CredentialCompromiseScenario(env=env, delay_seconds=0)
        events = sim.all_events()
        scenario_ids = {e.scenario_id for e in events}
        assert len(scenario_ids) == 1
        assert list(scenario_ids)[0].startswith("SIM-CREDENTIAL_COMPROMISE-")

    def test_severity_values_are_valid(self):
        env = SimulatedEnvironment()
        sim = CredentialCompromiseScenario(env=env, delay_seconds=0)
        valid = {"LOW", "MEDIUM", "HIGH", "CRITICAL"}
        for e in sim.all_events():
            assert e.severity in valid, f"Invalid severity {e.severity!r} for {e.event_type}"

    def test_containment_stops_further_events(self):
        """After identity is disabled, simulator emits AccessDenied and stops."""
        env = SimulatedEnvironment()
        env.disable_identity(ATTACKER_ACTOR)
        sim = CredentialCompromiseScenario(env=env, delay_seconds=0)
        events = sim.all_events()
        # Should produce only one AccessDenied event
        assert len(events) == 1
        assert events[0].event_type == "AccessDenied"
        assert events[0].metadata.get("blocked") is True

    def test_all_events_unique_ids(self):
        env = SimulatedEnvironment()
        sim = CredentialCompromiseScenario(env=env, delay_seconds=0)
        events = sim.all_events()
        ids = [e.event_id for e in events]
        assert len(ids) == len(set(ids)), "Duplicate event_ids found"

    def test_source_ip_is_simulated(self):
        """Verifies the source IP is in RFC-5737 documentation range."""
        env = SimulatedEnvironment()
        sim = CredentialCompromiseScenario(env=env, delay_seconds=0)
        for e in sim.all_events():
            # Must start with 192.0.2., 198.51.100., or 203.0.113.
            assert e.source_ip.startswith(("192.0.2.", "198.51.100.", "203.0.113.")), (
                f"IP {e.source_ip!r} is not a safe documentation-range IP"
            )
