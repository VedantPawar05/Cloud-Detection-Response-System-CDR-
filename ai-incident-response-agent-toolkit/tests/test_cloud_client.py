"""Tests for SimulatedCloudClient — Unit tests with mocked HTTP."""

from __future__ import annotations

import httpx
import pytest

from ir_agent.cloud.client import (
    SimulatedCloudClient,
    CloudClientError,
    CloudConnectionError,
    CloudAPIError,
    CloudAuthError,
)


def test_cloud_client_custom_base_url():
    client = SimulatedCloudClient(base_url="http://localhost:9000/")
    assert client.base_url == "http://localhost:9000"


def test_cloud_client_get_state_success():
    def custom_handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/api/cloud/state"
        return httpx.Response(
            status_code=200,
            json={"overview": {"organization": "AcmeCloud Labs"}, "users": [], "roles": []},
        )

    transport = httpx.MockTransport(custom_handler)
    mock_http_client = httpx.Client(transport=transport, base_url="http://testserver")
    client = SimulatedCloudClient(client=mock_http_client)

    state = client.get_cloud_state()
    assert state["overview"]["organization"] == "AcmeCloud Labs"


def test_cloud_client_login_success():
    def custom_handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/api/auth/login"
        return httpx.Response(
            status_code=200,
            json={"session_id": "session-123", "identity_id": "test-attacker", "status": "ACTIVE"},
        )

    transport = httpx.MockTransport(custom_handler)
    mock_http_client = httpx.Client(transport=transport, base_url="http://testserver")
    client = SimulatedCloudClient(client=mock_http_client)

    res = client.login(identity_id="test-attacker", source_ip="10.0.0.25")
    assert res["session_id"] == "session-123"
    assert res["identity_id"] == "test-attacker"


def test_cloud_client_connection_error():
    def failing_handler(request: httpx.Request):
        raise httpx.ConnectError("Failed to establish connection", request=request)

    transport = httpx.MockTransport(failing_handler)
    mock_http_client = httpx.Client(transport=transport, base_url="http://localhost:9000")
    client = SimulatedCloudClient(client=mock_http_client)

    with pytest.raises(CloudConnectionError) as exc_info:
        client.get_cloud_overview()
    assert "Could not connect to Simulated Cloud" in str(exc_info.value)


def test_cloud_client_auth_error_403():
    def custom_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(status_code=403, json={"detail": "Identity is DISABLED in simulated cloud."})

    transport = httpx.MockTransport(custom_handler)
    mock_http_client = httpx.Client(transport=transport, base_url="http://testserver")
    client = SimulatedCloudClient(client=mock_http_client)

    with pytest.raises(CloudAuthError) as exc_info:
        client.login("test-attacker")
    assert exc_info.value.status_code == 403
    assert "DISABLED" in str(exc_info.value.detail)


def test_cloud_client_server_error_500():
    def custom_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(status_code=500, json={"detail": "Internal error"})

    transport = httpx.MockTransport(custom_handler)
    mock_http_client = httpx.Client(transport=transport, base_url="http://testserver")
    client = SimulatedCloudClient(client=mock_http_client)

    with pytest.raises(CloudAPIError) as exc_info:
        client.get_cloud_state()
    assert exc_info.value.status_code == 500


def test_cloud_client_block_user_access():
    def custom_handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/api/security/block-user-access"
        return httpx.Response(
            status_code=200,
            json={
                "success": True,
                "action": "block-user-access",
                "target": "test-attacker",
                "status": "BLOCKED_AND_DISABLED",
                "message": "User disabled and sessions terminated.",
                "audit_event_id": "evt-contain-001",
            },
        )

    transport = httpx.MockTransport(custom_handler)
    mock_http_client = httpx.Client(transport=transport, base_url="http://testserver")
    client = SimulatedCloudClient(client=mock_http_client)

    res = client.block_user_access("test-attacker", reason="test_reason")
    assert res["success"] is True
    assert res["status"] == "BLOCKED_AND_DISABLED"
    assert res["audit_event_id"] == "evt-contain-001"


def test_cloud_client_get_object():
    def custom_handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/api/s3/get-object"
        return httpx.Response(
            status_code=200,
            json={
                "allowed": True,
                "reason": None,
                "object_data": {"key": "financial_report.pdf"},
                "audit_event_id": "evt-get-001",
            },
        )

    transport = httpx.MockTransport(custom_handler)
    mock_http_client = httpx.Client(transport=transport, base_url="http://testserver")
    client = SimulatedCloudClient(client=mock_http_client)

    res = client.get_object("test-attacker", "finance-data", "financial_report.pdf")
    assert res["allowed"] is True
    assert res["audit_event_id"] == "evt-get-001"
