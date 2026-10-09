"""Simulated Cloud integration package for Project 2 (CDR)."""

from ir_agent.cloud.client import (
    SimulatedCloudClient,
    CloudClientError,
    CloudConnectionError,
    CloudAPIError,
    CloudAuthError,
)
from ir_agent.cloud.collector import CloudEventCollector
from ir_agent.cloud.attack_controller import ControlledAttackController
from ir_agent.cloud.containment import (
    execute_external_containment,
    verify_external_containment,
)

__all__ = [
    "SimulatedCloudClient",
    "CloudClientError",
    "CloudConnectionError",
    "CloudAPIError",
    "CloudAuthError",
    "CloudEventCollector",
    "ControlledAttackController",
    "execute_external_containment",
    "verify_external_containment",
]
