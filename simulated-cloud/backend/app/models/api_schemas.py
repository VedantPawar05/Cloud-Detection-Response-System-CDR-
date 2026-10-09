from typing import Optional, List, Dict, Any
from pydantic import BaseModel
from app.models.cloud import (
    UserStatus,
    CredentialStatus,
    SessionStatus,
    AuditResult,
    IAMUser,
    IAMRole,
    Credential,
    Session,
    S3Bucket,
    S3Object,
    AuditEvent,
    CloudAccountOverview,
)


class LoginRequest(BaseModel):
    identity_id: str
    source_ip: Optional[str] = "10.0.0.25"
    role: Optional[str] = None


class LoginResponse(BaseModel):
    session_id: str
    identity_id: str
    role: str
    status: SessionStatus
    source_ip: str
    created_at: str


class LogoutRequest(BaseModel):
    session_id: str


class AssumeRoleRequest(BaseModel):
    identity_id: str
    session_id: Optional[str] = None
    target_role: str
    source_ip: Optional[str] = "10.0.0.25"


class AssumeRoleResponse(BaseModel):
    session_id: str
    identity_id: str
    role: str
    status: SessionStatus
    assumed_at: str


class CreateCredentialRequest(BaseModel):
    identity_id: str
    type: Optional[str] = "Access Key"


class ListBucketsRequest(BaseModel):
    identity_id: str
    session_id: Optional[str] = None


class ListObjectsRequest(BaseModel):
    identity_id: str
    session_id: Optional[str] = None
    bucket_name: str


class GetObjectRequest(BaseModel):
    identity_id: str
    session_id: Optional[str] = None
    bucket_name: str
    key: str


class AccessCheckResult(BaseModel):
    allowed: bool
    reason: Optional[str] = None
    details: Optional[Dict[str, Any]] = None


class GetObjectResponse(BaseModel):
    allowed: bool
    reason: Optional[str] = None
    object_data: Optional[S3Object] = None
    audit_event_id: Optional[str] = None


class SecurityActionRequest(BaseModel):
    identity_id: Optional[str] = None
    credential_id: Optional[str] = None
    session_id: Optional[str] = None
    reason: Optional[str] = "administrative_containment_action"


class SecurityActionResponse(BaseModel):
    success: bool
    action: str
    target: str
    status: str
    message: str
    audit_event_id: Optional[str] = None


class CloudStateResponse(BaseModel):
    overview: CloudAccountOverview
    users: List[IAMUser]
    roles: List[IAMRole]
    credentials: List[Credential]
    sessions: List[Session]
    buckets: List[S3Bucket]
    audit_events: List[AuditEvent]
