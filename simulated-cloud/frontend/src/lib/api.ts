import {
  CloudState,
  CloudAccountOverview,
  IAMUser,
  IAMRole,
  Credential,
  Session,
  S3Bucket,
  AuditEvent,
  GetObjectResponse,
  SecurityActionResponse,
} from '@/types/cloud';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:9000';

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    let errorDetail = `HTTP Error ${response.status}`;
    try {
      const errJson = await response.json();
      errorDetail = errJson.detail || errJson.message || errorDetail;
    } catch {
      // ignore
    }
    throw new Error(errorDetail);
  }

  return response.json();
}

export const CloudApi = {
  // Cloud State
  getCloudState: () => request<CloudState>('/api/cloud/state'),
  getOverview: () => request<CloudAccountOverview>('/api/cloud/overview'),
  resetCloudState: () => request<{ message: string }>('/api/cloud/reset', { method: 'POST' }),

  // Auth & Session
  login: (identity_id: string, role?: string, source_ip?: string) =>
    request<{
      session_id: string;
      identity_id: string;
      role: string;
      status: string;
      source_ip: string;
      created_at: string;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identity_id, role, source_ip: source_ip || '10.0.0.25' }),
    }),

  logout: (session_id: string) =>
    request<{ message: string; session_id: string }>('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ session_id }),
    }),

  // IAM
  getUsers: () => request<IAMUser[]>('/api/iam/users'),
  getUserDetail: (userIdOrName: string) =>
    request<{
      user: IAMUser;
      effective_permissions: string[];
      credentials: Credential[];
      sessions: Session[];
      recent_activity: AuditEvent[];
    }>(`/api/iam/users/${userIdOrName}`),

  getRoles: () => request<IAMRole[]>('/api/iam/roles'),
  getRoleDetail: (roleName: string) =>
    request<{
      role: IAMRole;
      attached_users: string[];
      permissions: string[];
    }>(`/api/iam/roles/${roleName}`),

  getCredentials: () => request<Credential[]>('/api/iam/credentials'),
  getSessions: () => request<Session[]>('/api/iam/sessions'),

  assumeRole: (identity_id: string, target_role: string, session_id?: string) =>
    request<{
      session_id: string;
      identity_id: string;
      role: string;
      status: string;
      assumed_at: string;
    }>('/api/iam/assume-role', {
      method: 'POST',
      body: JSON.stringify({ identity_id, target_role, session_id }),
    }),

  createCredential: (identity_id: string, type = 'Access Key') =>
    request<Credential>('/api/iam/create-credential', {
      method: 'POST',
      body: JSON.stringify({ identity_id, type }),
    }),

  // S3 Storage
  getBuckets: () => request<S3Bucket[]>('/api/s3/buckets'),
  getBucket: (bucketName: string) => request<S3Bucket>(`/api/s3/buckets/${bucketName}`),

  statefulGetObject: (identity_id: string, bucket_name: string, key: string, session_id?: string) =>
    request<GetObjectResponse>('/api/s3/get-object', {
      method: 'POST',
      body: JSON.stringify({ identity_id, bucket_name, key, session_id }),
    }),

  // Audit / CloudTrail
  getAuditEvents: (params?: {
    identity?: string;
    service?: string;
    operation?: string;
    result?: string;
    limit?: number;
  }) => {
    const searchParams = new URLSearchParams();
    if (params?.identity) searchParams.append('identity', params.identity);
    if (params?.service) searchParams.append('service', params.service);
    if (params?.operation) searchParams.append('operation', params.operation);
    if (params?.result) searchParams.append('result', params.result);
    if (params?.limit) searchParams.append('limit', params.limit.toString());
    const query = searchParams.toString();
    return request<AuditEvent[]>(`/api/audit/events${query ? `?${query}` : ''}`);
  },

  // Security & Containment
  getSecuritySummary: () => request<Record<string, unknown>>('/api/security/summary'),

  disableUser: (identity_id: string, reason = 'manual_containment_action') =>
    request<SecurityActionResponse>('/api/security/disable-user', {
      method: 'POST',
      body: JSON.stringify({ identity_id, reason }),
    }),

  revokeCredential: (credential_id: string, reason = 'manual_containment_action') =>
    request<SecurityActionResponse>('/api/security/revoke-credential', {
      method: 'POST',
      body: JSON.stringify({ credential_id, reason }),
    }),

  terminateSession: (session_id: string, reason = 'manual_containment_action') =>
    request<SecurityActionResponse>('/api/security/terminate-session', {
      method: 'POST',
      body: JSON.stringify({ session_id, reason }),
    }),

  blockUserAccess: (identity_id: string, reason = 'automated_containment_block') =>
    request<SecurityActionResponse>('/api/security/block-user-access', {
      method: 'POST',
      body: JSON.stringify({ identity_id, reason }),
    }),
};
