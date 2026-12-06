"""Tests for FastAPI Web API (web.api.main)."""

import time
import pytest
from fastapi.testclient import TestClient

from web.api.main import app, session


@pytest.fixture(autouse=True)
def reset_session():
    """Reset the demo session before each test."""
    session.reset()
    yield
    session.reset()


@pytest.fixture
def client():
    return TestClient(app)


def test_health_endpoint(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "online"
    assert "ollama" in data
    assert data["ollama"]["target_model"] == "qwen2.5:1.5b"
    assert "simulated_cloud" in data
    assert data["system"] == "Cloud Detection & Response System (CDR)"


def test_events_empty_initially(client):
    response = client.get("/api/events")
    assert response.status_code == 200
    data = response.json()
    assert data["count"] == 0
    assert data["events"] == []


def test_incidents_empty_initially(client):
    response = client.get("/api/incidents")
    assert response.status_code == 200
    data = response.json()
    assert data["count"] == 0
    assert data["incidents"] == []


def test_demo_state_initially(client):
    response = client.get("/api/demo/state")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "idle"
    assert data["events_count"] == 0
    assert data["incident"] is None


def test_incident_not_found(client):
    response = client.get("/api/incidents/INC-NONEXISTENT")
    assert response.status_code == 404


def test_simulation_and_containment_pipeline(client):
    """Test full pipeline: start simulation (skip_ai=True for speed) -> verify events & incident -> approve containment."""
    # 1. Start simulation
    resp = client.post("/api/demo/start", json={"scenario": "credential_compromise", "speed": "fast", "skip_ai": True, "mode": "local"})
    assert resp.status_code == 200
    assert resp.json()["status"] == "simulating"

    # Wait for background thread to reach autonomous containment (or awaiting_approval)
    for _ in range(50):
        time.sleep(0.1)
        st = client.get("/api/demo/state").json()
        if st["status"] in ("contained", "awaiting_approval"):
            break

    state = client.get("/api/demo/state").json()
    assert state["status"] in ("contained", "awaiting_approval"), f"Expected contained, got {state['status']}"
    assert state["events_count"] >= 7
    assert state["incident"] is not None
    inc_id = state["incident"]["incident_id"]

    # 2. Check events endpoint
    ev_resp = client.get("/api/events")
    assert ev_resp.status_code == 200
    assert ev_resp.json()["count"] >= 7

    # 3. Check incident endpoint
    inc_resp = client.get(f"/api/incidents/{inc_id}")
    assert inc_resp.status_code == 200
    assert inc_resp.json()["incident_id"] == inc_id

    # 4. Check timeline endpoint
    tl_resp = client.get(f"/api/incidents/{inc_id}/timeline")
    assert tl_resp.status_code == 200
    assert len(tl_resp.json()["timeline"]) >= 7

    # 5. Check impact endpoint
    impact_resp = client.get(f"/api/incidents/{inc_id}/impact")
    assert impact_resp.status_code == 200
    assert impact_resp.json()["affected_identity"] == "test-attacker"
    assert len(impact_resp.json()["observed_sensitive_actions"]) > 0

    # 6. Check response recommendation endpoint
    resp_rec = client.get(f"/api/incidents/{inc_id}/response")
    assert resp_rec.status_code == 200
    assert resp_rec.json()["recommended_action"] in ("disable_test_identity", "revoke_test_credential")

    # 7. Check GenAI analysis endpoint
    analysis_resp = client.get(f"/api/incidents/{inc_id}/analysis")
    assert analysis_resp.status_code == 200
    assert "Local" in analysis_resp.json()["model_type"]
    assert "qwen2.5:1.5b" in analysis_resp.json()["model_name"]

    # 8. Approve containment
    appr_resp = client.post(f"/api/incidents/{inc_id}/response/approve")
    assert appr_resp.status_code == 200
    assert appr_resp.json()["status"] == "CONTAINED"
    assert appr_resp.json()["access_blocked"] is True

    # 9. Verify final contained state
    final_st = client.get("/api/demo/state").json()
    assert final_st["status"] == "contained"
    assert final_st["access_blocked"] is True
    assert final_st["metrics"]["contained"] == 1

    # 10. Verify report info and endpoints
    report_info = client.get(f"/api/incidents/{inc_id}/report").json()
    assert report_info["available"] is True
    assert report_info["html_url"] == "/api/reports/html"
    assert report_info["json_url"] == "/api/reports/json"

    html_resp = client.get("/api/reports/html")
    assert html_resp.status_code == 200
    assert "text/html" in html_resp.headers.get("content-type", "")

    json_resp = client.get("/api/reports/json")
    assert json_resp.status_code == 200
    report_data = json_resp.json()
    assert "narrative" in report_data
    assert "demo" in report_data
    assert report_data["demo"]["incident"]["incident_id"] == inc_id


def test_rejection_pipeline(client):
    """Test operator rejecting containment."""
    resp = client.post("/api/demo/start", json={"scenario": "credential_compromise", "speed": "fast", "skip_ai": True, "mode": "local"})
    assert resp.status_code == 200

    for _ in range(50):
        time.sleep(0.1)
        st = client.get("/api/demo/state").json()
        if st["status"] == "awaiting_approval":
            break

    state = client.get("/api/demo/state").json()
    inc_id = state["incident"]["incident_id"]

    rej_resp = client.post(f"/api/incidents/{inc_id}/response/reject")
    assert rej_resp.status_code == 200
    assert rej_resp.json()["status"] == "REJECTED"

    final_st = client.get("/api/demo/state").json()
    assert final_st["status"] == "rejected"
    assert final_st["containment_result"] is None


def test_duplicate_simulation_returns_409(client):
    """Test that starting another simulation while one is in progress returns HTTP 409."""
    with session.lock:
        session.status = "simulating"

    resp = client.post("/api/demo/start", json={"scenario": "credential_compromise", "speed": "fast", "skip_ai": True})
    assert resp.status_code == 409
    assert "already running" in resp.json()["detail"]


def test_approve_when_not_awaiting_approval_returns_400(client):
    """Test that approving containment before awaiting_approval state returns HTTP 400."""
    with session.lock:
        session.status = "idle"
        from detection.engine import Incident
        session.incident = Incident(
            incident_id="INC-TEST",
            rule_name="test_rule",
            rule_description="Test",
            severity="HIGH",
            trigger_event_id="evt-1",
            actor="test-attacker",
            source_ip="10.0.0.1",
            affected_resources=["s3"],
            related_event_ids=["evt-1"],
            event_types_seen=["ConsoleLogin"],
        )

    resp = client.post("/api/incidents/INC-TEST/response/approve")
    assert resp.status_code == 400
    assert "Cannot approve" in resp.json()["detail"]
