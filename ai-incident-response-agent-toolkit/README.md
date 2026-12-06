# Cloud Detection & Response System (CDR)

[![Python](https://img.shields.io/badge/Python-3.10%2B-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110%2B-009688.svg)](https://fastapi.tiangolo.com/)
[![Next.js](https://img.shields.io/badge/Next.js-16-black.svg)](https://nextjs.org/)
[![Ollama](https://img.shields.io/badge/Local_LLM-Ollama_qwen2.5:1.5b-orange.svg)](https://ollama.com/)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

An intelligent, autonomous **Cloud Detection & Response (CDR)** system engineered to detect, correlate, investigate, and contain security breaches in cloud environments. The system utilizes a multi-stage rule detection engine, temporal event correlation, local Generative AI reasoning (via **Ollama** and `qwen2.5:1.5b`), human-in-the-loop containment approval, actual state-level containment in a stateful simulated AWS cloud, and automated post-containment access verification.

> **Academic Project Scope:** This system is an academic research and engineering prototype operating against a realistic, stateful simulated cloud environment (`simulated-cloud/`). It demonstrates automated detection and response workflows safely without attacking production cloud infrastructure or incurring cloud provider costs.

---

## 1. Problem Statement & Objectives

Modern cloud environments generate vast volumes of distributed audit logs (e.g., AWS CloudTrail), creating severe alert fatigue and making multi-stage attacks difficult to detect in real-time. Traditional SIEM/SOAR platforms often require manual triaging or rely on rigid playbooks that struggle with non-linear attacker behavior.

### Project Objectives
1. **Automate End-to-End Incident Response:** Link threat simulation, detection, multi-event correlation, root-cause investigation, and containment into a unified pipeline.
2. **Local & Privacy-Preserving GenAI:** Perform full root-cause investigation and attack reconstruction using locally hosted language models (`qwen2.5:1.5b` via Ollama) without transmitting sensitive audit telemetry to external cloud AI APIs.
3. **Evidence-Based Temporal Correlation:** Correlate isolated audit events across disparate cloud services (IAM, S3, Sessions) into coherent attack chains mapped to the MITRE ATT&CK framework.
4. **Human-in-the-Loop Containment:** Enforce a strict human authorization gate before executing remediation actions.
5. **State-Level Verification:** Validate containment effectiveness by proving that subsequent unauthorized actions by the compromised identity result in actual `ACCESS DENIED` errors.

---

## 2. System Architecture & End-to-End Workflow

The repository is architected into two separate communicating applications:
1. **`simulated-cloud/` (Port 9000 & 3000):** A stateful mock AWS cloud providing realistic IAM users, access keys, active sessions, S3 buckets/objects, and real-time CloudTrail audit logging.
2. **`ai-incident-response-agent-toolkit/` (Port 8000 & 3001):** The core CDR detection engine, event correlator, GenAI reasoning agent, FastAPI backend, and Next.js analyst dashboard.

```mermaid
flowchart LR
    A["Simulated Cloud API<br/>:9000"] -->|1. CloudTrail Audit Logs| B["Cloud Event Collector"]
    B -->|2. Synthetic Events| C["Detection Engine"]
    C -->|3. Triggered Rules| D["Correlation Engine"]
    D -->|4. Correlated Incident| E["GenAI Bridge / Ollama<br/>qwen2.5:1.5b"]
    E -->|5. Attack Narrative & Staged Actions| F["Human Analyst Approval Gate"]
    F -->|6. Approved Containment| G["Containment Execution<br/>(State Changes)"]
    G -->|7. Disable Keys / Revoke Sessions| A
    G -->|8. Probe Unauthorized Request| H["Access-Denied Verification"]
    H -->|9. Verified Result| I["HTML & JSON Incident Reports"]
```

### Step-by-Step Workflow
1. **Controlled Attack Simulation:** An automated attack controller simulates realistic attacker actions (credential compromise, privilege escalation, S3 discovery, and data exfiltration).
2. **Audit Event Ingestion:** The collector pulls authentic CloudTrail-style audit records from `GET /api/audit/events`.
3. **Rule-Based Detection:** Multi-stage detection rules identify high-risk behaviors (unauthorized policy modifications, abnormal downloads, sensitive bucket access).
4. **Event Correlation:** The correlation engine chains related events by actor, identity, and time window, synthesizing a single `CorrelatedIncident`.
5. **Autonomous GenAI Investigation:** The GenAI bridge prompts a local LLM (`qwen2.5:1.5b`) through Ollama. The model performs tool-driven investigations to reconstruct the attack path, assess blast radius, and recommend specific containment actions.
6. **Human Approval Gate:** Containment actions are presented on the analyst dashboard or CLI. Execution pauses until explicitly authorized.
7. **Simulated Cloud State Containment:** Upon approval, the system makes REST calls to deactivate the compromised IAM access key and revoke active sessions.
8. **Post-Containment Verification:** The system immediately attempts a simulated access request using the compromised credentials to verify that access is blocked (`403 Access Denied`).
9. **Report Generation:** Generates an interactive dark-mode HTML report and structured JSON export with ATT&CK mappings, narrative timeline, and audit trails.

---

## 3. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend & Detection Core** | Python 3.10+, FastAPI, Pydantic v2, Uvicorn, SSE-Starlette, HTTPX, Click, Rich |
| **Local GenAI / LLM** | Ollama, `qwen2.5:1.5b` (Local CPU/GPU inference via REST API) |
| **Analyst Dashboard** | Next.js 16, React 19, TypeScript, Tailwind CSS v4, Lucide React Icons |
| **Reporting & Graph Engine** | Jinja2, Markdown-it-py, MITRE ATT&CK Mapping (`config/mitre-attack-map.yaml`) |
| **Simulated Environment** | Stateful FastAPI AWS Cloud Emulator (IAM, S3, Sessions, Audit Logging) |
| **Testing** | Pytest, Pytest-AnyIO, HTTPX TestClient |

---

## 4. Repository Structure

```
.
├── simulated-cloud/                        # Separate Stateful AWS Cloud Emulator
│   ├── backend/                           # FastAPI Cloud API (Port 9000)
│   │   ├── app/routers/                   # IAM, S3, Auth, Security, Audit endpoints
│   │   └── run.py                         # Startup script
│   └── frontend/                          # Next.js Cloud Console (Port 3000)
│
└── ai-incident-response-agent-toolkit/     # Main Cloud Detection & Response (CDR) System
    ├── config/                            # Tool registries and MITRE ATT&CK maps
    │   ├── mitre-attack-map.yaml          # ATT&CK technique definitions
    │   ├── tools.yaml                     # Tool registry and schemas
    │   └── tenant.example.aws.yaml        # AWS tenant fallback config
    ├── detection/                         # Rule-Based Detection Engine
    │   └── engine.py                      # Multi-stage detection logic
    ├── correlation/                       # Event Correlation Engine
    │   └── engine.py                      # Temporal & actor-based correlation
    ├── ir_agent/                          # Core CDR Pipeline & GenAI Integration
    │   ├── cloud/                         # Simulated cloud client, collector, attack controller, containment
    │   ├── genai_bridge.py                # Bridge between incidents and Ollama LLM
    │   ├── llm/                           # Local Ollama client (qwen2.5:1.5b)
    │   ├── orchestrator.py                # Autonomous investigation loop
    │   ├── graph/                         # Attack graph construction and schema
    │   ├── report/                        # HTML & JSON report renderers
    │   ├── response_actions.py            # Containment action definitions
    │   └── cli.py                         # Command-line interface (`ir-agent`)
    ├── simulator/                         # In-memory fallback simulation engine
    ├── sample-telemetry/                  # Static AWS sample datasets for offline testing
    ├── tests/                             # Unit, integration, and API test suites
    ├── web/
    │   ├── api/                           # CDR FastAPI Backend (Port 8000)
    │   │   └── main.py                    # REST and SSE endpoints
    │   └── frontend/                      # CDR Analyst Dashboard (Port 3001)
    ├── pyproject.toml                     # Python build & dependency metadata
    └── LICENSE                            # Apache 2.0 License
```

---

## 5. Prerequisites & Environment Setup

### Prerequisites
1. **Python 3.10 or higher**
2. **Node.js 18+ and npm**
3. **Ollama** installed on your system ([https://ollama.com](https://ollama.com))

### 1. Setup Ollama & Local Model
Start Ollama and pull the lightweight `qwen2.5:1.5b` model:
```bash
# Start Ollama service in a terminal
ollama serve

# Pull the model (in another terminal)
ollama pull qwen2.5:1.5b
```

---

## 6. Running the Applications

### Step 1: Start the Sibling Simulated Cloud
Navigate to `simulated-cloud/backend`:
```bash
cd simulated-cloud/backend
pip install -r requirements.txt
python run.py
```
*The Simulated Cloud Backend starts at `http://localhost:9000`.*

*(Optional) Start the Simulated Cloud Frontend console:*
```bash
cd simulated-cloud/frontend
npm install
npm run dev
```
*Simulated Cloud UI available at `http://localhost:3000`.*

---

### Step 2: Start the CDR System

#### A. Start CDR FastAPI Backend (Port 8000)
Open a new terminal in `ai-incident-response-agent-toolkit/`:
```bash
cd ai-incident-response-agent-toolkit

# Create and activate virtual environment
python -m venv .venv
.\.venv\Scripts\activate      # Windows
# source .venv/bin/activate   # Linux / macOS

# Install dependencies in editable mode
pip install -e .

# Copy environment config
cp .env.example .env

# Start FastAPI backend
python -m uvicorn web.api.main:app --host 0.0.0.0 --port 8000 --reload
```
*CDR API and Swagger UI available at `http://localhost:8000/docs`.*

#### B. Start CDR Analyst Dashboard (Port 3001)
Open a new terminal in `ai-incident-response-agent-toolkit/web/frontend`:
```bash
cd ai-incident-response-agent-toolkit/web/frontend
npm install
npm run dev -- -p 3001
```
*Open the CDR Analyst Dashboard at `http://localhost:3001`.*

---

## 7. Demonstration & Usage

### Method 1: Web Dashboard Walkthrough (Recommended)
1. Navigate to `http://localhost:3001`.
2. Ensure the top status bar indicates **"Cloud: Online (Port 9000)"** and **"Ollama: Ready"**.
3. Click **"Run Full Demo"**.
4. Observe the live pipeline execution:
   - **Event Stream:** Live CloudTrail audit logs appear in real time.
   - **Detections & Correlation:** Incidents trigger and group correlated events.
   - **GenAI Investigation:** Ollama (`qwen2.5:1.5b`) streams its root-cause investigation narrative, timeline, and impact analysis.
   - **Containment Decision:** Review the recommended containment actions and click **"Approve Containment"**.
   - **Verification:** The dashboard displays confirmation that the identity is blocked (`ACCESS DENIED`).
5. Click **"Download HTML Report"** or **"Download JSON Report"** to export the findings.

### Method 2: Command-Line Interface (CLI)
You can also run the complete demo directly from the terminal:
```bash
cd ai-incident-response-agent-toolkit

# Run full automated demo against live simulated cloud (Port 9000)
ir-agent demo --mode external --cloud-url http://localhost:9000

# Non-interactive / fast mode (auto-approves containment)
ir-agent demo --fast --yes

# Run offline investigation against static sample telemetry
ir-agent investigate --signal alerts/aws-guardduty-cred-exfil.json --sample --enrich none
```
*Reports are saved automatically to `ai-incident-response-agent-toolkit/out/`.*

---

## 8. Containment & Verification Details

Containment safety is a core tenet of this system:
1. **Staged Proposals:** The GenAI model or correlation engine only *stages* containment actions; it cannot execute them without human sign-off.
2. **State Modification:** When containment is approved (`POST /api/simulation/contain`), the CDR client invokes `POST /api/security/block-identity` on the simulated cloud to disable the IAM access key and revoke active sessions.
3. **Access-Denied Verification:** After containment, `POST /api/simulation/verify` attempts a sensitive read request (`GET /api/s3/buckets/finance-data/objects/financial_report.pdf`) using the attacker's credentials. The verification succeeds only when the cloud returns an explicit `403 Forbidden` response and records an `ACCESS_DENIED` audit event.

---

## 9. Running Automated Tests

Run the complete test suite using pytest:
```bash
cd ai-incident-response-agent-toolkit
pytest -v
```

### Test Suite Coverage:
- `test_api.py`: FastAPI endpoint responses, SSE event stream, containment approval flow.
- `test_attack_controller.py`: Scenario step execution and payload validation.
- `test_cloud_client.py`: HTTP communication with simulated cloud endpoints.
- `test_cloud_collector.py`: Event parsing and schema normalization.
- `test_correlation.py`: Correlation windowing and incident grouping.
- `test_detection.py`: Rule trigger thresholds and false-positive handling.
- `test_external_containment.py`: Containment execution and access-denied validation.
- `test_external_integration.py`: End-to-end integration against live simulated cloud (auto-skipped if port 9000 is offline).
- `test_integration.py`: GenAI bridge data transformation and CLI regression checks.
- `test_response_actions.py`: Containment action recommendations and status mappings.
- `test_simulator.py`: In-memory fallback simulator state transitions.

---

## 10. Troubleshooting

| Issue | Root Cause | Resolution |
| :--- | :--- | :--- |
| `Simulated Cloud is unreachable at http://localhost:9000` | Simulated cloud backend not started | Run `python run.py` in `simulated-cloud/backend`. |
| `Ollama connection failed (http://localhost:11434)` | Ollama service is not running | Run `ollama serve` in a terminal window. |
| `Model qwen2.5:1.5b not found` | The model was not pulled | Execute `ollama pull qwen2.5:1.5b`. |
| `Port 3000 in use` | `simulated-cloud` frontend is on 3000 | Start CDR frontend with `npm run dev -- -p 3001`. |
| `Slow GenAI investigation` | Running local model on CPU | `qwen2.5:1.5b` typically takes 5–15 seconds on CPU. Ensure Ollama has sufficient RAM. |

---

## 11. Scope, Limitations & Ethical Disclosure

- **Controlled Environment:** Designed exclusively for educational and research evaluation using simulated cloud APIs.
- **Simulated Attacker:** The attack controller operates against the isolated local mock cloud (`localhost:9000`) and does not target real AWS infrastructure.
- **Local Model Constraints:** The small 1.5-billion parameter model (`qwen2.5:1.5b`) is chosen for portability and offline execution. Complex enterprise multi-cloud reasoning may require larger parameter models.

---

## 12. License

This project is licensed under the [Apache License 2.0](LICENSE).
