from datetime import datetime, timezone
import uuid
from fastapi import APIRouter, HTTPException
from app.models.api_schemas import LoginRequest, LoginResponse, LogoutRequest
from app.models.cloud import Session, SessionStatus, UserStatus, AuditResult
from app.services.state_store import state_store
from app.services.audit_logger import audit_logger

router = APIRouter(prefix="/api/auth", tags=["Simulated Auth & Sessions"])


@router.post("/login", response_model=LoginResponse)
def login(request: LoginRequest):
    """
    Simulated console login.
    Checks identity status, provisions a stateful session, and emits a ConsoleLogin audit event.
    """
    user = state_store.users.get(request.identity_id)
    if not user:
        audit_logger.log(
            identity=request.identity_id,
            operation="ConsoleLogin",
            service="IAM",
            resource="AcmeCloud Labs Console",
            result=AuditResult.DENIED,
            source_ip=request.source_ip or "10.0.0.25",
            reason="identity_not_found",
        )
        raise HTTPException(status_code=404, detail="Identity not found in simulated cloud.")

    if user.status == UserStatus.DISABLED:
        audit_logger.log(
            identity=request.identity_id,
            operation="ConsoleLogin",
            service="IAM",
            resource="AcmeCloud Labs Console",
            result=AuditResult.DENIED,
            source_ip=request.source_ip or "10.0.0.25",
            reason="identity_disabled",
        )
        raise HTTPException(status_code=403, detail="Identity is DISABLED in simulated cloud.")

    # Determine assigned role
    selected_role = request.role or (user.roles[0] if user.roles else "readonly-role")
    session_id = f"session-{uuid.uuid4().hex[:6]}"
    now_str = datetime.now(timezone.utc).isoformat()

    session = Session(
        session_id=session_id,
        identity_id=user.username,
        role=selected_role,
        status=SessionStatus.ACTIVE,
        source_ip=request.source_ip or "10.0.0.25",
        created_at=now_str,
        last_activity=now_str,
    )

    state_store.sessions[session_id] = session
    if session_id not in user.active_sessions:
        user.active_sessions.append(session_id)
    user.last_login = now_str

    audit_logger.log(
        identity=user.username,
        session_id=session_id,
        operation="ConsoleLogin",
        service="IAM",
        resource="AcmeCloud Labs Console",
        result=AuditResult.SUCCESS,
        source_ip=request.source_ip or "10.0.0.25",
        details={"assumed_role": selected_role},
    )

    return LoginResponse(
        session_id=session_id,
        identity_id=user.username,
        role=selected_role,
        status=session.status,
        source_ip=session.source_ip,
        created_at=session.created_at,
    )


@router.post("/logout")
def logout(request: LogoutRequest):
    """Terminates an active session and emits a Logout audit event."""
    session = state_store.sessions.get(request.session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")

    state_store.terminate_session(request.session_id)

    audit_logger.log(
        identity=session.identity_id,
        session_id=session.session_id,
        operation="Logout",
        service="IAM",
        resource="AcmeCloud Labs Console",
        result=AuditResult.SUCCESS,
        source_ip=session.source_ip,
    )

    return {"message": "Session terminated successfully.", "session_id": request.session_id}
