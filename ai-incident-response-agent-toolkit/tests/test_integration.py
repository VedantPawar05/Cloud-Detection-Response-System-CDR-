"""Integration tests — GenAI bridge and existing sample investigate.

These tests require Ollama to be running locally.  They are skipped
automatically if the Ollama service is unavailable.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import pytest
from pathlib import Path

# ─── Fixtures ────────────────────────────────────────────────────────────────

@pytest.fixture(scope="session")
def ollama_available() -> bool:
    """Check if Ollama is reachable."""
    try:
        import httpx
        r = httpx.get("http://localhost:11434/api/tags", timeout=3.0)
        return r.status_code == 200
    except Exception:
        return False


@pytest.fixture(scope="session")
def project_root() -> Path:
    return Path(__file__).resolve().parent.parent


# ─── GenAI bridge tests ───────────────────────────────────────────────────────

class TestGenAIBridge:
    def test_incident_to_signal_structure(self):
        """incident_to_signal() produces a dict that detect_cloud() routes to aws."""
        from simulator.environment import SimulatedEnvironment
        from simulator.scenarios.credential_compromise import CredentialCompromiseScenario
        from detection.engine import DetectionEngine
        from correlation.engine import CorrelationEngine
        from ir_agent.genai_bridge import incident_to_signal
        from ir_agent.config import detect_cloud

        env = SimulatedEnvironment()
        sim = CredentialCompromiseScenario(env=env, delay_seconds=0)
        events = sim.all_events()

        detector = DetectionEngine()
        incidents = detector.run(events)
        assert incidents

        correlator = CorrelationEngine()
        correlated = correlator.correlate(incidents[0], events)

        signal = incident_to_signal(correlated)

        # Must route to aws
        cloud = detect_cloud(signal)
        assert cloud == "aws"

        # Must contain incident context
        assert "incident_id" in signal
        assert "description" in signal
        assert "SIMULATED" in signal["description"]

    @pytest.mark.skipif(
        not os.environ.get("RUN_GENAI_TESTS"),
        reason="Set RUN_GENAI_TESTS=1 to run live GenAI tests",
    )
    def test_run_genai_investigation_returns_result(self):
        """Full GenAI investigation returns InvestigationResult with narrative."""
        from simulator.environment import SimulatedEnvironment
        from simulator.scenarios.credential_compromise import CredentialCompromiseScenario
        from detection.engine import DetectionEngine
        from correlation.engine import CorrelationEngine
        from ir_agent.genai_bridge import run_genai_investigation

        env = SimulatedEnvironment()
        sim = CredentialCompromiseScenario(env=env, delay_seconds=0)
        events = sim.all_events()

        detector = DetectionEngine()
        incidents = detector.run(events)
        correlator = CorrelationEngine()
        correlated = correlator.correlate(incidents[0], events)

        result = run_genai_investigation(correlated, sample_telemetry=True)
        assert result is not None
        assert result.iterations >= 1
        assert result.cloud == "aws"


# ─── Existing sample mode regression test ────────────────────────────────────

class TestExistingSampleMode:
    @pytest.mark.skipif(
        not os.environ.get("RUN_GENAI_TESTS"),
        reason="Set RUN_GENAI_TESTS=1 to run live GenAI tests",
    )
    def test_investigate_sample_mode_exits_zero(self, project_root, tmp_path):
        """
        Existing: ir-agent investigate --sample --enrich none must still exit 0.
        This is the Phase 0 regression test.
        """
        signal_path = project_root / "alerts" / "aws-guardduty-cred-exfil.json"
        result = subprocess.run(
            [
                sys.executable, "-m", "ir_agent.cli",
                "investigate",
                "--signal", str(signal_path),
                "--sample",
                "--enrich", "none",
                "--out", str(tmp_path),
            ],
            capture_output=True,
            text=True,
            cwd=str(project_root),
            timeout=180,
        )
        assert result.returncode == 0, (
            f"investigate command failed:\nSTDOUT:\n{result.stdout}\nSTDERR:\n{result.stderr}"
        )
        assert (tmp_path / "report.html").exists()
        assert (tmp_path / "report.json").exists()

    def test_report_json_structure(self, project_root):
        """report.json from last run should have expected top-level keys."""
        report_path = project_root / "out" / "report.json"
        if not report_path.exists():
            pytest.skip("report.json not found — run investigate first")
        data = json.loads(report_path.read_text(encoding="utf-8"))
        expected = {"generated_at", "cloud", "iterations", "signal", "narrative", "graph"}
        assert expected <= set(data.keys()), f"Missing keys: {expected - set(data.keys())}"


# ─── Demo command smoke test ─────────────────────────────────────────────────

class TestDemoCommand:
    @pytest.mark.skipif(
        not os.environ.get("RUN_GENAI_TESTS"),
        reason="Set RUN_GENAI_TESTS=1 to run live GenAI tests",
    )
    def test_demo_exits_zero(self, project_root, tmp_path):
        """ir-agent demo --fast --yes must exit 0 with reports generated."""
        result = subprocess.run(
            [
                sys.executable, "-m", "ir_agent.cli",
                "demo",
                "--fast",
                "--yes",
                "--out", str(tmp_path),
            ],
            capture_output=True,
            text=True,
            cwd=str(project_root),
            timeout=300,
        )
        assert result.returncode == 0, (
            f"demo command failed:\nSTDOUT:\n{result.stdout}\nSTDERR:\n{result.stderr}"
        )
        assert (tmp_path / "report.html").exists(), "report.html not generated"
        assert (tmp_path / "report.json").exists(), "report.json not generated"
        assert (tmp_path / "events.jsonl").exists(), "events.jsonl not generated"
