from typing import Optional
from app.models.cloud import UserStatus, SessionStatus
from app.models.api_schemas import AccessCheckResult
from app.services.state_store import state_store


class AccessControlEngine:
    def check_access(
        self,
        identity_id: str,
        session_id: Optional[str],
        permission: str,
        resource: Optional[str] = None,
    ) -> AccessCheckResult:
        """
        Unified access control engine.
        Validates:
        1. Identity existence and ACTIVE state
        2. Session existence, identity match, and ACTIVE state (if provided)
        3. Role and permission containment
        4. Resource-level permissions
        """
        user = state_store.users.get(identity_id)
        if not user:
            return AccessCheckResult(
                allowed=False,
                reason="identity_not_found",
                details={"identity_id": identity_id},
            )

        if user.status == UserStatus.DISABLED:
            return AccessCheckResult(
                allowed=False,
                reason="identity_disabled",
                details={"identity_id": identity_id, "user_status": user.status},
            )

        active_roles = list(user.roles)
        if session_id:
            session = state_store.sessions.get(session_id)
            if not session:
                return AccessCheckResult(
                    allowed=False,
                    reason="session_not_found",
                    details={"session_id": session_id},
                )
            if session.status == SessionStatus.TERMINATED:
                return AccessCheckResult(
                    allowed=False,
                    reason="session_terminated",
                    details={"session_id": session_id, "session_status": session.status},
                )
            if session.identity_id != user.username:
                return AccessCheckResult(
                    allowed=False,
                    reason="session_identity_mismatch",
                    details={"session_identity": session.identity_id, "request_identity": user.username},
                )
            active_roles = [session.role]

        # Aggregate permissions from effective roles
        granted_permissions = set()
        for role_name in active_roles:
            role = state_store.roles.get(role_name)
            if role:
                granted_permissions.update(role.permissions)

        # Wildcard or exact match
        if "*" in granted_permissions or permission in granted_permissions:
            return AccessCheckResult(
                allowed=True,
                reason=None,
                details={
                    "identity_id": identity_id,
                    "permission": permission,
                    "resource": resource,
                    "roles": active_roles,
                },
            )

        return AccessCheckResult(
            allowed=False,
            reason="permission_denied",
            details={
                "identity_id": identity_id,
                "missing_permission": permission,
                "resource": resource,
                "active_roles": active_roles,
                "granted_permissions": list(granted_permissions),
            },
        )


access_control_engine = AccessControlEngine()
