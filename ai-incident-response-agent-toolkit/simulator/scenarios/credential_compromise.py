"""Credential Compromise attack scenario.

Generates a realistic sequence of synthetic AWS-style cloud events
representing an attacker who has obtained valid credentials and is
escalating access.  No real AWS calls are made.

Event sequence (T+offset seconds):
  T+0   ConsoleLogin         — attacker logs in from suspicious IP
  T+3   GetCallerIdentity    — recon: who am I?
  T+6   AssumeRole           — lateral: assume a higher-privilege role
  T+9   AttachRolePolicy     — privilege escalation: attach admin policy
  T+12  ListBuckets          — discovery: enumerate S3 buckets
  T+15  GetObject            — collection: read sensitive file
  T+18  CreateAccessKey      — persistence: create new long-term key
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone, timedelta
from typing import Iterator

from simulator.event_model import SyntheticEvent
from simulator.environment import SimulatedEnvironment


# High-risk event types that drive detection rules
ATTACK_SEQUENCE = [
    ("ConsoleLogin",      "iam",  "arn:sim:iam:::user/test-attacker",       "ConsoleLogin",       "MEDIUM"),
    ("GetCallerIdentity", "sts",  "arn:sim:sts:::assumed-role/test-role",    "GetCallerIdentity",  "LOW"),
    ("AssumeRole",        "sts",  "arn:sim:iam:::role/admin-role",           "AssumeRole",         "HIGH"),
    ("AttachRolePolicy",  "iam",  "arn:sim:iam:::role/admin-role",           "AttachRolePolicy",   "CRITICAL"),
    ("ListBuckets",       "s3",   "arn:sim:s3:::*",                          "ListBuckets",        "MEDIUM"),
    ("GetObject",         "s3",   "arn:sim:s3:::sensitive-bucket/secret.txt","GetObject",          "HIGH"),
    ("CreateAccessKey",   "iam",  "arn:sim:iam:::user/test-attacker",        "CreateAccessKey",    "CRITICAL"),
]

SCENARIO_NAME = "credential_compromise"
ATTACKER_ACTOR = "test-attacker"
ATTACKER_IP = "198.51.100.42"  # RFC-5737 documentation range — safe synthetic IP


class CredentialCompromiseScenario:
    """Generates synthetic credential-compromise events.

    Parameters
    ----------
    env:
        Shared simulated environment.  The scenario respects containment
        state — if the actor is blocked, subsequent events are skipped.
    delay_seconds:
        Seconds between events in demo mode. 0 = fast/test mode.
    """

    def __init__(
        self,
        env: SimulatedEnvironment | None = None,
        delay_seconds: float = 2.0,
    ) -> None:
        self.env = env or SimulatedEnvironment()
        self.delay_seconds = delay_seconds
        self.scenario_id = f"SIM-{SCENARIO_NAME.upper()}-{uuid.uuid4().hex[:8].upper()}"

    def generate_events(self) -> Iterator[SyntheticEvent]:
        """Yield each event in sequence, respecting environment containment."""
        base_time = datetime.now(timezone.utc)

        for i, (event_type, service, resource, action, severity) in enumerate(ATTACK_SEQUENCE):
            # Respect containment: if actor/IP is blocked, stop generating
            if not self.env.can_proceed(ATTACKER_ACTOR, ATTACKER_IP):
                yield SyntheticEvent(
                    timestamp=(base_time + timedelta(seconds=i * 3)).isoformat(),
                    event_type="AccessDenied",
                    actor=ATTACKER_ACTOR,
                    source_ip=ATTACKER_IP,
                    cloud_service=service,
                    resource=resource,
                    action=action,
                    severity="LOW",
                    scenario_id=self.scenario_id,
                    metadata={"blocked": True, "reason": "simulated containment active"},
                )
                return

            yield SyntheticEvent(
                timestamp=(base_time + timedelta(seconds=i * 3)).isoformat(),
                event_type=event_type,
                actor=ATTACKER_ACTOR,
                source_ip=ATTACKER_IP,
                cloud_service=service,
                resource=resource,
                action=action,
                severity=severity,
                scenario_id=self.scenario_id,
                metadata={
                    "account_id": "444455556666",
                    "region": "us-east-1",
                    "user_agent": "aws-cli/2.15.0",
                    "step": i + 1,
                    "total_steps": len(ATTACK_SEQUENCE),
                },
            )

    def all_events(self) -> list[SyntheticEvent]:
        """Return all events as a list (for non-streaming use)."""
        return list(self.generate_events())
