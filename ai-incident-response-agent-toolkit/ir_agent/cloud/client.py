"""REST client for the external Simulated Cloud Environment (Project 1).

Authoritative integration specification: CDR_INTEGRATION_CONTRACT.md
Base URL: http://localhost:9000 (configurable via SIMULATED_CLOUD_URL)
"""

from __future__ import annotations

import logging
import os
from typing import Any, Dict, List, Optional
import httpx

logger = logging.getLogger("ir_agent.cloud.client")

DEFAULT_SIMULATED_CLOUD_URL = "http://localhost:9000"


class CloudClientError(Exception):
    """Base exception for Simulated Cloud Client errors."""
    pass


class CloudConnectionError(CloudClientError):
    """Raised when the simulated cloud service cannot be reached."""
    pass


class CloudAPIError(CloudClientError):
    """Raised when the simulated cloud returns an unexpected HTTP error."""

    def __init__(self, message: str, status_code: int = 500, detail: Any = None):
        super().__init__(f"{message} (HTTP {status_code}): {detail}")
        self.status_code = status_code
        self.detail = detail


class CloudAuthError(CloudAPIError):
    """Raised when authentication or authorization fails unexpectedly."""
    pass


class SimulatedCloudClient:
    """HTTP REST client to interface with Project 1 (Simulated AWS Cloud)."""

    def __init__(
        self,
        base_url: Optional[str] = None,
        timeout: float = 5.0,
        client: Optional[httpx.Client] = None,
    ) -> None:
        self.base_url = (base_url or os.environ.get("SIMULATED_CLOUD_URL", DEFAULT_SIMULATED_CLOUD_URL)).rstrip("/")
        self.timeout = timeout
        self._client = client or httpx.Client(base_url=self.base_url, timeout=self.timeout)

    def close(self) -> None:
        """Close the underlying HTTP client session."""
        self._client.close()

    def __enter__(self) -> "SimulatedCloudClient":
        return self

    def __exit__(self, exc_type, exc_val, exc_tb) -> None:
        self.close()

    def _request(
        self,
        method: str,
        path: str,
        params: Optional[Dict[str, Any]] = None,
        json_data: Optional[Dict[str, Any]] = None,
    ) -> Any:
        """Execute an HTTP request against the Simulated Cloud with standardized error handling."""
        try:
            response = self._client.request(
                method=method,
                url=path,
                params=params,
                json=json_data,
            )
        except httpx.ConnectError as exc:
            logger.error(f"Failed to connect to Simulated Cloud at {self.base_url}: {exc}")
            raise CloudConnectionError(
                f"Could not connect to Simulated Cloud at {self.base_url}. Ensure Project 1 is running on port 9000."
            ) from exc
        except httpx.TimeoutException as exc:
            logger.error(f"Timeout while communicating with Simulated Cloud at {self.base_url}: {exc}")
            raise CloudConnectionError(f"Request to Simulated Cloud timed out ({self.timeout}s): {exc}") from exc
        except httpx.RequestError as exc:
            logger.error(f"HTTP request error: {exc}")
            raise CloudClientError(f"HTTP request failed: {exc}") from exc

        if response.is_success:
            if response.status_code == 204 or not response.content:
                return {}
            try:
                return response.json()
            except ValueError:
                return response.text

        # Handle known HTTP error codes
        detail = None
        try:
            detail_data = response.json()
            detail = detail_data.get("detail", detail_data)
        except Exception:
            detail = response.text

        if response.status_code in (401, 403):
            raise CloudAuthError(f"Access error for {path}", status_code=response.status_code, detail=detail)
        raise CloudAPIError(f"Simulated Cloud request failed for {path}", status_code=response.status_code, detail=detail)

    # ── Cloud State & Management ─────────────────────────────────────────────

    def get_cloud_state(self) -> Dict[str, Any]:
        """GET /api/cloud/state - Retrieve authoritative snapshot of cloud state."""
        return self._request("GET", "/api/cloud/state")

    def get_cloud_overview(self) -> Dict[str, Any]:
        """GET /api/cloud/overview - Retrieve summary metric counts."""
        return self._request("GET", "/api/cloud/overview")

    def reset_cloud_state(self) -> Dict[str, Any]:
        """POST /api/cloud/reset - Reset simulated cloud to initial seed state."""
        return self._request("POST", "/api/cloud/reset")

    # ── Authentication & Sessions ────────────────────────────────────────────

    def login(
        self,
        identity_id: str,
        source_ip: str = "10.0.0.25",
        role: Optional[str] = None,
    ) -> Dict[str, Any]:
        """POST /api/auth/login - Simulate console login."""
        payload: Dict[str, Any] = {"identity_id": identity_id, "source_ip": source_ip}
        if role:
            payload["role"] = role
        return self._request("POST", "/api/auth/login", json_data=payload)

    def logout(self, session_id: str) -> Dict[str, Any]:
        """POST /api/auth/logout - Terminate an active session."""
        return self._request("POST", "/api/auth/logout", json_data={"session_id": session_id})

    # ── IAM & STS ────────────────────────────────────────────────────────────

    def list_users(self) -> List[Dict[str, Any]]:
        """GET /api/iam/users - List all simulated IAM users."""
        return self._request("GET", "/api/iam/users")

    def get_user_detail(self, user_id_or_name: str) -> Dict[str, Any]:
        """GET /api/iam/users/{user_id_or_name} - Get detailed user profile and permissions."""
        return self._request("GET", f"/api/iam/users/{user_id_or_name}")

    def list_roles(self) -> List[Dict[str, Any]]:
        """GET /api/iam/roles - List all simulated IAM roles."""
        return self._request("GET", "/api/iam/roles")

    def assume_role(
        self,
        identity_id: str,
        target_role: str,
        session_id: Optional[str] = None,
        source_ip: str = "10.0.0.25",
    ) -> Dict[str, Any]:
        """POST /api/iam/assume-role - Simulate STS AssumeRole."""
        payload = {
            "identity_id": identity_id,
            "target_role": target_role,
            "session_id": session_id,
            "source_ip": source_ip,
        }
        return self._request("POST", "/api/iam/assume-role", json_data=payload)

    def create_credential(
        self,
        identity_id: str,
        type_: str = "Access Key",
    ) -> Dict[str, Any]:
        """POST /api/iam/create-credential - Simulate creating an access key."""
        return self._request("POST", "/api/iam/create-credential", json_data={"identity_id": identity_id, "type": type_})

    # ── S3 Storage Operations ────────────────────────────────────────────────

    def list_buckets(
        self,
        identity_id: str,
        session_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """POST /api/s3/list-buckets - Statefully list S3 buckets with IAM evaluation."""
        return self._request("POST", "/api/s3/list-buckets", json_data={"identity_id": identity_id, "session_id": session_id})

    def list_objects(
        self,
        identity_id: str,
        bucket_name: str,
        session_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """POST /api/s3/list-objects - Statefully list objects inside an S3 bucket."""
        payload = {
            "identity_id": identity_id,
            "bucket_name": bucket_name,
            "session_id": session_id,
        }
        return self._request("POST", "/api/s3/list-objects", json_data=payload)

    def get_object(
        self,
        identity_id: str,
        bucket_name: str,
        key: str,
        session_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """POST /api/s3/get-object - Statefully fetch S3 object with access check and audit log."""
        payload = {
            "identity_id": identity_id,
            "bucket_name": bucket_name,
            "key": key,
            "session_id": session_id,
        }
        return self._request("POST", "/api/s3/get-object", json_data=payload)

    # ── Audit Events (CloudTrail Stream) ─────────────────────────────────────

    def get_audit_events(
        self,
        identity: Optional[str] = None,
        service: Optional[str] = None,
        operation: Optional[str] = None,
        result: Optional[str] = None,
        limit: int = 100,
    ) -> List[Dict[str, Any]]:
        """GET /api/audit/events - Query CloudTrail audit event logs."""
        params: Dict[str, Any] = {"limit": limit}
        if identity:
            params["identity"] = identity
        if service:
            params["service"] = service
        if operation:
            params["operation"] = operation
        if result:
            params["result"] = result
        return self._request("GET", "/api/audit/events", params=params)

    # ── Containment & Security ───────────────────────────────────────────────

    def block_user_access(
        self,
        identity_id: str,
        reason: str = "cdr_automated_containment_sensitive_data_exfiltration",
    ) -> Dict[str, Any]:
        """
        POST /api/security/block-user-access - Atomic full containment.
        Disables the user, revokes credentials, and terminates sessions.
        """
        payload = {
            "identity_id": identity_id,
            "reason": reason,
        }
        return self._request("POST", "/api/security/block-user-access", json_data=payload)

    def disable_user(
        self,
        identity_id: str,
        reason: Optional[str] = None,
    ) -> Dict[str, Any]:
        """POST /api/security/disable-user - Granular user disable."""
        return self._request("POST", "/api/security/disable-user", json_data={"identity_id": identity_id, "reason": reason})

    def revoke_credential(
        self,
        credential_id: str,
        reason: Optional[str] = None,
    ) -> Dict[str, Any]:
        """POST /api/security/revoke-credential - Granular credential revocation."""
        return self._request("POST", "/api/security/revoke-credential", json_data={"credential_id": credential_id, "reason": reason})

    def terminate_session(
        self,
        session_id: str,
        reason: Optional[str] = None,
    ) -> Dict[str, Any]:
        """POST /api/security/terminate-session - Granular session termination."""
        return self._request("POST", "/api/security/terminate-session", json_data={"session_id": session_id, "reason": reason})

    def get_security_summary(self) -> Dict[str, Any]:
        """GET /api/security/summary - Retrieve security posture and containment summary."""
        return self._request("GET", "/api/security/summary")
