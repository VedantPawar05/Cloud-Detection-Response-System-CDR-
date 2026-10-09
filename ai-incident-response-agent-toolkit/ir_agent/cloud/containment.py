"""External Cloud Containment and Verification.

Executes atomic containment against Project 1 (POST /api/security/block-user-access)
and verifies containment effectiveness by testing access denial and querying CloudTrail
for DENIED audit events.
"""

from __future__ import annotations

import logging
from typing import Any, Dict, Optional

from ir_agent.cloud.client import SimulatedCloudClient

logger = logging.getLogger("ir_agent.cloud.containment")


def execute_external_containment(
    client: SimulatedCloudClient,
    identity_id: str = "test-attacker",
    reason: str = "cdr_automated_containment_sensitive_data_exfiltration",
) -> Dict[str, Any]:
    """
    Execute authoritative containment against Project 1.

    Calls POST /api/security/block-user-access.
    Project 1 disables user, revokes credentials, and terminates sessions.
    """
    logger.info(f"Applying external containment for identity '{identity_id}'...")
    response = client.block_user_access(identity_id=identity_id, reason=reason)
    return response


def verify_external_containment(
    client: SimulatedCloudClient,
    identity_id: str = "test-attacker",
    bucket_name: str = "finance-data",
    key: str = "financial_report.pdf",
) -> Dict[str, Any]:
    """
    Perform containment verification against Project 1.

    1. Attempts POST /api/s3/get-object for sensitive file.
    2. Verifies that Project 1 responds with:
       allowed = False, reason = "identity_disabled"
    3. Fetches audit events from Project 1 to confirm the DENIED audit event is recorded.
    """
    logger.info(f"Verifying containment against '{bucket_name}/{key}' for identity '{identity_id}'...")

    # Step 1: Perform test access attempt
    get_res = client.get_object(
        identity_id=identity_id,
        bucket_name=bucket_name,
        key=key,
        session_id=None,
    )

    allowed = get_res.get("allowed", True)
    reason = get_res.get("reason", "")
    audit_event_id = get_res.get("audit_event_id")

    is_blocked = (allowed is False) and (reason == "identity_disabled")

    # Step 2: Fetch the corresponding DENIED audit event from CloudTrail
    denied_events = client.get_audit_events(
        identity=identity_id,
        operation="GetObject",
        result="DENIED",
        limit=10,
    )

    denied_event_found = False
    matching_event = None
    if denied_events:
        for ev in denied_events:
            if ev.get("reason") == "identity_disabled":
                denied_event_found = True
                matching_event = ev
                break

    verified = is_blocked and denied_event_found

    return {
        "verified": verified,
        "access_blocked": is_blocked,
        "allowed": allowed,
        "reason": reason,
        "test_operation": "GetObject",
        "test_target": f"{bucket_name}/{key}",
        "audit_event_id": audit_event_id,
        "denied_event_found": denied_event_found,
        "denied_event": matching_event,
        "status_label": "CONTAINMENT VERIFIED" if verified else "CONTAINMENT UNVERIFIED",
    }
