from datetime import datetime, timezone
import uuid
from typing import Optional, Dict, Any, List
from app.models.cloud import AuditEvent, AuditResult


class AuditLogger:
    def __init__(self):
        self.events: List[AuditEvent] = []

    def log(
        self,
        identity: str,
        operation: str,
        service: str,
        resource: str,
        result: AuditResult,
        source_ip: str = "10.0.0.25",
        session_id: Optional[str] = None,
        target: Optional[str] = None,
        reason: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
    ) -> AuditEvent:
        event_id = f"evt-{uuid.uuid4().hex[:8]}"
        timestamp = datetime.now(timezone.utc).isoformat()

        event = AuditEvent(
            event_id=event_id,
            timestamp=timestamp,
            identity=identity,
            session_id=session_id,
            operation=operation,
            service=service,
            resource=resource,
            target=target,
            result=result,
            source_ip=source_ip,
            reason=reason,
            details=details,
        )
        self.events.insert(0, event)  # newest first
        return event

    def get_events(
        self,
        identity: Optional[str] = None,
        service: Optional[str] = None,
        operation: Optional[str] = None,
        result: Optional[AuditResult] = None,
        limit: int = 100,
    ) -> List[AuditEvent]:
        filtered = self.events
        if identity:
            filtered = [e for e in filtered if e.identity.lower() == identity.lower()]
        if service:
            filtered = [e for e in filtered if e.service.lower() == service.lower()]
        if operation:
            filtered = [e for e in filtered if e.operation.lower() == operation.lower()]
        if result:
            filtered = [e for e in filtered if e.result == result]
        return filtered[:limit]


audit_logger = AuditLogger()
