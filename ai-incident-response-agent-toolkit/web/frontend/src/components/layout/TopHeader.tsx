"use client";

import React from "react";
import { Loader2 } from "lucide-react";

interface TopHeaderProps {
  title: string;
  backendOnline: boolean;
  llmReady: boolean;
  llmModel?: string;
  cloudOnline: boolean;
  isSimulating: boolean;
  simulationStatus: string;
  stepMessage: string;
  fastSpeed: boolean;
  onToggleSpeed: () => void;
  onRunSimulation: () => void;
}

export function TopHeader({
  title,
  backendOnline,
  llmReady,
  llmModel,
  cloudOnline,
  isSimulating,
  simulationStatus,
  stepMessage,
  fastSpeed,
  onToggleSpeed,
  onRunSimulation,
}: TopHeaderProps) {
  const isPipelineActive =
    simulationStatus !== "idle" &&
    simulationStatus !== "contained" &&
    simulationStatus !== "rejected";

  return (
    <header
      style={{
        display: "flex",
        flexDirection: "column",
        borderBottom: "1px solid #232327",
        background: "#0A0A0B",
        position: "sticky",
        top: 0,
        zIndex: 20,
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px 28px",
          padding: "12px 32px",
          minHeight: "64px",
          boxSizing: "border-box",
        }}
      >
        {/* Title */}
        <div
          style={{
            fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
            fontSize: "20px",
            fontWeight: 600,
            letterSpacing: ".1em",
            textTransform: "uppercase",
            color: "#EDEDEF",
          }}
        >
          {title}
        </div>

        {/* Right Status & Controls */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "12px 20px",
          }}
        >
          {/* Status Dots */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "13px",
              color: "#9B9BA4",
            }}
          >
            <span className={`dot ${backendOnline ? "good" : "critical"}`} />
            Backend{" "}
            <span style={{ color: "#EDEDEF", fontWeight: 500 }}>
              {backendOnline ? "Online" : "Offline"}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "13px",
              color: "#9B9BA4",
            }}
            title={llmModel ? `Ollama Model: ${llmModel}` : undefined}
          >
            <span className={`dot ${llmReady ? "good" : "low"}`} />
            Local LLM{" "}
            <span style={{ color: "#EDEDEF", fontWeight: 500 }}>
              {llmReady ? (llmModel ? `Ready (${llmModel})` : "Ready") : "Offline"}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "13px",
              color: "#9B9BA4",
            }}
          >
            <span className={`dot ${cloudOnline ? "good" : "low"}`} />
            Cloud{" "}
            <span style={{ color: "#EDEDEF", fontWeight: 500 }}>
              {cloudOnline ? "Connected" : "Offline"}
            </span>
          </div>

          {/* Speed Toggle */}
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              border: "1px solid #2E2E33",
              borderRadius: "6px",
              padding: "2px",
              background: "#131315",
            }}
          >
            <button
              type="button"
              onClick={onToggleSpeed}
              style={{
                background: fastSpeed ? "#D81F26" : "transparent",
                color: fastSpeed ? "#fff" : "#9B9BA4",
                border: "none",
                borderRadius: "4px",
                padding: "4px 8px",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
            >
              0.2s Fast
            </button>
            <button
              type="button"
              onClick={onToggleSpeed}
              style={{
                background: !fastSpeed ? "#D81F26" : "transparent",
                color: !fastSpeed ? "#fff" : "#9B9BA4",
                border: "none",
                borderRadius: "4px",
                padding: "4px 8px",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
            >
              0.8s Normal
            </button>
          </div>

          {/* Run Simulation Header Button */}
          <button
            type="button"
            className="btn primary sm"
            onClick={onRunSimulation}
            disabled={isSimulating}
            style={{ gap: "6px" }}
          >
            {isSimulating ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>Simulating...</span>
              </>
            ) : (
              <span>Run Simulation</span>
            )}
          </button>

          {/* Profile Button */}
          <button
            type="button"
            aria-label="Profile"
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "50%",
              border: "1px solid #2E2E33",
              background: "#131315",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#9B9BA4"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
            </svg>
          </button>
        </div>
      </div>

      {/* Live Simulation Banner */}
      {isPipelineActive && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "8px 32px",
            background: "rgba(216, 31, 38, 0.08)",
            borderTop: "1px solid rgba(216, 31, 38, 0.25)",
            fontSize: "13px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span
              className="pill critical"
              style={{ height: "20px", fontSize: "11px", textTransform: "uppercase" }}
            >
              {simulationStatus}
            </span>
            <span style={{ color: "#EDEDEF" }}>{stepMessage}</span>
          </div>

          <span
            style={{
              fontFamily: "'IBM Plex Mono', monospace",
              fontSize: "12px",
              color: "#9B9BA4",
            }}
          >
            Pipeline: Simulated Cloud (:9000) → CDR (:8000)
          </span>
        </div>
      )}
    </header>
  );
}

