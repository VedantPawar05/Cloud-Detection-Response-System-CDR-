"""External Cloud Event Collector.

Ingests real audit events from Project 1 (GET /api/audit/events) and maps them
faithfully to the internal SyntheticEvent model for detection and correlation.
Preserves authentic event IDs and timestamps.
"""

from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional

from ir_agent.cloud.client import SimulatedCloudClient
from simulator.event_model import SyntheticEvent

logger = logging.getLogger("ir_agent.cloud.collector")


def map_cloud_severity(operation: str, service: str, resource: str, details: Optional[Dict[str, Any]] = None, result: str = "SUCCESS") -> str:
    """Determine event severity from cloud operation and resource sensitivity."""
    op = operation
    svc = service.upper()
    det = details or {}
    sensitivity = det.get("sensitivity", "").upper()

    if op in ("AttachRolePolicy", "PutRolePolicy", "CreateAccessKey"):
        return "CRITICAL"
    if op == "GetObject":
        if sensitivity in ("HIGH", "CRITICAL") or "finance" in resource.lower() or "employee" in resource.lower() or "project" in resource.lower():
            return "HIGH"
        return "MEDIUM"
    if op in ("AssumeRole", "AssumeRoleWithSAML", "BlockUserAccess", "DisableUser"):
        return "HIGH"
    if op in ("ConsoleLogin", "ListBuckets", "ListObjects", "RevokeCredential", "TerminateSession"):
        return "MEDIUM"
    if op in ("GetCallerIdentity", "Describe*", "ListUsers", "ListRoles"):
        return "LOW"
    return "LOW" if result == "DENIED" else "MEDIUM"


class CloudEventCollector:
    """Collector that polls or fetches audit events from the external Simulated Cloud."""

    def __init__(self, client: Optional[SimulatedCloudClient] = None) -> None:
        self.client = client or SimulatedCloudClient()

    def audit_to_synthetic_event(
        self,
        event_dict: Dict[str, Any],
        scenario_id: Optional[str] = None,
    ) -> SyntheticEvent:
        """
        Convert an audit event dict from Project 1 into CDR SyntheticEvent.
        Retains the authentic event_id and timestamp returned by the Simulated Cloud.
        """
        event_id = event_dict.get("event_id", "")
        timestamp = event_dict.get("timestamp", "")
        identity = event_dict.get("identity", "")
        operation = event_dict.get("operation", "")
        service = event_dict.get("service", "cloud")
        resource_raw = event_dict.get("resource", "")
        target = event_dict.get("target")
        result = event_dict.get("result", "SUCCESS")
        source_ip = event_dict.get("source_ip", "10.0.0.25")
        reason = event_dict.get("reason")
        details = event_dict.get("details") or {}

        # Construct normalized resource ARN/path
        if resource_raw.startswith("arn:"):
            resource_str = resource_raw
        elif service.upper() == "S3":
            resource_str = f"arn:sim-aws:s3:::{resource_raw}" + (f"/{target}" if target else "")
        elif service.upper() == "IAM":
            resource_str = f"arn:sim-aws:iam:::user/{identity}" if not resource_raw else f"arn:sim-aws:iam:::{resource_raw}"
        elif service.upper() == "STS":
            resource_str = f"arn:sim-aws:iam:::{resource_raw}"
        else:
            resource_str = resource_raw or f"arn:sim-aws:{service.lower()}:::{identity}"

        severity = map_cloud_severity(operation, service, resource_str, details=details, result=result)

        derived_scenario_id = scenario_id or f"SIM-EXT-{identity}"

        return SyntheticEvent(
            event_id=event_id,
            timestamp=timestamp,
            event_type=operation,
            actor=identity,
            source_ip=source_ip,
            cloud_service=service.lower(),
            resource=resource_str,
            action=operation,
            severity=severity,
            scenario_id=derived_scenario_id,
            metadata={
                "session_id": event_dict.get("session_id"),
                "result": result,
                "reason": reason,
                "target": target,
                "details": details,
                "external_cloud": True,
                "blocked": result == "DENIED",
            },
        )

    def fetch_events(
        self,
        identity: Optional[str] = None,
        service: Optional[str] = None,
        operation: Optional[str] = None,
        result: Optional[str] = None,
        limit: int = 100,
        scenario_id: Optional[str] = None,
    ) -> List[SyntheticEvent]:
        """Fetch audit events from the external simulated cloud and return SyntheticEvents."""
        raw_events = self.client.get_audit_events(
            identity=identity,
            service=service,
            operation=operation,
            result=result,
            limit=limit,
        )

        return [
            self.audit_to_synthetic_event(e, scenario_id=scenario_id)
            for e in raw_events
        ]
