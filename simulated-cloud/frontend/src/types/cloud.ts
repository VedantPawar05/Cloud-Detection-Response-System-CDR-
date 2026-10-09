export type UserStatus = 'ACTIVE' | 'DISABLED';
export type CredentialStatus = 'ACTIVE' | 'REVOKED';
export type SessionStatus = 'ACTIVE' | 'TERMINATED';
export type SensitivityLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type ClassificationLevel = 'PUBLIC' | 'INTERNAL' | 'RESTRICTED' | 'CONFIDENTIAL';
export type AuditResult = 'SUCCESS' | 'DENIED' | 'ERROR';

export interface IAMRole {
  role_id: string;
  name: string;
  description: string;
  permissions: string[];
}

export interface Credential {
  credential_id: string;
  identity_id: string;
  type: string;
  status: CredentialStatus;
  created_at: string;
  last_used: string;
  is_simulated?: boolean;
}

export interface Session {
  session_id: string;
  identity_id: string;
  role: string;
  status: SessionStatus;
  source_ip: string;
  created_at: string;
  last_activity: string;
}

export interface IAMUser {
  user_id: string;
  username: string;
  display_name: string;
  email: string;
  status: UserStatus;
  created_at: string;
  last_login: string;
  roles: string[];
  credentials: string[];
  active_sessions: string[];
}

export interface S3Object {
  object_id: string;
  key: string;
  bucket_name: string;
  size_bytes: number;
  size_formatted: string;
  content_type: string;
  last_modified: string;
  owner: string;
  sensitivity: SensitivityLevel;
  classification: ClassificationLevel;
  access_permissions: string[];
  content_preview: string;
  is_simulated?: boolean;
}

export interface S3Bucket {
  bucket_name: string;
  region: string;
  created_at: string;
  owner: string;
  access_policy: string;
  object_count: number;
  sensitivity_summary: string;
  objects: S3Object[];
}

export interface AuditEvent {
  event_id: string;
  timestamp: string;
  identity: string;
  session_id?: string | null;
  operation: string;
  service: string;
  resource: string;
  target?: string | null;
  result: AuditResult;
  source_ip: string;
  reason?: string | null;
  details?: Record<string, unknown> | null;
}

export interface CloudAccountOverview {
  organization: string;
  account_id: string;
  region: string;
  total_users: number;
  active_users: number;
  disabled_users: number;
  active_sessions: number;
  terminated_sessions: number;
  total_buckets: number;
  total_objects: number;
  active_credentials: number;
  revoked_credentials: number;
  recent_activity_count: number;
}

export interface CloudState {
  overview: CloudAccountOverview;
  users: IAMUser[];
  roles: IAMRole[];
  credentials: Credential[];
  sessions: Session[];
  buckets: S3Bucket[];
  audit_events: AuditEvent[];
}

export interface GetObjectResponse {
  allowed: boolean;
  reason?: string | null;
  object_data?: S3Object | null;
  audit_event_id?: string | null;
}

export interface SecurityActionResponse {
  success: boolean;
  action: string;
  target: string;
  status: string;
  message: string;
  audit_event_id?: string | null;
}
