"""Simulated environment state.

Tracks the state of synthetic identities and resources so that
containment actions have observable, reversible effects within the
demo without touching real infrastructure.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any


@dataclass
class SimulatedIdentity:
    name: str
    status: str = "ACTIVE"          # ACTIVE | DISABLED | REVOKED
    credentials_valid: bool = True
    containment_reason: str = ""
    contained_at: str = ""

    def disable(self, reason: str = "simulated containment") -> None:
        self.status = "DISABLED"
        self.credentials_valid = False
        self.containment_reason = reason
        self.contained_at = datetime.now(timezone.utc).isoformat()

    def revoke_credentials(self, reason: str = "credential revoked") -> None:
        self.credentials_valid = False
        self.containment_reason = reason
        self.contained_at = datetime.now(timezone.utc).isoformat()

    def restore(self) -> None:
        self.status = "ACTIVE"
        self.credentials_valid = True
        self.containment_reason = ""
        self.contained_at = ""

    def is_blocked(self) -> bool:
        return not self.credentials_valid or self.status != "ACTIVE"

    def to_dict(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "status": self.status,
            "credentials_valid": self.credentials_valid,
            "containment_reason": self.containment_reason,
            "contained_at": self.contained_at,
        }


@dataclass
class SimulatedResource:
    arn: str
    accessible: bool = True

    def block(self) -> None:
        self.accessible = False

    def restore(self) -> None:
        self.accessible = True


class SimulatedEnvironment:
    """Global simulated cloud environment state."""

    def __init__(self) -> None:
        # Predefined test identities
        self.identities: dict[str, SimulatedIdentity] = {
            "test-attacker": SimulatedIdentity(name="test-attacker"),
            "test-role": SimulatedIdentity(name="test-role"),
        }
        # Predefined test resources
        self.resources: dict[str, SimulatedResource] = {
            "arn:sim:s3:::sensitive-bucket": SimulatedResource(
                arn="arn:sim:s3:::sensitive-bucket"
            )
        }
        self.blocked_ips: set[str] = set()

    # ── containment actions ──────────────────────────────────────────────────

    def disable_identity(self, name: str, reason: str = "AI-recommended containment") -> dict:
        identity = self._get_or_create(name)
        identity.disable(reason)
        return {"action": "disable_identity", "identity": name, "new_status": identity.status, "success": True}

    def revoke_credentials(self, name: str, reason: str = "credential revocation") -> dict:
        identity = self._get_or_create(name)
        identity.revoke_credentials(reason)
        return {"action": "revoke_credentials", "identity": name, "credentials_valid": False, "success": True}

    def block_ip(self, ip: str) -> dict:
        self.blocked_ips.add(ip)
        return {"action": "block_ip", "ip": ip, "success": True}

    def restore_identity(self, name: str) -> dict:
        identity = self._get_or_create(name)
        identity.restore()
        return {"action": "restore_identity", "identity": name, "new_status": identity.status, "success": True}

    # ── query helpers ────────────────────────────────────────────────────────

    def is_identity_blocked(self, name: str) -> bool:
        identity = self.identities.get(name)
        return identity.is_blocked() if identity else False

    def is_ip_blocked(self, ip: str) -> bool:
        return ip in self.blocked_ips

    def can_proceed(self, actor: str, source_ip: str) -> bool:
        """Return True if the actor/IP are allowed to continue acting."""
        if self.is_ip_blocked(source_ip):
            return False
        if self.is_identity_blocked(actor):
            return False
        return True

    def state_summary(self) -> dict[str, Any]:
        return {
            "identities": {k: v.to_dict() for k, v in self.identities.items()},
            "blocked_ips": list(self.blocked_ips),
            "resources": {k: {"accessible": v.accessible} for k, v in self.resources.items()},
        }

    def _get_or_create(self, name: str) -> SimulatedIdentity:
        if name not in self.identities:
            self.identities[name] = SimulatedIdentity(name=name)
        return self.identities[name]
