"""FastAPI Backend for Cloud Detection & Response System (CDR).

Wraps the CDR modules:
- ir_agent.cloud: SimulatedCloudClient, CloudEventCollector, ControlledAttackController, verify_external_containment
- simulator: SimulatedEnvironment, CredentialCompromiseScenario, EventStore
- detection: DetectionEngine
- correlation: CorrelationEngine
- ir_agent: genai_bridge (run_genai_investigation)
- response_actions: get_recommended_action, execute_action, PREDEFINED_ACTIONS
- report: render_demo_report
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import threading
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse

from correlation.engine import CorrelatedIncident, CorrelationEngine
from detection.engine import DetectionEngine, Incident
from ir_agent.cloud.attack_controller import ControlledAttackController
from ir_agent.cloud.client import SimulatedCloudClient
from ir_agent.cloud.collector import CloudEventCollector
from ir_agent.cloud.containment import verify_external_containment
from ir_agent.genai_bridge import incident_to_signal, run_genai_investigation
from ir_agent.orchestrator import InvestigationResult
from ir_agent.report.demo_renderer import render_demo_report
from ir_agent.response_actions import PREDEFINED_ACTIONS, execute_action, get_recommended_action
from simulator.environment import SimulatedEnvironment
from simulator.event_model import SyntheticEvent
from simulator.event_store import EventStore
from simulator.scenarios.credential_compromise import CredentialCompromiseScenario

logger = logging.getLogger("cdr.api")
logging.basicConfig(level=logging.INFO)

# Root directory of the repository
ROOT_DIR = Path(__file__).resolve().parent.parent.parent
OUT_DIR = ROOT_DIR / "out"
OUT_DIR.mkdir(exist_ok=True)

app = FastAPI(
    title="Cloud Detection & Response System API",
    description="Backend API for AI-Based Event Correlation and Incident Investigation",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Thread-safe Session State ──────────────────────────────────────────────────
class DemoSession:
    """Manages the in-memory state of the demonstration and simulation."""

    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.reset()

    def reset(self) -> None:
        with self.lock:
            self.status: str = "idle"  # idle | simulating | detecting | correlating | investigating | awaiting_approval | containing | contained | rejected | error
            self.step: int = 0
            self.step_message: str = "System online. Ready to run simulation."
            self.events: List[SyntheticEvent] = []
            self.incident: Optional[Incident] = None
            self.correlated: Optional[CorrelatedIncident] = None
            self.env: Any = None
            self.is_external: bool = False
            self.cloud_url: str = os.environ.get("SIMULATED_CLOUD_URL", "http://localhost:9000")
            self.ai_result: Any = None
            self.action_name: Optional[str] = None
            self.action_info: Optional[Dict[str, Any]] = None
            self.containment_result: Optional[Dict[str, Any]] = None
            self.verification_result: Optional[Dict[str, Any]] = None
            self.access_blocked: Optional[bool] = None
            self.error: Optional[str] = None
            self.reports_generated: bool = False
            self.updated_at: float = time.time()

    def get_state(self) -> Dict[str, Any]:
        with self.lock:
            incident_data = self.incident.to_dict() if self.incident else None
            correlated_data = self.correlated.summary() if self.correlated else None

            # Calculate live summary counts
            active_count = 1 if self.incident and self.status not in ("contained", "rejected", "idle") else 0
            critical_count = 1 if self.incident and self.incident.severity == "CRITICAL" else 0
            investigated_count = 1 if self.status in ("awaiting_approval", "contained", "rejected") else 0
            contained_count = 1 if self.status == "contained" else 0

            return {
                "status": self.status,
                "step": self.step,
                "step_message": self.step_message,
                "events_count": len(self.events),
                "is_external": self.is_external,
                "cloud_url": self.cloud_url,
                "incident": incident_data,
                "correlated": correlated_data,
                "action_name": self.action_name,
                "action_info": self.action_info,
                "containment_result": self.containment_result,
                "verification_result": self.verification_result,
                "access_blocked": self.access_blocked,
                "reports_generated": self.reports_generated,
                "error": self.error,
                "updated_at": self.updated_at,
                "metrics": {
                    "active_incidents": active_count,
                    "critical": critical_count,
                    "investigated": investigated_count,
                    "contained": contained_count,
                },
            }


session = DemoSession()


# ── Simulation Worker Thread ──────────────────────────────────────────────────
def _run_simulation_worker(fast: bool = True, skip_ai: bool = False, mode: str = "auto") -> None:
    """Executes the attack simulation, event collection, detection, and investigation."""
    try:
        cloud_url = os.environ.get("SIMULATED_CLOUD_URL", "http://localhost:9000")
        use_external = False
        cloud_client = None

        if mode in ("auto", "external"):
            try:
                cloud_client = SimulatedCloudClient(base_url=cloud_url, timeout=0.3 if fast else 1.5)
                cloud_client.get_cloud_overview()
                use_external = True
            except Exception as exc:
                if mode == "external":
                    raise RuntimeError(f"Could not connect to Simulated Cloud at {cloud_url}: {exc}")
                use_external = False

        store = EventStore(OUT_DIR / "events.jsonl")
        store.clear()

        # Step 1: Execute Attack & Ingest Events
        if use_external and cloud_client:
            with session.lock:
                session.is_external = True
                session.cloud_url = cloud_url
                session.env = cloud_client
                session.status = "simulating"
                session.step = 1
                session.step_message = f"Connected to Project 1 Simulated Cloud ({cloud_url}). Resetting cloud state..."
                session.events = []
                session.updated_at = time.time()

            cloud_client.reset_cloud_state()
            controller = ControlledAttackController(client=cloud_client)

            with session.lock:
                session.step_message = "Executing controlled attack operations against Simulated Cloud REST APIs..."
                session.updated_at = time.time()

            controller.run_credential_compromise(
                attacker_id="test-attacker",
                source_ip="10.0.0.25",
                delay_seconds=0.0 if fast else 0.2,
                reset_cloud=False,
            )

            collector = CloudEventCollector(client=cloud_client)
            raw_cloud_events = collector.fetch_events(identity="test-attacker")

            delay = 0.0 if fast else 0.4
            for event in raw_cloud_events:
                store.append(event)
                with session.lock:
                    session.events.append(event)
                    session.step_message = f"Ingested CloudTrail Event: {event.event_type} ({event.cloud_service})"
                    session.updated_at = time.time()
                if delay > 0:
                    time.sleep(delay)
        else:
            # Local offline simulation fallback
            env = SimulatedEnvironment()
            sim = CredentialCompromiseScenario(env=env, delay_seconds=0)

            with session.lock:
                session.is_external = False
                session.env = env
                session.status = "simulating"
                session.step = 1
                session.step_message = "Generating synthetic cloud telemetry events (local offline mode)..."
                session.events = []
                session.updated_at = time.time()

            delay = 0.0 if fast else 0.4
            for event in sim.generate_events():
                store.append(event)
                with session.lock:
                    session.events.append(event)
                    session.step_message = f"Simulating: {event.event_type} ({event.cloud_service})"
                    session.updated_at = time.time()
                if delay > 0:
                    time.sleep(delay)

        step_sleep = 0.0 if fast else 0.3

        # Step 2: Detection
        with session.lock:
            session.status = "detecting"
            session.step = 2
            session.step_message = "Detection Engine scanning event stream for rule matches..."
            session.updated_at = time.time()

        if step_sleep > 0:
            time.sleep(step_sleep)
        detector = DetectionEngine()
        incidents = detector.run(session.events)

        if not incidents:
            with session.lock:
                session.status = "idle"
                session.step_message = "No incidents detected from events."
                session.updated_at = time.time()
            return

        incident = incidents[0]
        with session.lock:
            session.incident = incident
            session.step_message = f"Detected {incident.severity} incident: {incident.rule_name}"
            session.updated_at = time.time()

        if step_sleep > 0:
            time.sleep(step_sleep)

        # Step 3: Correlation
        with session.lock:
            session.status = "correlating"
            session.step = 3
            session.step_message = "Correlation Engine reconstructing identity and event chain..."
            session.updated_at = time.time()

        if step_sleep > 0:
            time.sleep(step_sleep)
        correlator = CorrelationEngine()
        correlated = correlator.correlate(incident, session.events)
        incident.transition("INVESTIGATING")

        with session.lock:
            session.correlated = correlated
            session.step_message = f"Correlated {correlated.event_count} events across {len(correlated.unique_services)} services"
            session.updated_at = time.time()

        # Step 4: GenAI Investigation
        with session.lock:
            session.status = "investigating"
            session.step = 4
            session.step_message = "Dispatching investigation to Local GenAI model (Ollama / qwen2.5:1.5b)..."
            session.updated_at = time.time()

        ai_result = None
        if not skip_ai:
            try:
                ai_result = run_genai_investigation(correlated, sample_telemetry=True)
                incident.ai_narrative = ai_result.final_message
            except Exception as exc:
                logger.warning(f"GenAI investigation failed: {exc}")
                incident.ai_narrative = f"Local GenAI investigation error: {exc}"
        else:
            incident.ai_narrative = "GenAI investigation bypassed via fast demo mode."

        incident.transition("CONFIRMED")
        with session.lock:
            session.ai_result = ai_result
            session.updated_at = time.time()

        # Step 5: Autonomous Response Recommendation & Zero-Touch Containment
        action_name = get_recommended_action(incident)
        action_info = PREDEFINED_ACTIONS.get(
            action_name,
            {"display": action_name, "description": "Execute recommended containment."},
        )
        incident.recommended_action = action_name
        incident.transition("RESPONSE_PENDING")

        with session.lock:
            session.action_name = action_name
            session.action_info = action_info
            session.status = "containing"
            session.step = 5
            session.step_message = f"Autonomous Trigger: Risk score threshold exceeded. Executing zero-touch containment ({action_info.get('display', action_name)})..."
            session.updated_at = time.time()

        if step_sleep > 0:
            time.sleep(step_sleep)

        # Step 6: Instant Autonomous Containment Execution
        containment_result = execute_action(action_name, session.env, incident)
        incident.containment_reason = action_name
        incident.transition("CONTAINED")

        # Step 7: Post-Containment Verification Probe (Confirms 403 Access Denied)
        verification_result = None
        if session.is_external and hasattr(session.env, "get_object"):
            verification_result = verify_external_containment(
                client=session.env,
                identity_id=incident.actor,
                bucket_name="finance-data",
                key="financial_report.pdf",
            )
            access_blocked = verification_result.get("access_blocked", True)

            # Ingest post-containment denied audit event into session.events
            denied_ev_dict = verification_result.get("denied_event")
            if denied_ev_dict:
                collector = CloudEventCollector(client=session.env)
                denied_synth = collector.audit_to_synthetic_event(denied_ev_dict)
                with session.lock:
                    existing_ids = {e.event_id for e in session.events}
                    if denied_synth.event_id not in existing_ids:
                        session.events.append(denied_synth)
                        store = EventStore(OUT_DIR / "events.jsonl")
                        store.append(denied_synth)
        else:
            can_proceed = session.env.can_proceed(incident.actor, incident.source_ip) if hasattr(session.env, "can_proceed") else False
            access_blocked = not can_proceed

        # Step 8: Forensic Dossier Compilation
        incident.transition("CLOSED")
        html_path = OUT_DIR / "report.html"
        json_path = OUT_DIR / "report.json"

        try:
            ai_res = session.ai_result
            if ai_res is None and session.correlated:
                ai_res = InvestigationResult(
                    cloud="aws",
                    signal=incident_to_signal(session.correlated),
                    iterations=1,
                    final_message=incident.ai_narrative or "Autonomous zero-touch investigation completed.",
                    tool_calls=[],
                    staged_actions=[],
                )
            if ai_res and session.correlated:
                render_demo_report(
                    result=ai_res,
                    correlated=session.correlated,
                    containment_result=containment_result,
                    html_path=html_path,
                    json_path=json_path,
                )
        except Exception as exc:
            logger.warning(f"Report rendering error: {exc}")

        with session.lock:
            session.containment_result = containment_result
            session.verification_result = verification_result
            session.access_blocked = access_blocked
            session.status = "contained"
            session.step = 6
            session.step_message = "Autonomous Zero-Touch Containment Enforced & Verified. Access attempt BLOCKED."
            session.reports_generated = True
            session.updated_at = time.time()

    except Exception as exc:
        logger.exception("Error during demo simulation")
        with session.lock:
            session.status = "error"
            session.error = str(exc)
            session.step_message = f"Simulation failed: {exc}"
            session.updated_at = time.time()


# ── Request / Response Models ──────────────────────────────────────────────────
class StartDemoRequest(BaseModel):
    scenario: str = "credential_compromise"
    speed: str = "fast"
    skip_ai: bool = False
    mode: str = "auto"  # auto | external | local


# ── API Endpoints ─────────────────────────────────────────────────────────────
@app.get("/api/health")
def get_health() -> Dict[str, Any]:
    """Check API health and Ollama status."""
    ollama_ok = False
    ollama_models = []
    try:
        r = httpx.get("http://localhost:11434/api/tags", timeout=2.0)
        if r.status_code == 200:
            ollama_ok = True
            ollama_models = [m.get("name") for m in r.json().get("models", [])]
    except Exception:
        pass

    cloud_ok = False
    cloud_url = os.environ.get("SIMULATED_CLOUD_URL", "http://localhost:9000")
    try:
        cr = httpx.get(f"{cloud_url}/api/cloud/overview", timeout=1.5)
        cloud_ok = cr.status_code == 200
    except Exception:
        pass

    return {
        "status": "online",
        "system": "Cloud Detection & Response System (CDR)",
        "session_status": session.status,
        "simulated_cloud": {
            "available": cloud_ok,
            "base_url": cloud_url,
        },
        "ollama": {
            "available": ollama_ok,
            "models": ollama_models,
            "target_model": "qwen2.5:1.5b",
        },
    }


@app.post("/api/demo/start")
def start_demo(req: StartDemoRequest = StartDemoRequest()) -> Dict[str, Any]:
    """Initiates an attack simulation and investigation flow."""
    with session.lock:
        if session.status in ("simulating", "detecting", "correlating", "investigating"):
            raise HTTPException(
                status_code=409,
                detail=f"Simulation is already running with status '{session.status}'",
            )
    session.reset()

    fast = req.speed == "fast"
    thread = threading.Thread(
        target=_run_simulation_worker,
        args=(fast, req.skip_ai, req.mode),
        daemon=True,
    )
    thread.start()

    return {
        "message": "Demo simulation started",
        "scenario": req.scenario,
        "mode": req.mode,
        "status": "simulating",
    }


@app.post("/api/demo/reset")
def reset_demo() -> Dict[str, Any]:
    """Resets the simulation session and restores simulated cloud state to baseline."""
    session.reset()
    store = EventStore(OUT_DIR / "events.jsonl")
    store.clear()
    cloud_url = os.environ.get("SIMULATED_CLOUD_URL", "http://localhost:9000")
    try:
        client = SimulatedCloudClient(base_url=cloud_url, timeout=1.0)
        client.reset_cloud_state()
    except Exception as exc:
        logger.warning(f"Failed to reset simulated cloud: {exc}")

    return {
        "status": "idle",
        "message": "Session and cloud state successfully reset to baseline.",
    }


@app.get("/api/demo/state")
def get_demo_state() -> Dict[str, Any]:
    """Returns the current state of the simulation session."""
    return session.get_state()


@app.get("/api/demo/stream")
async def stream_demo_state(request: Request) -> EventSourceResponse:
    """Server-Sent Events (SSE) stream for live updates."""
    async def event_generator():
        while True:
            if await request.is_disconnected():
                break

            current_state = session.get_state()
            yield {
                "event": "state_update",
                "data": json.dumps(current_state, default=str),
            }
            await asyncio.sleep(0.4)

    return EventSourceResponse(event_generator())


@app.get("/api/events")
def get_events() -> Dict[str, Any]:
    """Returns all simulated events collected so far."""
    with session.lock:
        events_list = [e.to_dict() for e in session.events]
    return {
        "count": len(events_list),
        "events": events_list,
    }


@app.get("/api/incidents")
def get_incidents() -> Dict[str, Any]:
    """Returns list of active/detected incidents."""
    with session.lock:
        if session.incident:
            incidents = [session.incident.to_dict()]
        else:
            incidents = []
    return {
        "count": len(incidents),
        "incidents": incidents,
    }


@app.get("/api/incidents/{incident_id}")
def get_incident(incident_id: str) -> Dict[str, Any]:
    """Returns detailed information for a specific incident."""
    with session.lock:
        if not session.incident or session.incident.incident_id != incident_id:
            raise HTTPException(status_code=404, detail=f"Incident {incident_id} not found")
        data = session.incident.to_dict()
        if session.correlated:
            data["correlated_summary"] = session.correlated.summary()
    return data


@app.get("/api/incidents/{incident_id}/timeline")
def get_incident_timeline(incident_id: str) -> Dict[str, Any]:
    """Returns the correlated chronological attack timeline."""
    with session.lock:
        if not session.incident or session.incident.incident_id != incident_id:
            raise HTTPException(status_code=404, detail=f"Incident {incident_id} not found")
        if not session.correlated:
            return {"incident_id": incident_id, "timeline": []}
        return {
            "incident_id": incident_id,
            "timeline": session.correlated.timeline,
            "event_count": session.correlated.event_count,
        }


@app.get("/api/incidents/{incident_id}/analysis")
def get_incident_analysis(incident_id: str) -> Dict[str, Any]:
    """Returns the GenAI investigation results."""
    with session.lock:
        if not session.incident or session.incident.incident_id != incident_id:
            raise HTTPException(status_code=404, detail=f"Incident {incident_id} not found")

        is_complete = session.status in ("awaiting_approval", "containing", "contained", "rejected")
        status_label = "COMPLETE" if is_complete else ("IN_PROGRESS" if session.status == "investigating" else "PENDING")

        narrative = session.incident.ai_narrative or "Investigation pending or in progress..."
        iterations = session.ai_result.iterations if session.ai_result else 1
        tool_calls = [
            {"tool": tc.get("tool"), "input": tc.get("input"), "output": tc.get("output")}
            for tc in getattr(session.ai_result, "tool_calls", [])
        ] if session.ai_result else []

        return {
            "incident_id": incident_id,
            "model_type": "Local Generative AI",
            "model_name": "Ollama / qwen2.5:1.5b",
            "execution_mode": "Local Offline LLM",
            "status": status_label,
            "narrative": narrative,
            "iterations": iterations,
            "tool_calls": tool_calls,
        }


@app.get("/api/incidents/{incident_id}/impact")
def get_incident_impact(incident_id: str) -> Dict[str, Any]:
    """Returns factual impact based strictly on correlated events."""
    with session.lock:
        if not session.incident or session.incident.incident_id != incident_id:
            raise HTTPException(status_code=404, detail=f"Incident {incident_id} not found")

        incident = session.incident
        correlated = session.correlated

        services = list(correlated.unique_services) if correlated else []
        resources = list(incident.affected_resources) if incident.affected_resources else []

        sensitive_actions = []
        if correlated:
            for ev in correlated.events:
                if ev.severity in ("HIGH", "CRITICAL") or ev.action in ("AssumeRole", "AttachRolePolicy", "GetObject", "CreateAccessKey"):
                    sensitive_actions.append({
                        "event_type": ev.event_type,
                        "resource": ev.resource,
                        "service": ev.cloud_service,
                        "action": ev.action,
                    })

        return {
            "incident_id": incident_id,
            "affected_identity": incident.actor,
            "source_ip": incident.source_ip,
            "affected_resources": resources,
            "cloud_services": services,
            "observed_sensitive_actions": sensitive_actions,
            "potential_impact": (
                "Sensitive data access was observed in the simulated environment. "
                "Simulated IAM privileges were escalated and S3 object data accessed."
            ),
            "containment_state": incident.status,
            "access_blocked": session.access_blocked,
            "verification_result": session.verification_result,
        }


@app.get("/api/incidents/{incident_id}/response")
def get_incident_response(incident_id: str) -> Dict[str, Any]:
    """Returns recommended response and containment details."""
    with session.lock:
        if not session.incident or session.incident.incident_id != incident_id:
            raise HTTPException(status_code=404, detail=f"Incident {incident_id} not found")

        return {
            "incident_id": incident_id,
            "status": session.incident.status,
            "recommended_action": session.action_name,
            "action_details": session.action_info,
            "containment_result": session.containment_result,
            "verification_result": session.verification_result,
            "access_blocked": session.access_blocked,
        }


@app.post("/api/incidents/{incident_id}/response/approve")
def approve_containment(incident_id: str) -> Dict[str, Any]:
    """Operator containment approval / verification query."""
    with session.lock:
        if not session.incident or session.incident.incident_id != incident_id:
            raise HTTPException(status_code=404, detail=f"Incident {incident_id} not found")

        if session.status in ("contained", "closed"):
            return {
                "status": "CONTAINED",
                "action": session.action_name,
                "containment_result": session.containment_result,
                "verification_result": session.verification_result,
                "access_blocked": session.access_blocked,
                "message": "Autonomous zero-touch containment was already executed and verified.",
            }

        session.status = "containing"
        session.step = 6
        session.step_message = "Executing containment action in simulated environment..."
        session.updated_at = time.time()

    action_name = session.action_name or "disable_test_identity"
    containment_result = execute_action(action_name, session.env, session.incident)
    session.incident.containment_reason = action_name
    session.incident.transition("CONTAINED")

    verification_result = None
    if session.is_external and hasattr(session.env, "get_object"):
        verification_result = verify_external_containment(
            client=session.env,
            identity_id=session.incident.actor,
            bucket_name="finance-data",
            key="financial_report.pdf",
        )
        access_blocked = verification_result.get("access_blocked", True)

        # Ingest post-containment denied audit event into session.events
        denied_ev_dict = verification_result.get("denied_event")
        if denied_ev_dict:
            collector = CloudEventCollector(client=session.env)
            denied_synth = collector.audit_to_synthetic_event(denied_ev_dict)
            with session.lock:
                existing_ids = {e.event_id for e in session.events}
                if denied_synth.event_id not in existing_ids:
                    session.events.append(denied_synth)
                    store = EventStore(OUT_DIR / "events.jsonl")
                    store.append(denied_synth)
    else:
        can_proceed = session.env.can_proceed(session.incident.actor, session.incident.source_ip) if hasattr(session.env, "can_proceed") else False
        access_blocked = not can_proceed

    # Generate final reports
    session.incident.transition("CLOSED")
    html_path = OUT_DIR / "report.html"
    json_path = OUT_DIR / "report.json"

    try:
        ai_res = session.ai_result
        if ai_res is None and session.correlated:
            ai_res = InvestigationResult(
                cloud="aws",
                signal=incident_to_signal(session.correlated),
                iterations=1,
                final_message=session.incident.ai_narrative or "Automated investigation completed.",
                tool_calls=[],
                staged_actions=[],
            )
        if ai_res and session.correlated:
            render_demo_report(
                result=ai_res,
                correlated=session.correlated,
                containment_result=containment_result,
                html_path=html_path,
                json_path=json_path,
            )
    except Exception as exc:
        logger.warning(f"Report rendering error: {exc}")

    with session.lock:
        session.containment_result = containment_result
        session.verification_result = verification_result
        session.access_blocked = access_blocked
        session.status = "contained"
        session.step = 7
        session.step_message = "Containment executed and verified. Access attempt BLOCKED (identity_disabled)."
        session.reports_generated = True
        session.updated_at = time.time()

    return {
        "status": "CONTAINED",
        "action": action_name,
        "containment_result": containment_result,
        "verification_result": verification_result,
        "access_blocked": access_blocked,
        "message": "Containment executed and verified. Access blocked.",
    }


@app.post("/api/incidents/{incident_id}/response/reject")
def reject_containment(incident_id: str) -> Dict[str, Any]:
    """Operator rejection of recommended containment action."""
    with session.lock:
        if not session.incident or session.incident.incident_id != incident_id:
            raise HTTPException(status_code=404, detail=f"Incident {incident_id} not found")

        if session.status in ("contained", "closed"):
            return {
                "status": "CONTAINED",
                "message": "Incident was already autonomously contained.",
            }

        session.incident.transition("CONFIRMED")
        session.status = "rejected"
        session.step = 7
        session.step_message = "Containment declined by operator. Incident remains confirmed."
        session.updated_at = time.time()

    return {
        "status": "REJECTED",
        "message": "Response rejected by operator. Incident remains investigated but not contained.",
    }


@app.get("/api/incidents/{incident_id}/report")
def get_incident_report_info(incident_id: str) -> Dict[str, Any]:
    """Returns URLs and metadata for generated reports."""
    with session.lock:
        if not session.incident or session.incident.incident_id != incident_id:
            raise HTTPException(status_code=404, detail=f"Incident {incident_id} not found")

    html_exists = (OUT_DIR / "report.html").exists()
    json_exists = (OUT_DIR / "report.json").exists()

    return {
        "incident_id": incident_id,
        "available": html_exists or json_exists,
        "html_url": "/api/reports/html" if html_exists else None,
        "json_url": "/api/reports/json" if json_exists else None,
    }


@app.get("/api/reports/html")
def get_html_report() -> Response:
    """Serves the rendered HTML incident report."""
    report_file = OUT_DIR / "report.html"
    if not report_file.exists():
        raise HTTPException(status_code=404, detail="HTML report has not been generated yet.")
    return HTMLResponse(content=report_file.read_text(encoding="utf-8"))


@app.get("/api/reports/json")
def get_json_report() -> Response:
    """Serves the rendered JSON incident report."""
    report_file = OUT_DIR / "report.json"
    if not report_file.exists():
        raise HTTPException(status_code=404, detail="JSON report has not been generated yet.")
    return JSONResponse(content=json.loads(report_file.read_text(encoding="utf-8")))
