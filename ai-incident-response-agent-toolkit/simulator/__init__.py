"""Controlled Attack Simulator — Phase 2.

Generates synthetic cloud-like telemetry events that represent a realistic
attack scenario WITHOUT touching any real cloud infrastructure.

Usage:
    python -m simulator --scenario credential_compromise
    python -m simulator --scenario credential_compromise --fast
"""
from simulator.event_store import EventStore
from simulator.environment import SimulatedEnvironment
from simulator.scenarios.credential_compromise import CredentialCompromiseScenario

__all__ = ["EventStore", "SimulatedEnvironment", "CredentialCompromiseScenario"]
