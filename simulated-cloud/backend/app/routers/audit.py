from typing import List, Optional
from fastapi import APIRouter, Query
from app.models.cloud import AuditEvent, AuditResult
from app.services.audit_logger import audit_logger

router = APIRouter(prefix="/api/audit", tags=["Simulated CloudTrail / Activity"])


@router.get("/events", response_model=List[AuditEvent])
def get_audit_events(
    identity: Optional[str] = Query(None, description="Filter by identity/user"),
    service: Optional[str] = Query(None, description="Filter by service name (e.g. S3, IAM, STS)"),
    operation: Optional[str] = Query(None, description="Filter by operation (e.g. GetObject, ConsoleLogin)"),
    result: Optional[AuditResult] = Query(None, description="Filter by outcome (SUCCESS, DENIED, ERROR)"),
    limit: int = Query(100, ge=1, le=500, description="Max number of events to return"),
):
    """
    Returns simulated CloudTrail audit events with rich filtering capabilities.
    This exact event stream will be queried/consumed by future CDR systems.
    """
    return audit_logger.get_events(
        identity=identity,
        service=service,
        operation=operation,
        result=result,
        limit=limit,
    )
