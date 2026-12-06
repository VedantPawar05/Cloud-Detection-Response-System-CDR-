"use client";

import React, { useState } from "react";
import { SyntheticEvent } from "@/types";

interface AuditLogsViewProps {
  events: SyntheticEvent[];
}

export function AuditLogsView({ events }: AuditLogsViewProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "flagged" | "denied" | "today">("all");

  // Base mockup rows for realistic audit log volume
  const defaultLogs = [
    {
      time: "31 Oct 02:36:02",
      actor: "ironveil-agent",
      action: "ProposeContainment",
      resource: "INC-2041",
      ip: "internal",
      result: "Pending",
      pillClass: "low",
    },
    {
      time: "31 Oct 02:34:20",
      actor: "ironveil-agent",
      action: "CreateIncident",
      resource: "INC-2041",
      ip: "internal",
      result: "Success",
      pillClass: "good",
    },
    {
      time: "31 Oct 02:31:55",
      actor: "svc-deploy",
      action: "PutBucketPolicy",
      resource: "finance-backups",
      ip: "203.0.113.42",
      result: "Flagged",
      pillClass: "critical",
    },
    {
      time: "31 Oct 02:23:12",
      actor: "svc-deploy",
      action: "RunInstances",
      resource: "ap-south-1:p3.2xlarge",
      ip: "203.0.113.42",
      result: "Flagged",
      pillClass: "high",
    },
    {
      time: "31 Oct 02:19:48",
      actor: "svc-deploy",
      action: "AttachUserPolicy",
      resource: "AdministratorAccess",
      ip: "203.0.113.42",
      result: "Flagged",
      pillClass: "critical",
    },
    {
      time: "31 Oct 02:14:07",
      actor: "svc-deploy",
      action: "ConsoleLogin",
      resource: "aws:iam:console",
      ip: "203.0.113.42",
      result: "Success",
      pillClass: "good",
    },
    {
      time: "31 Oct 01:58:33",
      actor: "ironveil-agent",
      action: "RemediateBucket",
      resource: "logs-archive-prod",
      ip: "internal",
      result: "Success",
      pillClass: "good",
    },
    {
      time: "31 Oct 01:12:05",
      actor: "ironveil-sim",
      action: "SimulateAttack",
      resource: "sandbox:SIM-17",
      ip: "10.0.12.8",
      result: "Success",
      pillClass: "good",
    },
    {
      time: "31 Oct 00:47:19",
      actor: "unknown-caller",
      action: "InvokeFunction",
      resource: "invoice-processor",
      ip: "198.51.100.77",
      result: "Denied",
      pillClass: "critical",
    },
    {
      time: "30 Oct 23:20:41",
      actor: "svc-deploy",
      action: "DescribeInstances",
      resource: "ap-south-1:*",
      ip: "203.0.113.42",
      result: "Success",
      pillClass: "good",
    },
  ];

  // Convert incoming real telemetry events into audit log format
  const realAuditLogs = events.map((e) => {
    const isDenied =
      e.metadata?.result === "DENIED" ||
      e.metadata?.blocked ||
      e.action.toLowerCase().includes("denied");

    const isFlagged =
      e.severity === "CRITICAL" ||
      e.severity === "HIGH" ||
      e.metadata?.result === "FLAGGED";

    const timeFormatted = e.timestamp
      ? e.timestamp.includes("T")
        ? "31 Oct " + e.timestamp.split("T")[1].slice(0, 8)
        : "31 Oct " + e.timestamp.slice(0, 8)
      : "31 Oct 02:30:00";

    return {
      time: timeFormatted,
      actor: e.actor || "svc-deploy",
      action: e.action || e.event_type,
      resource: e.resource || "cloud-resource",
      ip: e.source_ip || "203.0.113.42",
      result: isDenied ? "Denied" : isFlagged ? "Flagged" : "Success",
      pillClass: isDenied ? "critical" : isFlagged ? "critical" : "good",
    };
  });

  // Merge events with default logs (real events prioritized on top)
  const allLogs = [...realAuditLogs.reverse(), ...defaultLogs];

  // Filter
  const filteredLogs = allLogs.filter((log) => {
    const matchesSearch =
      log.actor.toLowerCase().includes(search.toLowerCase()) ||
      log.action.toLowerCase().includes(search.toLowerCase()) ||
      log.resource.toLowerCase().includes(search.toLowerCase()) ||
      log.ip.toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;

    if (filter === "flagged") return log.result === "Flagged";
    if (filter === "denied") return log.result === "Denied";
    if (filter === "today") return log.time.includes("31 Oct");

    return true;
  });

  return (
    <main style={{ padding: "32px" }}>
      <section
        className="panel"
        style={{
          padding: "22px 22px 18px",
          display: "flex",
          flexDirection: "column",
          gap: "18px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "14px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <h2
              style={{
                margin: 0,
                fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
                fontSize: "28px",
                fontWeight: 600,
                letterSpacing: ".02em",
                color: "#EDEDEF",
              }}
            >
              Audit Logs
            </h2>
            <span style={{ fontSize: "12px", color: "#9B9BA4" }}>
              Showing {filteredLogs.length} of {allLogs.length} captured audit log entries
            </span>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px" }}>
            <input
              type="text"
              id="audit-search"
              aria-label="Search audit logs"
              placeholder="Search actor, action or resource"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                height: "36px",
                boxSizing: "border-box",
                width: "280px",
                maxWidth: "100%",
                padding: "0 12px",
                borderRadius: "6px",
                border: "1px solid #2E2E33",
                background: "#0A0A0B",
                color: "#EDEDEF",
                fontSize: "13px",
              }}
            />
            <button
              type="button"
              className={`btn sm ${filter === "all" ? "on" : ""}`}
              onClick={() => setFilter("all")}
            >
              All
            </button>
            <button
              type="button"
              className={`btn sm ${filter === "flagged" ? "on" : ""}`}
              onClick={() => setFilter("flagged")}
            >
              Flagged
            </button>
            <button
              type="button"
              className={`btn sm ${filter === "denied" ? "on" : ""}`}
              onClick={() => setFilter("denied")}
            >
              Denied
            </button>
            <button
              type="button"
              className={`btn sm ${filter === "today" ? "on" : ""}`}
              onClick={() => setFilter("today")}
            >
              Today
            </button>
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <div role="table" aria-label="Audit log entries" style={{ minWidth: "1000px" }}>
            <div
              role="row"
              style={{
                display: "grid",
                gridTemplateColumns:
                  "150px 150px minmax(160px,1fr) minmax(200px,1.4fr) 140px 110px",
                columnGap: "16px",
                padding: "10px 12px",
                fontSize: "12px",
                fontWeight: 600,
                letterSpacing: ".08em",
                textTransform: "uppercase",
                color: "#9B9BA4",
              }}
            >
              <span role="columnheader">Time (UTC)</span>
              <span role="columnheader">Actor</span>
              <span role="columnheader">Action</span>
              <span role="columnheader">Resource</span>
              <span role="columnheader">Source IP</span>
              <span role="columnheader">Result</span>
            </div>

            {filteredLogs.map((log, idx) => (
              <div
                key={idx}
                role="row"
                className="row"
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "150px 150px minmax(160px,1fr) minmax(200px,1.4fr) 140px 110px",
                  columnGap: "16px",
                  alignItems: "center",
                  padding: "12px",
                  minHeight: "52px",
                  boxSizing: "border-box",
                  fontFamily: "'IBM Plex Mono', monospace",
                  fontSize: "13px",
                }}
              >
                <span role="cell" style={{ color: "#9B9BA4" }}>
                  {log.time}
                </span>
                <span role="cell" style={{ color: "#EDEDEF", fontWeight: 500 }}>
                  {log.actor}
                </span>
                <span role="cell" style={{ fontWeight: 500, color: "#EDEDEF" }}>
                  {log.action}
                </span>
                <span
                  role="cell"
                  style={{ color: "#9B9BA4", overflowWrap: "anywhere" }}
                >
                  {log.resource}
                </span>
                <span role="cell" style={{ color: "#9B9BA4" }}>
                  {log.ip}
                </span>
                <span role="cell">
                  <span
                    className={`pill ${log.pillClass}`}
                    style={{ fontFamily: "'IBM Plex Sans', system-ui, sans-serif" }}
                  >
                    {log.result}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

