from datetime import datetime, timezone
import uuid
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query
from app.models.cloud import IAMUser, IAMRole, Credential, Session, AuditResult, CredentialStatus, SessionStatus
from app.models.api_schemas import AssumeRoleRequest, AssumeRoleResponse, CreateCredentialRequest
from app.services.state_store import state_store
from app.services.access_control import access_control_engine
from app.services.audit_logger import audit_logger

router = APIRouter(prefix="/api/iam", tags=["Simulated IAM"])


@router.get("/users", response_model=List[IAMUser])
def list_users():
    """Lists all synthetic IAM users."""
    return list(state_store.users.values())


@router.get("/users/{user_id_or_name}")
def get_user_detail(user_id_or_name: str):
    """Retrieves full profile, roles, credentials, sessions, and activity for a given user."""
    user = None
    for u in state_store.users.values():
        if u.user_id == user_id_or_name or u.username == user_id_or_name:
            user = u
            break

    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    user_creds = [c for c in state_store.credentials.values() if c.identity_id == user.username]
    user_sessions = [s for s in state_store.sessions.values() if s.identity_id == user.username]
    user_activity = audit_logger.get_events(identity=user.username, limit=20)

    # Aggregate user permissions from assigned roles
    permissions = set()
    for role_name in user.roles:
        role = state_store.roles.get(role_name)
        if role:
            permissions.update(role.permissions)

    return {
        "user": user,
        "effective_permissions": list(permissions),
        "credentials": user_creds,
        "sessions": user_sessions,
        "recent_activity": user_activity,
    }


@router.get("/roles", response_model=List[IAMRole])
def list_roles():
    """Lists all synthetic IAM roles."""
    return list(state_store.roles.values())


@router.get("/roles/{role_name}")
def get_role_detail(role_name: str):
    """Retrieves details of a specific role and attached identities."""
    role = state_store.roles.get(role_name)
    if not role:
        raise HTTPException(status_code=404, detail="Role not found.")

    attached_users = [u.username for u in state_store.users.values() if role_name in u.roles]
    return {
        "role": role,
        "attached_users": attached_users,
        "permissions": role.permissions,
    }


@router.get("/credentials", response_model=List[Credential])
def list_credentials():
    """Lists all synthetic credentials."""
    return list(state_store.credentials.values())


@router.get("/sessions", response_model=List[Session])
def list_sessions():
    """Lists all active and terminated simulated sessions."""
    return list(state_store.sessions.values())


@router.post("/assume-role", response_model=AssumeRoleResponse)
def assume_role(request: AssumeRoleRequest):
    """Simulates STS AssumeRole operation."""
    # Check access
    check = access_control_engine.check_access(
        identity_id=request.identity_id,
        session_id=request.session_id,
        permission="sts:GetCallerIdentity",
        resource=f"arn:sim-aws:iam::123456789012:role/{request.target_role}",
    )

    if not check.allowed:
        audit_logger.log(
            identity=request.identity_id,
            session_id=request.session_id,
            operation="AssumeRole",
            service="STS",
            resource=f"role/{request.target_role}",
            result=AuditResult.DENIED,
            source_ip=request.source_ip or "10.0.0.25",
            reason=check.reason,
        )
        raise HTTPException(status_code=403, detail=f"AssumeRole denied: {check.reason}")

    target_role = state_store.roles.get(request.target_role)
    if not target_role:
        raise HTTPException(status_code=404, detail="Target role not found.")

    new_session_id = f"session-sts-{uuid.uuid4().hex[:6]}"
    now_str = datetime.now(timezone.utc).isoformat()

    new_session = Session(
        session_id=new_session_id,
        identity_id=request.identity_id,
        role=request.target_role,
        status=SessionStatus.ACTIVE,
        source_ip=request.source_ip or "10.0.0.25",
        created_at=now_str,
        last_activity=now_str,
    )
    state_store.sessions[new_session_id] = new_session

    user = state_store.users.get(request.identity_id)
    if user:
        user.active_sessions.append(new_session_id)

    audit_logger.log(
        identity=request.identity_id,
        session_id=new_session_id,
        operation="AssumeRole",
        service="STS",
        resource=f"role/{request.target_role}",
        result=AuditResult.SUCCESS,
        source_ip=request.source_ip or "10.0.0.25",
    )

    return AssumeRoleResponse(
        session_id=new_session_id,
        identity_id=request.identity_id,
        role=request.target_role,
        status=new_session.status,
        assumed_at=now_str,
    )


@router.post("/create-credential", response_model=Credential)
def create_credential(request: CreateCredentialRequest):
    """Simulates creating an IAM access key."""
    check = access_control_engine.check_access(
        identity_id=request.identity_id,
        session_id=None,
        permission="iam:CreateAccessKey",
        resource="arn:sim-aws:iam::123456789012:user",
    )

    user = state_store.users.get(request.identity_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    cred_idx = len(state_store.credentials) + 1
    cred_id = f"SIM-ACCESS-{cred_idx:03d}"
    now_str = datetime.now(timezone.utc).isoformat()

    new_cred = Credential(
        credential_id=cred_id,
        identity_id=request.identity_id,
        type=request.type or "Access Key",
        status=CredentialStatus.ACTIVE,
        created_at=now_str,
        last_used="Never",
    )
    state_store.credentials[cred_id] = new_cred
    user.credentials.append(cred_id)

    audit_logger.log(
        identity=request.identity_id,
        operation="CreateAccessKey",
        service="IAM",
        resource=f"user/{request.identity_id}",
        target=cred_id,
        result=AuditResult.SUCCESS if check.allowed else AuditResult.DENIED,
        source_ip="10.0.0.25",
        reason=None if check.allowed else check.reason,
    )

    if not check.allowed:
        # Rollback and raise
        del state_store.credentials[cred_id]
        user.credentials.remove(cred_id)
        raise HTTPException(status_code=403, detail=f"Permission denied: {check.reason}")

    return new_cred
