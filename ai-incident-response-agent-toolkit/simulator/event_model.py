"""Synthetic cloud event data model.

Each SyntheticEvent is a self-contained structured record mimicking the kind
of telemetry a cloud audit-log would produce. No real cloud calls are made.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone
from typing import Any


@dataclass
class SyntheticEvent:
    """One synthetic cloud audit event."""

    event_id: str = field(default_factory=lambda: str(uuid.uuid4()))
    timestamp: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    event_type: str = ""           # e.g. ConsoleLogin, AssumeRole
    actor: str = ""                # identity performing the action
    source_ip: str = ""            # simulated source IP
    cloud_service: str = ""        # e.g. iam, s3, sts
    resource: str = ""             # target resource ARN or name
    action: str = ""               # API call name
    severity: str = "LOW"          # LOW | MEDIUM | HIGH | CRITICAL
    scenario_id: str = ""          # ties events to a scenario run
    metadata: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, d: dict[str, Any]) -> "SyntheticEvent":
        return cls(**{k: v for k, v in d.items() if k in cls.__dataclass_fields__})
