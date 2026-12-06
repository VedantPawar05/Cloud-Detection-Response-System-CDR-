"use client";

import React, { useState } from "react";

interface SettingsViewProps {
  availableModels?: string[];
  currentModel?: string;
}

export function SettingsView({
  availableModels = ["qwen2.5:1.5b", "llama3.1:8b-instruct", "mistral:7b-instruct"],
  currentModel = "qwen2.5:1.5b",
}: SettingsViewProps) {
  const [requireApproval, setRequireApproval] = useState(true);
  const [autoContainLow, setAutoContainLow] = useState(false);
  const [simulationMode, setSimulationMode] = useState(true);
  const [model, setModel] = useState(currentModel);
  const [temp, setTemp] = useState("0.2");
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [recipient, setRecipient] = useState("soc-team@example.com");
  const [retention, setRetention] = useState("90 days");
  const [maskSecrets, setMaskSecrets] = useState(true);
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <main style={{ padding: "32px", display: "flex", flexDirection: "column", gap: "20px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <h1
            style={{
              margin: 0,
              fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
              fontSize: "44px",
              fontWeight: 600,
              lineHeight: 1.05,
              letterSpacing: ".01em",
              color: "#EDEDEF",
            }}
          >
            Settings
          </h1>
          <p style={{ margin: 0, color: "#9B9BA4", fontSize: "15px" }}>
            Control how CDR investigates, simulates and contains threats.
          </p>
        </div>

        <button
          type="button"
          className={`btn ${saved ? "primary" : ""}`}
          onClick={handleSave}
        >
          {saved ? "Saved Changes ✓" : "Save Changes"}
        </button>
      </div>

      {/* Response Panel */}
      <section
        className="panel"
        style={{
          padding: "22px 22px 6px",
          display: "flex",
          flexDirection: "column",
          gap: "6px",
        }}
      >
        <h2
          style={{
            margin: "0 0 8px",
            fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
            fontSize: "22px",
            fontWeight: 600,
            letterSpacing: ".03em",
            color: "#EDEDEF",
          }}
        >
          Response
        </h2>

        <div
          className="row"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px 24px",
            padding: "18px 8px",
          }}
        >
          <label
            htmlFor="set-approval"
            style={{
              flex: "1 1 320px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "2px",
              cursor: "pointer",
            }}
          >
            <span style={{ fontWeight: 600, color: "#EDEDEF" }}>Require analyst approval</span>
            <span style={{ fontSize: "13px", color: "#9B9BA4" }}>
              Containment actions wait for a person to approve them.
            </span>
          </label>
          <input
            type="checkbox"
            role="switch"
            className="sw"
            id="set-approval"
            checked={requireApproval}
            onChange={(e) => setRequireApproval(e.target.checked)}
          />
        </div>

        <div
          className="row"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px 24px",
            padding: "18px 8px",
          }}
        >
          <label
            htmlFor="set-auto"
            style={{
              flex: "1 1 320px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "2px",
              cursor: "pointer",
            }}
          >
            <span style={{ fontWeight: 600, color: "#EDEDEF" }}>Auto-contain low severity incidents</span>
            <span style={{ fontSize: "13px", color: "#9B9BA4" }}>
              Low severity incidents are contained without waiting for approval.
            </span>
          </label>
          <input
            type="checkbox"
            role="switch"
            className="sw"
            id="set-auto"
            checked={autoContainLow}
            onChange={(e) => setAutoContainLow(e.target.checked)}
          />
        </div>

        <div
          className="row"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px 24px",
            padding: "18px 8px",
          }}
        >
          <label
            htmlFor="set-sim"
            style={{
              flex: "1 1 320px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "2px",
              cursor: "pointer",
            }}
          >
            <span style={{ fontWeight: 600, color: "#EDEDEF" }}>Simulation mode</span>
            <span style={{ fontSize: "13px", color: "#9B9BA4" }}>
              Attack simulations only run against simulated cloud resources (:9000).
            </span>
          </label>
          <input
            type="checkbox"
            role="switch"
            className="sw"
            id="set-sim"
            checked={simulationMode}
            onChange={(e) => setSimulationMode(e.target.checked)}
          />
        </div>
      </section>

      {/* AI Engine Panel */}
      <section
        className="panel"
        style={{
          padding: "22px 22px 6px",
          display: "flex",
          flexDirection: "column",
          gap: "6px",
        }}
      >
        <h2
          style={{
            margin: "0 0 8px",
            fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
            fontSize: "22px",
            fontWeight: 600,
            letterSpacing: ".03em",
            color: "#EDEDEF",
          }}
        >
          AI engine
        </h2>

        <div
          className="row"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px 24px",
            padding: "18px 8px",
          }}
        >
          <label
            htmlFor="set-model"
            style={{
              flex: "1 1 320px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "2px",
            }}
          >
            <span style={{ fontWeight: 600, color: "#EDEDEF" }}>Local LLM model</span>
            <span style={{ fontSize: "13px", color: "#9B9BA4" }}>
              The model that investigates incidents on this machine via Ollama.
            </span>
          </label>
          <select
            className="field"
            id="set-model"
            value={model}
            onChange={(e) => setModel(e.target.value)}
          >
            <option value="qwen2.5:1.5b">qwen2.5:1.5b (Fast Local)</option>
            <option value="llama3.1:8b-instruct">llama3.1:8b-instruct</option>
            <option value="mistral:7b-instruct">mistral:7b-instruct</option>
            <option value="qwen2.5:7b-instruct">qwen2.5:7b-instruct</option>
          </select>
        </div>

        <div
          className="row"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px 24px",
            padding: "18px 8px",
          }}
        >
          <label
            htmlFor="set-temp"
            style={{
              flex: "1 1 320px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "2px",
            }}
          >
            <span style={{ fontWeight: 600, color: "#EDEDEF" }}>Temperature</span>
            <span style={{ fontSize: "13px", color: "#9B9BA4" }}>
              Lower values give more consistent forensic reconstruction notes.
            </span>
          </label>
          <input
            type="text"
            className="field"
            id="set-temp"
            value={temp}
            onChange={(e) => setTemp(e.target.value)}
            style={{ fontFamily: "'IBM Plex Mono', monospace" }}
          />
        </div>
      </section>

      {/* Notifications */}
      <section
        className="panel"
        style={{
          padding: "22px 22px 6px",
          display: "flex",
          flexDirection: "column",
          gap: "6px",
        }}
      >
        <h2
          style={{
            margin: "0 0 8px",
            fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
            fontSize: "22px",
            fontWeight: 600,
            letterSpacing: ".03em",
            color: "#EDEDEF",
          }}
        >
          Notifications
        </h2>

        <div
          className="row"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px 24px",
            padding: "18px 8px",
          }}
        >
          <label
            htmlFor="set-email"
            style={{
              flex: "1 1 320px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "2px",
              cursor: "pointer",
            }}
          >
            <span style={{ fontWeight: 600, color: "#EDEDEF" }}>Email alerts for critical incidents</span>
            <span style={{ fontSize: "13px", color: "#9B9BA4" }}>
              Send an alert as soon as a critical incident opens.
            </span>
          </label>
          <input
            type="checkbox"
            role="switch"
            className="sw"
            id="set-email"
            checked={emailAlerts}
            onChange={(e) => setEmailAlerts(e.target.checked)}
          />
        </div>

        <div
          className="row"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px 24px",
            padding: "18px 8px",
          }}
        >
          <label
            htmlFor="set-recipient"
            style={{
              flex: "1 1 320px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "2px",
            }}
          >
            <span style={{ fontWeight: 600, color: "#EDEDEF" }}>Alert recipient</span>
            <span style={{ fontSize: "13px", color: "#9B9BA4" }}>Where critical alerts are sent.</span>
          </label>
          <input
            type="text"
            className="field"
            id="set-recipient"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
          />
        </div>
      </section>

      {/* Data Retention */}
      <section
        className="panel"
        style={{
          padding: "22px 22px 6px",
          display: "flex",
          flexDirection: "column",
          gap: "6px",
        }}
      >
        <h2
          style={{
            margin: "0 0 8px",
            fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
            fontSize: "22px",
            fontWeight: 600,
            letterSpacing: ".03em",
            color: "#EDEDEF",
          }}
        >
          Data
        </h2>

        <div
          className="row"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px 24px",
            padding: "18px 8px",
          }}
        >
          <label
            htmlFor="set-retention"
            style={{
              flex: "1 1 320px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "2px",
            }}
          >
            <span style={{ fontWeight: 600, color: "#EDEDEF" }}>Audit log retention</span>
            <span style={{ fontSize: "13px", color: "#9B9BA4" }}>
              How long audit entries are kept before they are rotated.
            </span>
          </label>
          <select
            className="field"
            id="set-retention"
            value={retention}
            onChange={(e) => setRetention(e.target.value)}
          >
            <option value="30 days">30 days</option>
            <option value="90 days">90 days</option>
            <option value="180 days">180 days</option>
            <option value="1 year">1 year</option>
          </select>
        </div>

        <div
          className="row"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px 24px",
            padding: "18px 8px",
          }}
        >
          <label
            htmlFor="set-mask"
            style={{
              flex: "1 1 320px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "2px",
              cursor: "pointer",
            }}
          >
            <span style={{ fontWeight: 600, color: "#EDEDEF" }}>Mask secrets in reports</span>
            <span style={{ fontSize: "13px", color: "#9B9BA4" }}>
              Access keys and tokens are hidden in exported reports.
            </span>
          </label>
          <input
            type="checkbox"
            role="switch"
            className="sw"
            id="set-mask"
            checked={maskSecrets}
            onChange={(e) => setMaskSecrets(e.target.checked)}
          />
        </div>
      </section>
    </main>
  );
}

