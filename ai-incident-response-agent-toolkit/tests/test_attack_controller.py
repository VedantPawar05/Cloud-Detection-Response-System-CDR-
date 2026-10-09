"""Tests for ControlledAttackController — Mocked HTTP testing."""

from __future__ import annotations

import httpx
import pytest

from ir_agent.cloud.attack_controller import ControlledAttackController
from ir_agent.cloud.client import SimulatedCloudClient


def test_controlled_attack_sequence_flow():
    """Verify ControlledAttackController executes the expected sequence of HTTP requests."""
    called_endpoints = []

    def custom_handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        called_endpoints.append(path)

        if path == "/api/cloud/reset":
            return httpx.Response(200, json={"message": "reset"})
        if path == "/api/auth/login":
            return httpx.Response(200, json={"session_id": "session-test-01", "identity_id": "test-attacker"})
        if path == "/api/iam/assume-role":
            return httpx.Response(200, json={"session_id": "session-sts-01", "role": "admin-role", "identity_id": "test-attacker"})
        if path == "/api/s3/list-buckets":
            return httpx.Response(200, json={"allowed": True, "buckets": []})
        if path == "/api/s3/list-objects":
            return httpx.Response(200, json={"allowed": True, "objects": []})
        if path == "/api/s3/get-object":
            return httpx.Response(200, json={"allowed": True, "object_data": {"key": "financial_report.pdf"}})
        if path == "/api/iam/create-credential":
            return httpx.Response(200, json={"credential_id": "SIM-ACCESS-999", "identity_id": "test-attacker"})

        return httpx.Response(404, json={"detail": "not found"})

    transport = httpx.MockTransport(custom_handler)
    mock_client = httpx.Client(transport=transport, base_url="http://testserver")
    cloud_client = SimulatedCloudClient(client=mock_client)

    controller = ControlledAttackController(client=cloud_client)
    ops = controller.run_credential_compromise(
        attacker_id="test-attacker",
        source_ip="10.0.0.25",
        delay_seconds=0.0,
        reset_cloud=True,
    )

    assert len(ops) >= 7
    expected_paths = [
        "/api/cloud/reset",
        "/api/auth/login",
        "/api/iam/assume-role",
        "/api/s3/list-buckets",
        "/api/s3/list-objects",
        "/api/s3/get-object",
        "/api/iam/create-credential",
    ]
    for p in expected_paths:
        assert p in called_endpoints, f"Expected endpoint {p} was not called"
