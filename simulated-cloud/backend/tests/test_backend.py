import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.services.state_store import state_store
from app.models.cloud import UserStatus, CredentialStatus, SessionStatus, AuditResult

client = TestClient(app)


@pytest.fixture(autouse=True)
def reset_state():
    state_store.reset_to_seed_data()
    yield


def test_root_endpoint():
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["organization"] == "AcmeCloud Labs"
    assert data["simulated"] is True


def test_cloud_state_and_overview():
    response = client.get("/api/cloud/state")
    assert response.status_code == 200
    data = response.json()
    assert len(data["users"]) == 5
    assert len(data["roles"]) == 4
    assert len(data["buckets"]) == 4
    assert len(data["credentials"]) == 5
    assert data["overview"]["organization"] == "AcmeCloud Labs"


def test_iam_users_and_details():
    response = client.get("/api/iam/users")
    assert response.status_code == 200
    users = response.json()
    usernames = [u["username"] for u in users]
    assert "admin" in usernames
    assert "test-attacker" in usernames

    detail_res = client.get("/api/iam/users/test-attacker")
    assert detail_res.status_code == 200
    detail = detail_res.json()
    assert detail["user"]["username"] == "test-attacker"
    assert "s3:GetObject" in detail["effective_permissions"]
    assert len(detail["credentials"]) >= 1


def test_iam_roles():
    response = client.get("/api/iam/roles")
    assert response.status_code == 200
    roles = response.json()
    role_names = [r["name"] for r in roles]
    assert "developer-role" in role_names
    assert "admin-role" in role_names


def test_auth_login_and_logout():
    # Login active user
    login_res = client.post("/api/auth/login", json={"identity_id": "test-attacker"})
    assert login_res.status_code == 200
    login_data = login_res.json()
    session_id = login_data["session_id"]
    assert login_data["identity_id"] == "test-attacker"
    assert login_data["status"] == "ACTIVE"

    # Logout
    logout_res = client.post("/api/auth/logout", json={"session_id": session_id})
    assert logout_res.status_code == 200
    assert state_store.sessions[session_id].status == SessionStatus.TERMINATED


def test_s3_buckets_and_objects():
    response = client.get("/api/s3/buckets")
    assert response.status_code == 200
    buckets = response.json()
    assert len(buckets) == 4

    # Direct bucket lookup
    finance_res = client.get("/api/s3/buckets/finance-data")
    assert finance_res.status_code == 200
    finance_bucket = finance_res.json()
    keys = [obj["key"] for obj in finance_bucket["objects"]]
    assert "financial_report.pdf" in keys


def test_stateful_get_object_success():
    # Login as developer
    login_res = client.post("/api/auth/login", json={"identity_id": "developer"})
    session_id = login_res.json()["session_id"]

    # Access object
    get_res = client.post(
        "/api/s3/get-object",
        json={
            "identity_id": "developer",
            "session_id": session_id,
            "bucket_name": "company-data",
            "key": "company_overview.pdf",
        },
    )
    assert get_res.status_code == 200
    data = get_res.json()
    assert data["allowed"] is True
    assert data["object_data"]["key"] == "company_overview.pdf"
    assert "SYNTHETIC DOCUMENT" in data["object_data"]["content_preview"]


def test_permission_denied_for_unprivileged_operation():
    # service-account has readonly-role (s3:ListBucket, s3:GetObject)
    # Attempt to create credential (requires iam:CreateAccessKey)
    res = client.post(
        "/api/iam/create-credential",
        json={"identity_id": "service-account"},
    )
    assert res.status_code == 403
    assert "permission_denied" in res.json()["detail"]


def test_security_containment_apis():
    # 1. Disable user
    dis_res = client.post("/api/security/disable-user", json={"identity_id": "analyst"})
    assert dis_res.status_code == 200
    assert state_store.users["analyst"].status == UserStatus.DISABLED

    # 2. Revoke credential
    rev_res = client.post("/api/security/revoke-credential", json={"credential_id": "SIM-ACCESS-001"})
    assert rev_res.status_code == 200
    assert state_store.credentials["SIM-ACCESS-001"].status == CredentialStatus.REVOKED

    # 3. Terminate session
    term_res = client.post("/api/security/terminate-session", json={"session_id": "session-001"})
    assert term_res.status_code == 200
    assert state_store.sessions["session-001"].status == SessionStatus.TERMINATED


def test_critical_stateful_cdr_containment_lifecycle():
    """
    CRITICAL WORKFLOW TEST:
    1. Login as test-attacker
    2. Open finance-data and access financial_report.pdf
    3. Access succeeds, audit event generated
    4. Contain test-attacker via POST /api/security/block-user-access
    5. State confirms user DISABLED and sessions TERMINATED
    6. Attempt accessing financial_report.pdf again
    7. Access must fail with ACCESS DENIED, reason: identity_disabled
    8. Audit log records denied access event
    """
    # 1. Login
    login_res = client.post("/api/auth/login", json={"identity_id": "test-attacker"})
    assert login_res.status_code == 200
    session_id = login_res.json()["session_id"]

    # 2 & 3. Access financial_report.pdf
    access_res_1 = client.post(
        "/api/s3/get-object",
        json={
            "identity_id": "test-attacker",
            "session_id": session_id,
            "bucket_name": "finance-data",
            "key": "financial_report.pdf",
        },
    )
    assert access_res_1.status_code == 200
    data_1 = access_res_1.json()
    assert data_1["allowed"] is True
    assert data_1["object_data"]["classification"] == "CONFIDENTIAL"
    assert "ACMECLOUD LABS" in data_1["object_data"]["content_preview"]

    # 4. Containment block user
    block_res = client.post(
        "/api/security/block-user-access",
        json={"identity_id": "test-attacker", "reason": "suspicious_bulk_financial_recon"},
    )
    assert block_res.status_code == 200
    assert block_res.json()["status"] == "BLOCKED_AND_DISABLED"

    # 5. Check cloud state
    assert state_store.users["test-attacker"].status == UserStatus.DISABLED
    assert state_store.credentials["SIM-ACCESS-004"].status == CredentialStatus.REVOKED
    assert state_store.sessions[session_id].status == SessionStatus.TERMINATED

    # 6 & 7. Attempt accessing financial_report.pdf again
    access_res_2 = client.post(
        "/api/s3/get-object",
        json={
            "identity_id": "test-attacker",
            "session_id": session_id,
            "bucket_name": "finance-data",
            "key": "financial_report.pdf",
        },
    )
    assert access_res_2.status_code == 200
    data_2 = access_res_2.json()
    assert data_2["allowed"] is False
    assert data_2["reason"] == "identity_disabled"
    assert data_2["object_data"] is None

    # 8. Check audit log has the DENIED event
    events = client.get("/api/audit/events?identity=test-attacker").json()
    denied_events = [e for e in events if e["result"] == "DENIED" and e["operation"] == "GetObject"]
    assert len(denied_events) >= 1
    assert denied_events[0]["reason"] == "identity_disabled"
