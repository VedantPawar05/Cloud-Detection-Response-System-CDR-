from enum import Enum
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class UserStatus(str, Enum):
    ACTIVE = "ACTIVE"
    DISABLED = "DISABLED"


class CredentialStatus(str, Enum):
    ACTIVE = "ACTIVE"
    REVOKED = "REVOKED"


class SessionStatus(str, Enum):
    ACTIVE = "ACTIVE"
    TERMINATED = "TERMINATED"


class SensitivityLevel(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class ClassificationLevel(str, Enum):
    PUBLIC = "PUBLIC"
    INTERNAL = "INTERNAL"
    RESTRICTED = "RESTRICTED"
    CONFIDENTIAL = "CONFIDENTIAL"


class AuditResult(str, Enum):
    SUCCESS = "SUCCESS"
    DENIED = "DENIED"
    ERROR = "ERROR"


class IAMRole(BaseModel):
    role_id: str
    name: str
    description: str
    permissions: List[str]


class Credential(BaseModel):
    credential_id: str
    identity_id: str
    type: str = "Access Key"
    status: CredentialStatus = CredentialStatus.ACTIVE
    created_at: str
    last_used: str
    is_simulated: bool = True


class Session(BaseModel):
    session_id: str
    identity_id: str
    role: str
    status: SessionStatus = SessionStatus.ACTIVE
    source_ip: str
    created_at: str
    last_activity: str


class IAMUser(BaseModel):
    user_id: str
    username: str
    display_name: str
    email: str
    status: UserStatus = UserStatus.ACTIVE
    created_at: str
    last_login: str
    roles: List[str] = Field(default_factory=list)
    credentials: List[str] = Field(default_factory=list)
    active_sessions: List[str] = Field(default_factory=list)


class S3Object(BaseModel):
    object_id: str
    key: str
    bucket_name: str
    size_bytes: int
    size_formatted: str
    content_type: str
    last_modified: str
    owner: str
    sensitivity: SensitivityLevel
    classification: ClassificationLevel
    access_permissions: List[str]
    content_preview: str
    is_simulated: bool = True


class S3Bucket(BaseModel):
    bucket_name: str
    region: str
    created_at: str
    owner: str
    access_policy: str
    object_count: int
    sensitivity_summary: str
    objects: List[S3Object] = Field(default_factory=list)


class AuditEvent(BaseModel):
    event_id: str
    timestamp: str
    identity: str
    session_id: Optional[str] = None
    operation: str
    service: str
    resource: str
    target: Optional[str] = None
    result: AuditResult
    source_ip: str
    reason: Optional[str] = None
    details: Optional[Dict[str, Any]] = None


class CloudAccountOverview(BaseModel):
    organization: str
    account_id: str
    region: str
    total_users: int
    active_users: int
    disabled_users: int
    active_sessions: int
    terminated_sessions: int
    total_buckets: int
    total_objects: int
    active_credentials: int
    revoked_credentials: int
    recent_activity_count: int
