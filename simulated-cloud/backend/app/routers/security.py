from fastapi import APIRouter, HTTPException
from app.models.api_schemas import SecurityActionRequest, SecurityActionResponse
from app.models.cloud import AuditResult
from app.services.state_store import state_store
from app.services.audit_logger import audit_logger

router = APIRouter(prefix="/api/security", tags=["Security & Containment APIs"])


@router.get("/summary")
def get_security_summary():
    """Returns security posture summary and active containment statistics."""
    overview = state_store.get_overview()
    return {
        "posture": "MONITORED",
        "containment_ready": True,
        "active_users": overview.active_users,
        "disabled_users": overview.disabled_users,
        "active_credentials": overview.active_credentials,
        "revoked_credentials": overview.revoked_credentials,
        "active_sessions": overview.active_sessions,
        "terminated_sessions": overview.terminated_sessions,
        "total_security_events": len([e for e in audit_logger.events if e.result == AuditResult.DENIED]),
    }


@router.post("/disable-user", response_model=SecurityActionResponse)
def disable_user(request: SecurityActionRequest):
    """
    Simulated containment action: Disables an IAM user in cloud state.
    Cascades to revoke user credentials and terminate active sessions.
    """
    if not request.identity_id:
        raise HTTPException(status_code=400, detail="identity_id is required.")

    success = state_store.disable_user(request.identity_id)
    if not success:
        raise HTTPException(status_code=404, detail=f"User {request.identity_id} not found.")

    audit_event = audit_logger.log(
        identity="sec-admin",
        operation="DisableUser",
        service="Security",
        resource=f"user/{request.identity_id}",
        target=request.identity_id,
        result=AuditResult.SUCCESS,
        source_ip="10.0.0.99",
        reason=request.reason or "administrative_containment_action",
    )

    return SecurityActionResponse(
        success=True,
        action="disable-user",
        target=request.identity_id,
        status="DISABLED",
        message=f"User {request.identity_id} disabled and sessions terminated successfully.",
        audit_event_id=audit_event.event_id,
    )


@router.post("/revoke-credential", response_model=SecurityActionResponse)
def revoke_credential(request: SecurityActionRequest):
    """Simulated containment action: Revokes a specific access key credential."""
    if not request.credential_id:
        raise HTTPException(status_code=400, detail="credential_id is required.")

    success = state_store.revoke_credential(request.credential_id)
    if not success:
        raise HTTPException(status_code=404, detail=f"Credential {request.credential_id} not found.")

    audit_event = audit_logger.log(
        identity="sec-admin",
        operation="RevokeCredential",
        service="Security",
        resource=f"credential/{request.credential_id}",
        target=request.credential_id,
        result=AuditResult.SUCCESS,
        source_ip="10.0.0.99",
        reason=request.reason or "administrative_containment_action",
    )

    return SecurityActionResponse(
        success=True,
        action="revoke-credential",
        target=request.credential_id,
        status="REVOKED",
        message=f"Credential {request.credential_id} revoked successfully.",
        audit_event_id=audit_event.event_id,
    )


@router.post("/terminate-session", response_model=SecurityActionResponse)
def terminate_session(request: SecurityActionRequest):
    """Simulated containment action: Terminates an active cloud session."""
    if not request.session_id:
        raise HTTPException(status_code=400, detail="session_id is required.")

    success = state_store.terminate_session(request.session_id)
    if not success:
        raise HTTPException(status_code=404, detail=f"Session {request.session_id} not found.")

    audit_event = audit_logger.log(
        identity="sec-admin",
        operation="TerminateSession",
        service="Security",
        resource=f"session/{request.session_id}",
        target=request.session_id,
        result=AuditResult.SUCCESS,
        source_ip="10.0.0.99",
        reason=request.reason or "administrative_containment_action",
    )

    return SecurityActionResponse(
        success=True,
        action="terminate-session",
        target=request.session_id,
        status="TERMINATED",
        message=f"Session {request.session_id} terminated successfully.",
        audit_event_id=audit_event.event_id,
    )


@router.post("/block-user-access", response_model=SecurityActionResponse)
def block_user_access(request: SecurityActionRequest):
    """
    Comprehensive containment action for CDR systems:
    1. Sets user status to DISABLED
    2. Revokes all associated access credentials
    3. Terminates all active user sessions
    """
    if not request.identity_id:
        raise HTTPException(status_code=400, detail="identity_id is required.")

    success = state_store.block_user_access(request.identity_id)
    if not success:
        raise HTTPException(status_code=404, detail=f"User {request.identity_id} not found.")

    audit_event = audit_logger.log(
        identity="cdr-containment-engine",
        operation="BlockUserAccess",
        service="Security",
        resource=f"user/{request.identity_id}",
        target=request.identity_id,
        result=AuditResult.SUCCESS,
        source_ip="10.0.0.99",
        reason=request.reason or "automated_cdr_threat_containment",
    )

    return SecurityActionResponse(
        success=True,
        action="block-user-access",
        target=request.identity_id,
        status="BLOCKED_AND_DISABLED",
        message=f"Complete containment applied to {request.identity_id}. User disabled, creds revoked, sessions terminated.",
        audit_event_id=audit_event.event_id,
    )
