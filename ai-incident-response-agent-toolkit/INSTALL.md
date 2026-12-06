# Installation & Quickstart Guide

> Quick guide to get the **Cloud Detection & Response System (CDR)** up and running locally.

---

## 1. System Requirements & Prerequisites

| Requirement | Purpose | Verification |
| :--- | :--- | :--- |
| **Python 3.10+** | CDR Backend, Detection/Correlation Engine, and CLI | `python --version` |
| **Node.js 18+ & npm** | Next.js Analyst Dashboard | `node --version` / `npm --version` |
| **Ollama** | Local LLM inference server | `ollama --version` |
| **`qwen2.5:1.5b` model** | Small local language model for GenAI investigation | `ollama list` |

---

## 2. Setup Ollama (Local GenAI)

1. Start the Ollama background service:
   ```bash
   ollama serve
   ```
2. Pull the required small local model:
   ```bash
   ollama pull qwen2.5:1.5b
   ```
3. Verify the model is available:
   ```bash
   ollama run qwen2.5:1.5b "Hello"
   ```

---

## 3. Setup the Sibling Simulated Cloud

The simulated cloud application lives in the sibling directory `simulated-cloud/`.

### A. Start Simulated Cloud Backend (Port 9000)
Open a terminal in `simulated-cloud/backend`:
```bash
# Optional virtual environment
python -m venv .venv
.\.venv\Scripts\activate  # On Windows

# Install dependencies and start server
pip install -r requirements.txt
python run.py
```
*Backend runs at `http://localhost:9000`.*

### B. (Optional) Start Simulated Cloud Frontend (Port 3000)
Open a terminal in `simulated-cloud/frontend`:
```bash
npm install
npm run dev
```
*Console runs at `http://localhost:3000`.*

---

## 4. Setup the CDR Application

Open a terminal in `ai-incident-response-agent-toolkit/`:

### A. Setup Python Environment & Backend (Port 8000)
```bash
# Create and activate virtual environment
python -m venv .venv
.\.venv\Scripts\activate  # On Windows

# Install CDR package in editable mode
pip install -e .

# Copy environment file
cp .env.example .env

# Start FastAPI backend server
python -m uvicorn web.api.main:app --host 0.0.0.0 --port 8000 --reload
```
*Backend API and Swagger docs available at `http://localhost:8000/docs`.*

### B. Start CDR Analyst Dashboard (Port 3001)
Open a terminal in `ai-incident-response-agent-toolkit/web/frontend`:
```bash
npm install
npm run dev -- -p 3001
```
*Analyst Dashboard runs at `http://localhost:3001`.*

---

## 5. Running the Demo & CLI Commands

### Option 1: Via the Web Dashboard (Recommended)
1. Open [http://localhost:3001](http://localhost:3001) in your browser.
2. Click **"Run Full Demo"**.
3. Watch the real-time simulation execute, detections trigger, and the GenAI investigation stream.
4. When prompted, click **"Approve Containment"** to execute simulated cloud state changes.
5. Review the post-containment verification confirming `ACCESS DENIED` and download incident reports.

### Option 2: Via the Python CLI
```bash
# Run the automated end-to-end demo against simulated cloud
ir-agent demo --mode external --cloud-url http://localhost:9000

# Non-interactive / fast mode (for CI or automated evaluation)
ir-agent demo --fast --yes

# Offline sample investigation
ir-agent investigate --signal alerts/aws-guardduty-cred-exfil.json --sample --enrich none
```

---

## 6. Running Tests

From `ai-incident-response-agent-toolkit/`:
```bash
# Run unit and integration tests
pytest -v
```

---

## Troubleshooting

| Symptom | Cause | Solution |
| :--- | :--- | :--- |
| `Simulated Cloud is unreachable at http://localhost:9000` | Simulated cloud backend is not running | Start `simulated-cloud/backend/run.py`. |
| `Ollama connection failed (http://localhost:11434)` | Ollama service is offline | Run `ollama serve` in a terminal. |
| `Model qwen2.5:1.5b not found` | Model has not been downloaded | Run `ollama pull qwen2.5:1.5b`. |
| `Port 3000 already in use` | `simulated-cloud` frontend is running on 3000 | Run CDR dashboard with `npm run dev -- -p 3001`. |
| `ir-agent: command not found` | Virtualenv not active or package not installed | Activate `.venv` and run `pip install -e .`. |

