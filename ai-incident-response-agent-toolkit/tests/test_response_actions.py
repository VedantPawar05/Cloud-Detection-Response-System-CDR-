"""Tests for response actions — Phase 2."""

from __future__ import annotations

import pytest

from simulator.environment import SimulatedEnvironment
from detection.engine import Incident
from ir_agent.response_actions import (
    get_recommended_action,
    execute_action,
    PREDEFINED_ACTIONS,
)


def _make_incident(severity: str = "HIGH", actor: str = "test-attacker") -> Incident:
    return Incident(
        severity=severity,
        actor=actor,
        source_ip="198.51.100.42",
        scenario_id="SIM-TEST",
        rule_name="credential_compromise_chain",
        rule_description="Test",
        event_types_seen=["ConsoleLogin"],
        affected_resources=[],
    )


class TestResponseActions:
    def test_predefined_actions_exist(self):
        required = {
            "revoke_test_credential",
            "disable_test_identity",
            "block_simulated_source",
            "restore_test_identity",
        }
        assert required <= set(PREDEFINED_ACTIONS.keys())

    def test_recommended_action_critical(self):
        inc = _make_incident(severity="CRITICAL")
        assert get_recommended_action(inc) == "disable_test_identity"

    def test_recommended_action_high(self):
        inc = _make_incident(severity="HIGH")
        assert get_recommended_action(inc) == "revoke_test_credential"

    def test_recommended_action_medium(self):
        inc = _make_incident(severity="MEDIUM")
        assert get_recommended_action(inc) == "revoke_test_credential"

    def test_recommended_action_low(self):
        inc = _make_incident(severity="LOW")
        assert get_recommended_action(inc) == "block_simulated_source"

    def test_recommended_action_is_predefined(self):
        """Whatever action is recommended must be a known predefined action."""
        for sev in ("LOW", "MEDIUM", "HIGH", "CRITICAL"):
            inc = _make_incident(severity=sev)
            action = get_recommended_action(inc)
            assert action in PREDEFINED_ACTIONS, f"Action {action!r} not in PREDEFINED_ACTIONS"

    def test_execute_revoke_credential(self):
        env = SimulatedEnvironment()
        inc = _make_incident(severity="HIGH")
        result = execute_action("revoke_test_credential", env, inc)
        assert result["success"]
        assert env.is_identity_blocked("test-attacker")

    def test_execute_disable_identity(self):
        env = SimulatedEnvironment()
        inc = _make_incident(severity="CRITICAL")
        result = execute_action("disable_test_identity", env, inc)
        assert result["success"]
        assert env.is_identity_blocked("test-attacker")

    def test_execute_block_source(self):
        env = SimulatedEnvironment()
        inc = _make_incident(severity="LOW")
        result = execute_action("block_simulated_source", env, inc)
        assert result["success"]
        assert env.is_ip_blocked("198.51.100.42")

    def test_execute_restore_identity(self):
        env = SimulatedEnvironment()
        env.disable_identity("test-attacker")
        inc = _make_incident(severity="LOW")
        result = execute_action("restore_test_identity", env, inc)
        assert result["success"]
        assert not env.is_identity_blocked("test-attacker")

    def test_execute_unknown_action_fails_gracefully(self):
        env = SimulatedEnvironment()
        inc = _make_incident()
        result = execute_action("nonexistent_action", env, inc)
        assert not result["success"]
        assert "error" in result

    def test_human_approval_required_by_design(self):
        """
        This test documents that execute_action() requires explicit call —
        it does not auto-execute without the caller's decision.
        The approval gate is enforced in the CLI demo_cmd which calls
        click.confirm() before calling execute_action().
        """
        # If we do NOT call execute_action, environment remains unchanged
        env = SimulatedEnvironment()
        inc = _make_incident()
        # Simulating "human declined" — we simply don't call execute_action
        assert env.can_proceed("test-attacker", "198.51.100.42")

    def test_containment_blocks_further_simulator_events(self):
        """
        After containment, the simulator respects environment state.
        This is the key DETECT -> CONTAIN feedback loop.
        """
        from simulator.scenarios.credential_compromise import CredentialCompromiseScenario

        env = SimulatedEnvironment()

        # Simulate partial run (first 2 events)
        sim = CredentialCompromiseScenario(env=env, delay_seconds=0)
        gen = sim.generate_events()
        first = next(gen)  # ConsoleLogin
        second = next(gen)  # GetCallerIdentity

        # Now apply containment
        inc = _make_incident()
        execute_action("disable_test_identity", env, inc)

        # Actor is now blocked
        assert env.is_identity_blocked("test-attacker")

        # New simulation should be blocked immediately
        sim2 = CredentialCompromiseScenario(env=env, delay_seconds=0)
        events2 = sim2.all_events()
        assert len(events2) == 1
        assert events2[0].event_type == "AccessDenied"
