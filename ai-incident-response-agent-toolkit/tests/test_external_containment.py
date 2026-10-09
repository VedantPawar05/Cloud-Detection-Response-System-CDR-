"""Tests for External Containment and Verification."""

from __future__ import annotations

import httpx
import pytest

from ir_agent.cloud.client import SimulatedCloudClient
from ir_agent.cloud.containment import (
    execute_external_containment,
    verify_external_containment,
)
from detection.engine import Incident
from ir_agent.response_actions import execute_action


def test_execute_external_containment():
    def custom_handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/api/security/block-user-access"
        return httpx.Response(
            status_code=200,
            json={
                "success": True,
                "action": "block-user-access",
                "target": "test-attacker",
                "status": "BLOCKED_AND_DISABLED",
                "message": "User disabled, credentials revoked, sessions terminated.",
                "audit_event_id": "evt-contain-123",
            },
        )

    transport = httpx.MockTransport(custom_handler)
    mock_client = httpx.Client(transport=transport, base_url="http://testserver")
    cloud_client = SimulatedCloudClient(client=mock_client)

    res = execute_external_containment(cloud_client, identity_id="test-attacker")
    assert res["success"] is True
    assert res["status"] == "BLOCKED_AND_DISABLED"
    assert res["audit_event_id"] == "evt-contain-123"


def test_execute_action_with_cloud_client():
    def custom_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            status_code=200,
            json={
                "success": True,
                "action": "block-user-access",
                "target": "test-attacker",
                "status": "BLOCKED_AND_DISABLED",
                "message": "Complete containment applied.",
                "audit_event_id": "evt-contain-456",
            },
        )

    transport = httpx.MockTransport(custom_handler)
    mock_client = httpx.Client(transport=transport, base_url="http://testserver")
    cloud_client = SimulatedCloudClient(client=mock_client)

    incident = Incident(
        incident_id="INC-TEST-01",
        actor="test-attacker",
        severity="HIGH",
    )

    action_res = execute_action("disable_test_identity", cloud_client, incident)
    assert action_res["success"] is True
    assert action_res["status"] == "BLOCKED_AND_DISABLED"
    assert action_res["external_cloud"] is True


def test_verify_external_containment_success():
    def custom_handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path == "/api/s3/get-object":
            return httpx.Response(
                status_code=200,
                json={
                    "allowed": False,
                    "reason": "identity_disabled",
                    "object_data": None,
                    "audit_event_id": "evt-denied-001",
                },
            )
        if path == "/api/audit/events":
            return httpx.Response(
                status_code=200,
                json=[
                    {
                        "event_id": "evt-denied-001",
                        "identity": "test-attacker",
                        "operation": "GetObject",
                        "service": "S3",
                        "result": "DENIED",
                        "reason": "identity_disabled",
                        "source_ip": "10.0.0.25",
                    }
                ],
            )
        return httpx.Response(404)

    transport = httpx.MockTransport(custom_handler)
    mock_client = httpx.Client(transport=transport, base_url="http://testserver")
    cloud_client = SimulatedCloudClient(client=mock_client)

    verification = verify_external_containment(
        client=cloud_client,
        identity_id="test-attacker",
        bucket_name="finance-data",
        key="financial_report.pdf",
    )

    assert verification["verified"] is True
    assert verification["access_blocked"] is True
    assert verification["allowed"] is False
    assert verification["reason"] == "identity_disabled"
    assert verification["denied_event_found"] is True
    assert verification["status_label"] == "CONTAINMENT VERIFIED"
