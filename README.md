# Cloud Detection & Response System (CDR)

[![Python](https://img.shields.io/badge/Python-3.10%2B-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110%2B-009688.svg)](https://fastapi.tiangolo.com/)
[![Next.js](https://img.shields.io/badge/Next.js-16-black.svg)](https://nextjs.org/)
[![Ollama](https://img.shields.io/badge/Local_LLM-Ollama_qwen2.5:1.5b-orange.svg)](https://ollama.com/)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](ai-incident-response-agent-toolkit/README.md)

An end-to-end, autonomous **Cloud Detection & Response (CDR)** platform paired with a **stateful simulated AWS cloud laboratory**. It detects, correlates, investigates (using a local **Ollama** LLM), and contains multi-stage cloud security breaches with human-in-the-loop approval and live state-level verification.

> [!IMPORTANT]
> **Simulated Lab Environment:** All operations run locally against synthetic IAM, S3, and CloudTrail data inside `simulated-cloud/`. It does not connect to real AWS infrastructure or use real credentials.

---

## System Components

This repository brings together two communicating systems into one workspace:

| Component | Path | Ports | Description | Documentation |
| :--- | :--- | :--- | :--- | :--- |
| **Simulated Cloud Lab** | [`simulated-cloud/`](simulated-cloud/) | `:9000` (API)<br/>`:3000` (UI) | Stateful mock AWS cloud with IAM users, roles, access keys, active sessions, S3 buckets, CloudTrail audit logs, and containment endpoints. | [Simulated Cloud README](simulated-cloud/README.md)<br/>[Integration Contract](simulated-cloud/CDR_INTEGRATION_CONTRACT.md) |
| **CDR Platform & Agent Toolkit** | [`ai-incident-response-agent-toolkit/`](ai-incident-response-agent-toolkit/) | `:8000` (API)<br/>`:3001` (UI) | Multi-stage detection rules, temporal event correlation, local GenAI investigation (`qwen2.5:1.5b`), human approval gate, containment execution, and HTML/JSON reporting. | [CDR Toolkit README](ai-incident-response-agent-toolkit/README.md) |
| **Local LLM Inference** | Ollama | `:11434` | Local model runtime powering autonomous root-cause analysis without external API calls. | [Ollama](https://ollama.com/) |

---

## Architecture & Workflow

```mermaid
flowchart LR
    A["Simulated Cloud API<br/>:9000"] -->|"1. CloudTrail Audit Logs"| B["Cloud Event Collector"]
    B -->|"2. Normalized Events"| C["Detection Engine"]
    C -->|"3. Triggered Rules"| D["Correlation Engine"]
    D -->|"4. Correlated Incident"| E["GenAI Bridge / Ollama<br/>qwen2.5:1.5b (:11434)"]
    E -->|"5. Narrative & Staged Actions"| F["Analyst Dashboard (:3001)<br/>Human Approval Gate"]
    F -->|"6. Approved Containment"| G["Containment Execution<br/>(State Changes)"]
    G -->|"7. Disable Keys & Revoke Sessions"| A
    G -->|"8. Probe Unauthorized Request"| H["Access-Denied Verification<br/>(403 Forbidden)"]
    H -->|"9. Verified Result"| I["HTML & JSON Incident Reports"]
```

---

## Repository Structure

```text
.
├── simulated-cloud/                        # Stateful Simulated AWS Cloud Environment
│   ├── backend/                            # FastAPI Cloud API (Port 9000)
│   ├── frontend/                           # Next.js CloudLab Console (Port 3000)
│   ├── CDR_INTEGRATION_CONTRACT.md         # REST API contract between Cloud & CDR
│   └── README.md
│
├── ai-incident-response-agent-toolkit/     # Core CDR Detection, Correlation & Response System
│   ├── config/                             # MITRE ATT&CK map & tool registries
│   ├── detection/                          # Rule-based detection engine
│   ├── correlation/                        # Temporal & actor-based correlation engine
│   ├── ir_agent/                           # GenAI bridge, orchestrator, cloud client, CLI, reports
│   ├── simulator/                          # In-memory fallback simulation engine
│   ├── tests/                              # Unit, integration, and API tests
│   ├── web/
│   │   ├── api/                            # CDR FastAPI Backend (Port 8000)
│   │   └── frontend/                       # Next.js CDR Analyst Dashboard (Port 3001)
│   └── README.md
│
├── package.json                            # Root workspace scripts (start, all, test)
├── start_all.ps1                           # Windows PowerShell launcher for all 5 services
└── README.md
```

---

## Quick Start

### Prerequisites
- **Python 3.10+**
- **Node.js 18+ and npm**
- **Ollama** installed with the `qwen2.5:1.5b` model pulled:
  ```bash
  ollama pull qwen2.5:1.5b
  ```

### One-Command Startup (Windows)

From the repository root, launch all 5 services (Ollama, Simulated Cloud API & UI, CDR Backend & Dashboard) using [`start_all.ps1`](start_all.ps1) or npm:

```powershell
npm start
# or
powershell -ExecutionPolicy Bypass -File .\start_all.ps1
```

Once initialized, open:
- **CDR Analyst Dashboard:** `http://localhost:3001`
- **Simulated Cloud Console:** `http://localhost:3000`
- **CDR Backend Swagger Docs:** `http://localhost:8000/docs`
- **Simulated Cloud Swagger Docs:** `http://localhost:9000/docs`

### Manual Startup (Cross-Platform)

1. **Ollama (`:11434`):**
   ```bash
   ollama serve
   ```
2. **Simulated Cloud Backend (`:9000`):**
   ```bash
   cd simulated-cloud/backend
   pip install -r requirements.txt
   python run.py
   ```
3. **Simulated Cloud Console (`:3000`):**
   ```bash
   cd simulated-cloud/frontend
   npm install
   npm run dev -- -p 3000
   ```
4. **CDR FastAPI Backend (`:8000`):**
   ```bash
   cd ai-incident-response-agent-toolkit
   pip install -e .
   python -m uvicorn web.api.main:app --port 8000 --reload
   ```
5. **CDR Analyst Dashboard (`:3001`):**
   ```bash
   cd ai-incident-response-agent-toolkit/web/frontend
   npm install
   npm run dev -- -p 3001
   ```

---

## Demo Walkthrough

1. Open the **CDR Analyst Dashboard** at `http://localhost:3001` and verify **Cloud: Online (Port 9000)** and **Ollama: Ready**.
2. Click **Run Full Demo** to trigger the simulated credential-compromise & S3 exfiltration attack against `simulated-cloud`.
3. Watch live CloudTrail events stream in, correlate into an incident, and trigger the local `qwen2.5:1.5b` GenAI root-cause investigation.
4. Review the staged remediation actions and click **Approve Containment** to disable the compromised IAM key and revoke active sessions on port `9000`.
5. Confirm **Post-Containment Verification** returns `403 ACCESS DENIED`, inspect the state change in the **Simulated Cloud Console** (`http://localhost:3000`), and download the HTML or JSON report.

---

## Running Tests

From the root directory (runs the CDR test suite):
```bash
npm test
```

Or run each project's test suite individually:
```bash
# CDR System tests
cd ai-incident-response-agent-toolkit
pytest -v

# Simulated Cloud backend tests
cd simulated-cloud/backend
pytest -v
```
