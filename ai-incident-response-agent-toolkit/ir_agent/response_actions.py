"""Predefined response actions for simulated containment.

The LLM / deterministic policy recommends one of these named actions.
Human approval is required before any action executes.

Supports both:
  - Project 1 SimulatedCloudClient (authoritative external REST containment)
  - SimulatedEnvironment (in-memory local fallback for tests)

Available actions:
  - revoke_test_credential      Revoke credentials for the attacker identity
  - disable_test_identity       Disable the attacker identity entirely
  - block_user_access           Full atomic containment on Project 1
  - block_simulated_source      Block the attacker's source IP
  - restore_test_identity       Undo containment (for re-testing)
"""

from __future__ import annotations

from typing import Any, Dict, Optional, Union

from simulator.environment import SimulatedEnvironment
from detection.engine import Incident

# ─── Action registry ─────────────────────────────────────────────────────────

PREDEFINED_ACTIONS: dict[str, dict[str, Any]] = {
    "revoke_test_credential": {
        "display": "Revoke test credential for attacker identity",
        "description": (
            "Marks the attacker's credentials as invalid in the simulated environment. "
            "Subsequent simulated access attempts will be blocked."
        ),
        "severity_threshold": "MEDIUM",   # applies at MEDIUM or higher
    },
    "disable_test_identity": {
        "display": "Disable simulated attacker identity",
        "description": (
            "Fully disables the attacker identity in the simulated environment, "
            "preventing all further actions."
        ),
        "severity_threshold": "HIGH",
    },
    "block_user_access": {
        "display": "Atomic Full Containment (Block User Access)",
        "description": (
            "Disables user identity, revokes all credentials, and terminates active sessions "
            "in the external Simulated Cloud."
        ),
        "severity_threshold": "HIGH",
    },
    "block_simulated_source": {
        "display": "Block simulated source IP",
        "description": (
            "Adds the attacker's source IP to the simulated block list. "
            "Further events from this IP are rejected."
        ),
        "severity_threshold": "MEDIUM",
    },
    "restore_test_identity": {
        "display": "Restore test identity (undo containment)",
        "description": (
            "Re-enables the attacker identity. Used to reset state between demo runs."
        ),
        "severity_threshold": "LOW",
    },
}


def get_recommended_action(incident: Incident) -> str:
    """
    Return the most appropriate predefined action name for an incident.

    Decision logic:
      CRITICAL → disable_test_identity (or block_user_access)
      HIGH     → revoke_test_credential
      MEDIUM   → revoke_test_credential
      LOW      → block_simulated_source
    """
    severity = incident.severity
    if severity == "CRITICAL":
        return "disable_test_identity"
    if severity in ("HIGH", "MEDIUM"):
        return "revoke_test_credential"
    return "block_simulated_source"


def execute_action(
    action_name: str,
    env: Any,
    incident: Incident,
) -> dict[str, Any]:
    """
    Execute a predefined containment action against the simulated environment
    or external Simulated Cloud client.

    Returns a result dict with success/failure and state changes.
    """
    if action_name not in PREDEFINED_ACTIONS:
        return {"success": False, "error": f"Unknown action: {action_name}"}

    actor = incident.actor
    source_ip = incident.source_ip

    # Check if env is an external SimulatedCloudClient (has block_user_access method)
    if hasattr(env, "block_user_access") and hasattr(env, "get_audit_events"):
        reason = f"cdr_automated_containment_{incident.incident_id}"
        if action_name in ("disable_test_identity", "block_user_access", "revoke_test_credential"):
            cloud_res = env.block_user_access(identity_id=actor, reason=reason)
            result = {
                "success": cloud_res.get("success", True),
                "action": action_name,
                "target": actor,
                "status": cloud_res.get("status", "BLOCKED_AND_DISABLED"),
                "message": cloud_res.get("message", "Containment applied in Project 1."),
                "audit_event_id": cloud_res.get("audit_event_id"),
                "external_cloud": True,
            }
        elif action_name == "block_simulated_source":
            result = {"success": True, "action": "block_simulated_source", "ip": source_ip, "external_cloud": True}
        elif action_name == "restore_test_identity":
            result = env.reset_cloud_state()
            result["action"] = "restore_test_identity"
            result["success"] = True
        else:
            result = {"success": False, "error": "Unhandled action"}
    else:
        # Local SimulatedEnvironment
        if action_name in ("revoke_test_credential",):
            result = env.revoke_credentials(actor, reason=f"Containment for {incident.incident_id}")
        elif action_name in ("disable_test_identity", "block_user_access"):
            result = env.disable_identity(actor, reason=f"Containment for {incident.incident_id}")
        elif action_name == "block_simulated_source":
            result = env.block_ip(source_ip)
        elif action_name == "restore_test_identity":
            result = env.restore_identity(actor)
        else:
            result = {"success": False, "error": "Unhandled action"}

    result["action_name"] = action_name
    result["display"] = PREDEFINED_ACTIONS[action_name]["display"]
    result["incident_id"] = incident.incident_id
    return result
