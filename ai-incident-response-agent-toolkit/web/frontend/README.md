# Cloud Detection & Response (CDR) — Analyst Dashboard

This is the Next.js frontend application for the **Cloud Detection & Response System (CDR)**. It provides a real-time security analyst interface to monitor simulated attacks, inspect detected incidents, observe local GenAI investigation narratives, approve/reject containment actions, and download comprehensive incident reports.

## Features

- **Live Server-Sent Events (SSE) Stream:** Real-time event log viewer displaying authentic CloudTrail audit events with severity coloring.
- **Incident State Tracking:** Visual status indicators for simulation, detection, correlation, GenAI investigation, containment approval, and post-containment verification.
- **Interactive Event Correlation Table:** Collapsible table detailing correlated attack steps, MITRE ATT&CK tactics, actors, and resources.
- **GenAI Investigation Panel:** Live streaming view of Ollama (`qwen2.5:1.5b`) autonomous root-cause reasoning, investigation timeline, and impact assessment.
- **Human-in-the-Loop Containment Gate:** One-click approval/rejection interface for staged containment actions, triggering actual state modifications in the simulated cloud.
- **Post-Containment Verification Card:** Confirms that subsequent attacker actions result in `ACCESS DENIED` errors.
- **Report Downloads:** One-click downloads for structured JSON reports and styled HTML incident reports.

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Running CDR FastAPI backend (default: `http://localhost:8000`)

### Installation & Development

From inside `ai-incident-response-agent-toolkit/web/frontend`:

```bash
# Install dependencies
npm install

# Start Next.js development server on port 3001
npm run dev -- -p 3001
```

Open [http://localhost:3001](http://localhost:3001) in your browser.

> **Note:** If port 3000 is occupied by the `simulated-cloud` frontend, run the CDR dashboard on port 3001.

### Production Build

```bash
npm run build
npm run start -- -p 3001
```

## Project Structure

```
web/frontend/
├── src/
│   ├── app/
│   │   ├── layout.tsx         # Root HTML layout and metadata
│   │   ├── page.tsx           # Main CDR dashboard page and orchestration state
│   │   └── globals.css        # Tailwind CSS and custom styling tokens
│   ├── components/
│   │   ├── Header.tsx                 # Top navigation and connection status
│   │   ├── StatusCards.tsx            # High-level pipeline stage metrics
│   │   ├── ActiveIncidentCard.tsx     # Current incident banner and severity
│   │   ├── EventStream.tsx            # Live event log terminal
│   │   ├── CorrelatedEventsTable.tsx  # MITRE-mapped correlated event list
│   │   ├── GenAIAnalysisPanel.tsx     # Ollama AI analysis and findings
│   │   ├── IncidentTimeline.tsx       # Chronological attack progression
│   │   ├── ImpactPanel.tsx            # Affected assets and blast radius
│   │   ├── ResponsePanel.tsx          # Containment approval / verification UI
│   │   ├── ReportSection.tsx          # HTML / JSON report export triggers
│   │   └── IncidentDetailView.tsx     # Tabbed full incident inspector
│   └── types/
│       └── index.ts           # TypeScript interfaces matching backend models
├── package.json               # Next.js, React 19, Lucide icons, Tailwind CSS
└── tsconfig.json              # TypeScript configuration
```

## Backend Communication

The dashboard communicates with the CDR FastAPI backend at `http://localhost:8000`:
- `GET /api/health` — Backend and Ollama health probe.
- `POST /api/simulation/run` — Triggers attack simulation, detection, correlation, and GenAI investigation.
- `GET /api/simulation/stream` — SSE event stream for live log updates.
- `POST /api/simulation/contain` — Submits human containment decision (approve/reject).
- `POST /api/simulation/verify` — Triggers post-containment access-denied verification.
- `GET /api/simulation/reports/{format}` — Fetches generated HTML or JSON incident reports.
