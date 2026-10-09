"""Tests for CloudEventCollector — Conversion and Detection Engine integration."""

from __future__ import annotations

import httpx
import pytest

from ir_agent.cloud.collector import CloudEventCollector, map_cloud_severity
from ir_agent.cloud.client import SimulatedCloudClient
from detection.engine import DetectionEngine
from correlation.engine import CorrelationEngine


def test_severity_mapping_sensitive_s3():
    assert map_cloud_severity("GetObject", "S3", "arn:sim-aws:s3:::finance-data/financial_report.pdf", details={"sensitivity": "HIGH"}) == "HIGH"
    assert map_cloud_severity("AssumeRole", "STS", "arn:sim-aws:iam:::role/admin-role") == "HIGH"
    assert map_cloud_severity("CreateAccessKey", "IAM", "arn:sim-aws:iam:::user/test-attacker") == "CRITICAL"
    assert map_cloud_severity("ConsoleLogin", "IAM", "AcmeCloud Labs Console") == "MEDIUM"
    assert map_cloud_severity("ListBuckets", "S3", "arn:sim-aws:s3:::*") == "MEDIUM"


def test_audit_event_conversion_preserves_authentic_ids():
    raw_event = {
        "event_id": "evt-7a8b9c0d",
        "timestamp": "2026-09-30T13:10:00.000Z",
        "identity": "test-attacker",
        "session_id": "session-001",
        "operation": "GetObject",
        "service": "S3",
        "resource": "finance-data",
        "target": "financial_report.pdf",
        "result": "SUCCESS",
        "source_ip": "10.0.0.25",
        "reason": None,
        "details": {
            "sensitivity": "HIGH",
            "size": "2.4 MB",
            "classification": "CONFIDENTIAL",
        },
    }

    collector = CloudEventCollector()
    synthetic = collector.audit_to_synthetic_event(raw_event, scenario_id="SIM-TEST-01")

    # Critical assertions: Authentic IDs and fields must NOT be fabricated
    assert synthetic.event_id == "evt-7a8b9c0d"
    assert synthetic.timestamp == "2026-09-30T13:10:00.000Z"
    assert synthetic.actor == "test-attacker"
    assert synthetic.event_type == "GetObject"
    assert synthetic.action == "GetObject"
    assert synthetic.cloud_service == "s3"
    assert "finance-data/financial_report.pdf" in synthetic.resource
    assert synthetic.severity == "HIGH"
    assert synthetic.source_ip == "10.0.0.25"
    assert synthetic.metadata["external_cloud"] is True


def test_collector_fetches_and_triggers_detection():
    raw_events = [
        {
            "event_id": "evt-login-001",
            "timestamp": "2026-09-30T13:00:00.000Z",
            "identity": "test-attacker",
            "operation": "ConsoleLogin",
            "service": "IAM",
            "resource": "AcmeCloud Labs Console",
            "result": "SUCCESS",
            "source_ip": "10.0.0.25",
        },
        {
            "event_id": "evt-assume-002",
            "timestamp": "2026-09-30T13:01:00.000Z",
            "identity": "test-attacker",
            "operation": "AssumeRole",
            "service": "STS",
            "resource": "role/admin-role",
            "result": "SUCCESS",
            "source_ip": "10.0.0.25",
        },
        {
            "event_id": "evt-list-003",
            "timestamp": "2026-09-30T13:02:00.000Z",
            "identity": "test-attacker",
            "operation": "ListBuckets",
            "service": "S3",
            "resource": "arn:sim-aws:s3:::*",
            "result": "SUCCESS",
            "source_ip": "10.0.0.25",
        },
        {
            "event_id": "evt-get-004",
            "timestamp": "2026-09-30T13:03:00.000Z",
            "identity": "test-attacker",
            "operation": "GetObject",
            "service": "S3",
            "resource": "finance-data",
            "target": "financial_report.pdf",
            "result": "SUCCESS",
            "source_ip": "10.0.0.25",
            "details": {"sensitivity": "HIGH"},
        },
        {
            "event_id": "evt-cred-005",
            "timestamp": "2026-09-30T13:04:00.000Z",
            "identity": "test-attacker",
            "operation": "CreateAccessKey",
            "service": "IAM",
            "resource": "user/test-attacker",
            "result": "SUCCESS",
            "source_ip": "10.0.0.25",
        },
    ]

    def custom_handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/api/audit/events"
        return httpx.Response(status_code=200, json=raw_events)

    transport = httpx.MockTransport(custom_handler)
    mock_http_client = httpx.Client(transport=transport, base_url="http://testserver")
    client = SimulatedCloudClient(client=mock_http_client)

    collector = CloudEventCollector(client=client)
    events = collector.fetch_events(identity="test-attacker")

    assert len(events) == 5
    assert [e.event_id for e in events] == ["evt-login-001", "evt-assume-002", "evt-list-003", "evt-get-004", "evt-cred-005"]

    # Ingest into Detection Engine
    detector = DetectionEngine()
    incidents = detector.run(events)

    assert len(incidents) >= 1
    incident = incidents[0]
    assert incident.actor == "test-attacker"
    assert incident.rule_name == "credential_compromise_chain"
    assert incident.severity in ("HIGH", "CRITICAL")
    assert incident.trigger_event_id != ""

    # Ingest into Correlation Engine
    correlator = CorrelationEngine()
    correlated = correlator.correlate(incident, events)
    assert correlated.event_count == 5
    timeline_ids = [e["event_id"] for e in correlated.timeline]
    assert "evt-get-004" in timeline_ids
