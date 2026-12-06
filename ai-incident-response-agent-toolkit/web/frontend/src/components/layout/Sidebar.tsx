"use client";

import React from "react";

export type NavView =
  | "dashboard"
  | "incidents"
  | "attack-timeline"
  | "audit-logs"
  | "cloud-console"
  | "reports"
  | "settings";

interface SidebarProps {
  activeView: NavView;
  onNavigate: (view: NavView) => void;
  activeIncidentCount?: number;
}

export function Sidebar({ activeView, onNavigate, activeIncidentCount = 0 }: SidebarProps) {
  return (
    <aside
      style={{
        flex: "0 0 240px",
        width: "240px",
        boxSizing: "border-box",
        background: "#0E0E10",
        borderRight: "1px solid #232327",
        padding: "24px 16px",
        display: "flex",
        flexDirection: "column",
        gap: "32px",
        minHeight: "100vh",
      }}
    >
      {/* Brand */}
      <div
        onClick={() => onNavigate("dashboard")}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          padding: "0 6px",
          cursor: "pointer",
        }}
      >
        <svg width="32" height="32" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5l8-3z"
            fill="#D81F26"
          />
          <path
            d="M12 7l3.5 2v4l-3.5 3.5L8.5 13V9L12 7z"
            fill="#0A0A0B"
          />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.1 }}>
          <span
            style={{
              fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
              fontSize: "24px",
              fontWeight: 700,
              letterSpacing: "0.12em",
              color: "#EDEDEF",
            }}
          >
            CDR SYSTEM
          </span>
        </div>
      </div>

      {/* Nav */}
      <nav style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
        <button
          type="button"
          className={`nav ${activeView === "dashboard" ? "on" : ""}`}
          onClick={() => onNavigate("dashboard")}
        >
          Dashboard
        </button>

        <button
          type="button"
          className={`nav ${activeView === "incidents" ? "on" : ""}`}
          onClick={() => onNavigate("incidents")}
          style={{ justifyContent: "space-between" }}
        >
          <span>Incidents</span>
          {activeIncidentCount > 0 && (
            <span
              style={{
                fontFamily: "'IBM Plex Mono', monospace",
                fontSize: "11px",
                background: "#D81F26",
                color: "#fff",
                padding: "2px 6px",
                borderRadius: "10px",
                lineHeight: 1,
              }}
            >
              {activeIncidentCount}
            </span>
          )}
        </button>

        <button
          type="button"
          className={`nav ${activeView === "attack-timeline" ? "on" : ""}`}
          onClick={() => onNavigate("attack-timeline")}
        >
          Attack Timeline
        </button>

        <button
          type="button"
          className={`nav ${activeView === "audit-logs" ? "on" : ""}`}
          onClick={() => onNavigate("audit-logs")}
        >
          Audit Logs
        </button>

        <button
          type="button"
          className={`nav ${activeView === "cloud-console" ? "on" : ""}`}
          onClick={() => onNavigate("cloud-console")}
        >
          Cloud Console
        </button>

        <button
          type="button"
          className={`nav ${activeView === "reports" ? "on" : ""}`}
          onClick={() => onNavigate("reports")}
        >
          Reports
        </button>

        <button
          type="button"
          className={`nav ${activeView === "settings" ? "on" : ""}`}
          onClick={() => onNavigate("settings")}
        >
          Settings
        </button>
      </nav>
    </aside>
  );
}

