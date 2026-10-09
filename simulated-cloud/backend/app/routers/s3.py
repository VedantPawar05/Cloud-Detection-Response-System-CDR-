from typing import List, Optional
from fastapi import APIRouter, HTTPException
from app.models.cloud import S3Bucket, S3Object, AuditResult
from app.models.api_schemas import (
    ListBucketsRequest,
    ListObjectsRequest,
    GetObjectRequest,
    GetObjectResponse,
)
from app.services.state_store import state_store
from app.services.access_control import access_control_engine
from app.services.audit_logger import audit_logger

router = APIRouter(prefix="/api/s3", tags=["Simulated S3 Storage"])


@router.get("/buckets", response_model=List[S3Bucket])
def list_buckets():
    """Returns all simulated S3 buckets."""
    return list(state_store.buckets.values())


@router.get("/buckets/{bucket_name}", response_model=S3Bucket)
def get_bucket(bucket_name: str):
    """Returns details and objects inside a specific bucket."""
    bucket = state_store.buckets.get(bucket_name)
    if not bucket:
        raise HTTPException(status_code=404, detail="Bucket not found.")
    return bucket


@router.get("/objects/{bucket_name}/{key:path}", response_model=S3Object)
def get_object_metadata(bucket_name: str, key: str):
    """Fetches static object metadata without access check."""
    bucket = state_store.buckets.get(bucket_name)
    if not bucket:
        raise HTTPException(status_code=404, detail="Bucket not found.")
    for obj in bucket.objects:
        if obj.key == key:
            return obj
    raise HTTPException(status_code=404, detail="Object not found.")


@router.post("/list-buckets")
def stateful_list_buckets(request: ListBucketsRequest):
    """Simulates S3 ListBuckets with stateful IAM access check and audit logging."""
    check = access_control_engine.check_access(
        identity_id=request.identity_id,
        session_id=request.session_id,
        permission="s3:ListBucket",
        resource="arn:sim-aws:s3:::*",
    )

    if not check.allowed:
        audit_event = audit_logger.log(
            identity=request.identity_id,
            session_id=request.session_id,
            operation="ListBuckets",
            service="S3",
            resource="arn:sim-aws:s3:::*",
            result=AuditResult.DENIED,
            source_ip="10.0.0.25",
            reason=check.reason,
        )
        return {
            "allowed": False,
            "reason": check.reason,
            "buckets": [],
            "audit_event_id": audit_event.event_id,
        }

    audit_event = audit_logger.log(
        identity=request.identity_id,
        session_id=request.session_id,
        operation="ListBuckets",
        service="S3",
        resource="arn:sim-aws:s3:::*",
        result=AuditResult.SUCCESS,
        source_ip="10.0.0.25",
    )

    return {
        "allowed": True,
        "reason": None,
        "buckets": list(state_store.buckets.values()),
        "audit_event_id": audit_event.event_id,
    }


@router.post("/list-objects")
def stateful_list_objects(request: ListObjectsRequest):
    """Simulates S3 ListObjects with stateful IAM access check and audit logging."""
    check = access_control_engine.check_access(
        identity_id=request.identity_id,
        session_id=request.session_id,
        permission="s3:ListBucket",
        resource=f"arn:sim-aws:s3:::{request.bucket_name}",
    )

    bucket = state_store.buckets.get(request.bucket_name)

    if not check.allowed:
        audit_event = audit_logger.log(
            identity=request.identity_id,
            session_id=request.session_id,
            operation="ListObjects",
            service="S3",
            resource=f"arn:sim-aws:s3:::{request.bucket_name}",
            result=AuditResult.DENIED,
            source_ip="10.0.0.25",
            reason=check.reason,
        )
        return {
            "allowed": False,
            "reason": check.reason,
            "objects": [],
            "audit_event_id": audit_event.event_id,
        }

    if not bucket:
        return {
            "allowed": False,
            "reason": "bucket_not_found",
            "objects": [],
        }

    audit_event = audit_logger.log(
        identity=request.identity_id,
        session_id=request.session_id,
        operation="ListObjects",
        service="S3",
        resource=f"arn:sim-aws:s3:::{request.bucket_name}",
        result=AuditResult.SUCCESS,
        source_ip="10.0.0.25",
    )

    return {
        "allowed": True,
        "reason": None,
        "objects": bucket.objects,
        "audit_event_id": audit_event.event_id,
    }


@router.post("/get-object", response_model=GetObjectResponse)
def stateful_get_object(request: GetObjectRequest):
    """
    Simulates S3 GetObject with rigorous access control verification and CloudTrail audit logging.
    1. Evaluates user status, session status, and role permissions.
    2. Emits audit event with result (SUCCESS or DENIED) and reason.
    3. Returns object payload and synthetic preview if permitted.
    """
    check = access_control_engine.check_access(
        identity_id=request.identity_id,
        session_id=request.session_id,
        permission="s3:GetObject",
        resource=f"arn:sim-aws:s3:::{request.bucket_name}/{request.key}",
    )

    bucket = state_store.buckets.get(request.bucket_name)
    target_obj = None
    if bucket:
        for obj in bucket.objects:
            if obj.key == request.key:
                target_obj = obj
                break

    if not check.allowed:
        audit_event = audit_logger.log(
            identity=request.identity_id,
            session_id=request.session_id,
            operation="GetObject",
            service="S3",
            resource=request.bucket_name,
            target=request.key,
            result=AuditResult.DENIED,
            source_ip="10.0.0.25",
            reason=check.reason,
            details=check.details,
        )
        return GetObjectResponse(
            allowed=False,
            reason=check.reason,
            object_data=None,
            audit_event_id=audit_event.event_id,
        )

    if not target_obj:
        audit_event = audit_logger.log(
            identity=request.identity_id,
            session_id=request.session_id,
            operation="GetObject",
            service="S3",
            resource=request.bucket_name,
            target=request.key,
            result=AuditResult.ERROR,
            source_ip="10.0.0.25",
            reason="object_not_found",
        )
        return GetObjectResponse(
            allowed=False,
            reason="object_not_found",
            object_data=None,
            audit_event_id=audit_event.event_id,
        )

    audit_event = audit_logger.log(
        identity=request.identity_id,
        session_id=request.session_id,
        operation="GetObject",
        service="S3",
        resource=request.bucket_name,
        target=request.key,
        result=AuditResult.SUCCESS,
        source_ip="10.0.0.25",
        details={
            "sensitivity": target_obj.sensitivity,
            "size": target_obj.size_formatted,
            "classification": target_obj.classification,
        },
    )

    return GetObjectResponse(
        allowed=True,
        reason=None,
        object_data=target_obj,
        audit_event_id=audit_event.event_id,
    )
