"""Live integration tests connecting CDR to running Simulated Cloud (port 9000).

These tests run against a live Project 1 instance if available.
Automatically skipped if Project 1 is offline.
"""

from __future__ import annotations

import os
import pytest
import httpx

from ir_agent.cloud.client import SimulatedCloudClient
from ir_agent.cloud.collector import CloudEventCollector
from ir_agent.cloud.attack_controller import ControlledAttackController
from ir_agent.cloud.containment import execute_external_containment, verify_external_containment
from detection.engine import DetectionEngine
from correlation.engine import CorrelationEngine

SIMULATED_CLOUD_URL = os.environ.get("SIMULATED_CLOUD_URL", "http://localhost:9000")


@pytest.fixture(scope="module")
def live_cloud():
    """Check if Simulated Cloud is reachable at localhost:9000."""
    try:
        r = httpx.get(f"{SIMULATED_CLOUD_URL}/api/cloud/overview", timeout=2.0)
        if r.status_code == 200:
            client = SimulatedCloudClient(base_url=SIMULATED_CLOUD_URL)
            return client
    except Exception:
        pass
    pytest.skip(f"Simulated Cloud not reachable at {SIMULATED_CLOUD_URL}")


def test_live_cloud_e2e_flow(live_cloud):
    """
    End-to-end integration test against live Simulated Cloud:
    1. Reset cloud state
    2. Execute attack controller
    3. Ingest CloudTrail audit events
    4. Run detection engine
    5. Run correlation engine
    6. Execute containment
    7. Verify containment (access denied + denied event logged)
    """
    client = live_cloud

    # 1. Reset state
    client.reset_cloud_state()

    # 2. Execute attack
    controller = ControlledAttackController(client=client)
    ops = controller.run_credential_compromise(
        attacker_id="test-attacker",
        source_ip="10.0.0.25",
        delay_seconds=0.0,
        reset_cloud=False,
    )
    assert len(ops) >= 6

    # 3. Collect events
    collector = CloudEventCollector(client=client)
    events = collector.fetch_events(identity="test-attacker")
    assert len(events) >= 5

    # Confirm event IDs are genuine from Project 1
    for ev in events:
        assert ev.event_id.startswith("evt-")
        assert ev.actor == "test-attacker"

    # 4. Detection
    detector = DetectionEngine()
    incidents = detector.run(events)
    assert len(incidents) >= 1
    incident = incidents[0]
    assert incident.rule_name == "credential_compromise_chain"
    assert incident.actor == "test-attacker"

    # 5. Correlation
    correlator = CorrelationEngine()
    correlated = correlator.correlate(incident, events)
    assert correlated.event_count >= 5

    # 6. Containment
    containment_res = execute_external_containment(client=client, identity_id="test-attacker")
    assert containment_res["success"] is True
    assert containment_res["status"] == "BLOCKED_AND_DISABLED"

    # 7. Verification
    verification = verify_external_containment(
        client=client,
        identity_id="test-attacker",
        bucket_name="finance-data",
        key="financial_report.pdf",
    )
    assert verification["verified"] is True
    assert verification["allowed"] is False
    assert verification["reason"] == "identity_disabled"
    assert verification["denied_event_found"] is True
    assert verification["status_label"] == "CONTAINMENT VERIFIED"
