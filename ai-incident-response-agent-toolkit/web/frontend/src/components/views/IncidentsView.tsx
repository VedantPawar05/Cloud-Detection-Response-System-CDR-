"use client";

import React, { useState } from "react";
import { DemoState, SyntheticEvent, GenAIAnalysis, ImpactAnalysis } from "@/types";
import { Loader2, CheckCircle2, ShieldAlert, Cpu } from "lucide-react";

interface IncidentsViewProps {
  demoState: DemoState;
  events: SyntheticEvent[];
  analysis: GenAIAnalysis | null;
  impact: ImpactAnalysis | null;
  isProcessing: boolean;
  onApprove: () => void;
  onReject: () => void;
  onNavigateToTimeline?: () => void;
}

export function IncidentsView({
  demoState,
  events,
  analysis,
  impact,
  isProcessing,
  onApprove,
  onReject,
  onNavigateToTimeline,
}: IncidentsViewProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "critical" | "high" | "open">("all");
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>("INC-2041");

  const liveIncident = demoState.incident;
  const isContained = demoState.status === "contained" || Boolean(demoState.access_blocked);
  const isRejected = demoState.status === "rejected";
  const isAwaiting = demoState.status === "awaiting_approval";

  // Base list of incidents
  const incidentList = [
    {
      id: liveIncident?.incident_id || "INC-2041",
      title: liveIncident?.rule_description || "Admin policy attached to svc-deploy",
      severity: liveIncident?.severity?.toLowerCase() || "critical",
      source: "IAM",
      detected: liveIncident?.detected_at
        ? new Date(liveIncident.detected_at).toLocaleTimeString() + " today"
        : "02:34 today",
      status: isContained
        ? "Contained"
        : isRejected
        ? "Rejected"
        : isAwaiting
        ? "Awaiting approval"
        : "Open",
      statusPill: isContained ? "good" : isRejected ? "low" : isAwaiting ? "medium" : "critical",
    },
    {
      id: "INC-2040",
      title: "Console login from a new country",
      severity: "high",
      source: "CloudTrail",
      detected: "02:14 today",
      status: "Investigating",
      statusPill: "high",
    },
    {
      id: "INC-2039",
      title: "Public bucket policy on finance-backups",
      severity: "critical",
      source: "S3",
      detected: "01:52 today",
      status: "Open",
      statusPill: "critical",
    },
    {
      id: "INC-2038",
      title: "Burst of suspicious Lambda invocations",
      severity: "high",
      source: "Lambda",
      detected: "00:47 today",
      status: "Investigating",
      statusPill: "high",
    },
    {
      id: "INC-2037",
      title: "GPU instances launched in ap-south-1",
      severity: "medium",
      source: "EC2",
      detected: "23:20 yesterday",
      status: "Contained",
      statusPill: "good",
    },
    {
      id: "INC-2036",
      title: "Repeated failed SSH logins on bastion host",
      severity: "low",
      source: "VPC Flow Logs",
      detected: "21:05 yesterday",
      status: "Resolved",
      statusPill: "low",
    },
  ];

  // Filtering
  const filteredIncidents = incidentList.filter((inc) => {
    const matchesSearch =
      inc.id.toLowerCase().includes(search.toLowerCase()) ||
      inc.title.toLowerCase().includes(search.toLowerCase()) ||
      inc.source.toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;

    if (filter === "critical") return inc.severity === "critical";
    if (filter === "high") return inc.severity === "high";
    if (filter === "open")
      return inc.status.toLowerCase().includes("open") || inc.status.toLowerCase().includes("awaiting");

    return true;
  });

  // Selected incident details
  const activeDetailId = liveIncident?.incident_id || selectedIncidentId;
  const isLiveSelected =
    activeDetailId === liveIncident?.incident_id || activeDetailId === "INC-2041";

  // Build evidence from real events if available
  const evidenceList =
    events.length > 0 && isLiveSelected
      ? events.slice(0, 5).map((e) => {
          const time = e.timestamp
            ? e.timestamp.includes("T")
              ? e.timestamp.split("T")[1].slice(0, 8) + " UTC"
              : e.timestamp.slice(0, 8) + " UTC"
            : "02:14:07 UTC";
          return {
            time,
            desc: `${e.action} on ${e.resource} by ${e.actor}`,
            color: e.severity === "CRITICAL" ? "#FF3B3F" : "#EDEDEF",
          };
        })
      : [
          { time: "02:14:07 UTC", desc: "ConsoleLogin from 203.0.113.42, new location", color: "#FF3B3F" },
          { time: "02:19:48 UTC", desc: "AttachUserPolicy AdministratorAccess on svc-deploy", color: "#FF3B3F" },
          { time: "02:23:12 UTC", desc: "RunInstances x6 p3.2xlarge in ap-south-1", color: "#FF3B3F" },
          { time: "02:31:55 UTC", desc: "PutBucketPolicy on finance-backups", color: "#FF3B3F" },
        ];

  return (
    <main style={{ padding: "32px", display: "flex", flexDirection: "column", gap: "28px" }}>
      {/* Incidents Table Panel */}
      <section
        className="panel"
        style={{
          padding: "22px 22px 10px",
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
            Incidents
          </h2>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px" }}>
            <input
              type="text"
              id="incident-search"
              aria-label="Search incidents"
              placeholder="Search incidents"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                height: "36px",
                boxSizing: "border-box",
                width: "240px",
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
              className={`btn sm ${filter === "critical" ? "on" : ""}`}
              onClick={() => setFilter("critical")}
            >
              Critical
            </button>
            <button
              type="button"
              className={`btn sm ${filter === "high" ? "on" : ""}`}
              onClick={() => setFilter("high")}
            >
              High
            </button>
            <button
              type="button"
              className={`btn sm ${filter === "open" ? "on" : ""}`}
              onClick={() => setFilter("open")}
            >
              Open
            </button>
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <div role="table" aria-label="Incidents" style={{ minWidth: "1040px" }}>
            <div
              role="row"
              style={{
                display: "grid",
                gridTemplateColumns: "110px minmax(260px,2fr) 100px 130px 130px 170px 120px",
                columnGap: "16px",
                padding: "10px 12px",
                fontSize: "12px",
                fontWeight: 600,
                letterSpacing: ".08em",
                textTransform: "uppercase",
                color: "#9B9BA4",
              }}
            >
              <span role="columnheader">ID</span>
              <span role="columnheader">Title</span>
              <span role="columnheader">Severity</span>
              <span role="columnheader">Source</span>
              <span role="columnheader">Detected</span>
              <span role="columnheader">Status</span>
              <span role="columnheader" />
            </div>

            {filteredIncidents.map((inc) => {
              const isSel = inc.id === activeDetailId;
              return (
                <div
                  key={inc.id}
                  role="row"
                  className={`row ${isSel ? "sel" : ""}`}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "110px minmax(260px,2fr) 100px 130px 130px 170px 120px",
                    columnGap: "16px",
                    alignItems: "center",
                    padding: "12px",
                    minHeight: "60px",
                    boxSizing: "border-box",
                    cursor: "pointer",
                  }}
                  onClick={() => setSelectedIncidentId(inc.id)}
                >
                  <span
                    role="cell"
                    style={{
                      fontFamily: "'IBM Plex Mono', monospace",
                      fontSize: "13px",
                      color: isSel ? "#FF3B3F" : "#9B9BA4",
                      fontWeight: isSel ? 600 : 400,
                    }}
                  >
                    {inc.id}
                  </span>
                  <span role="cell" style={{ fontWeight: 500, color: "#EDEDEF" }}>
                    {inc.title}
                  </span>
                  <span role="cell">
                    <span className={`pill ${inc.severity}`}>{inc.severity.toUpperCase()}</span>
                  </span>
                  <span role="cell" style={{ color: "#9B9BA4" }}>
                    {inc.source}
                  </span>
                  <span
                    role="cell"
                    style={{
                      fontFamily: "'IBM Plex Mono', monospace",
                      fontSize: "13px",
                      color: "#9B9BA4",
                    }}
                  >
                    {inc.detected}
                  </span>
                  <span role="cell">
                    <span className={`pill ${inc.statusPill}`}>{inc.status}</span>
                  </span>
                  <span role="cell" style={{ textAlign: "right" }}>
                    <button
                      type="button"
                      className={`btn sm ${isSel ? "on" : ""}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedIncidentId(inc.id);
                      }}
                    >
                      {isSel ? "Selected" : "View Details"}
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Incident Detail Panel */}
      <section
        className="panel"
        style={{
          padding: "24px",
          display: "flex",
          flexDirection: "column",
          gap: "24px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "14px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: 0 }}>
            <span
              style={{
                fontFamily: "'IBM Plex Mono', monospace",
                fontSize: "13px",
                color: "#9B9BA4",
              }}
            >
              {activeDetailId}
            </span>
            <h2
              style={{
                margin: 0,
                fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
                fontSize: "30px",
                fontWeight: 600,
                lineHeight: 1.15,
                letterSpacing: ".01em",
                color: "#EDEDEF",
              }}
            >
              {isLiveSelected && liveIncident
                ? liveIncident.rule_description || "Admin policy attached to svc-deploy"
                : "Admin policy attached to svc-deploy"}
            </h2>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            {onNavigateToTimeline && (
              <button
                type="button"
                className="btn sm"
                onClick={onNavigateToTimeline}
              >
                View Attack Timeline →
              </button>
            )}
            <span
              className={`pill ${
                isContained ? "good" : isRejected ? "low" : isAwaiting ? "medium" : "critical"
              }`}
            >
              {isContained
                ? "Contained"
                : isRejected
                ? "Rejected"
                : isAwaiting
                ? "Awaiting approval"
                : "Open"}
            </span>
          </div>
        </div>

        {/* Post-Containment Success Banner if contained */}
        {isContained && (
          <div
            style={{
              padding: "16px 20px",
              borderRadius: "6px",
              background: "rgba(74, 222, 128, 0.08)",
              border: "1px solid rgba(74, 222, 128, 0.3)",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#4ADE80", fontWeight: 600 }}>
              <CheckCircle2 size={18} />
              <span>CONTAINMENT VERIFIED & ENFORCED</span>
            </div>
            <div style={{ fontSize: "13px", color: "#EDEDEF" }}>
              Access blocked for compromised identity <code>svc-deploy</code>. Staged containment action:{" "}
              <strong>{demoState.action_name || "revoke_iam_policy"}</strong>.
            </div>
            {demoState.verification_result && (
              <div
                style={{
                  fontFamily: "'IBM Plex Mono', monospace",
                  fontSize: "12px",
                  color: "#9B9BA4",
                  paddingTop: "4px",
                }}
              >
                Verification Test: {demoState.verification_result.test_operation} →{" "}
                <span style={{ color: "#FF3B3F", fontWeight: 600 }}>ACCESS DENIED</span> (Verified blocked)
              </div>
            )}
          </div>
        )}

        <div style={{ display: "flex", flexWrap: "wrap", gap: "32px" }}>
          {/* AI Investigation Column */}
          <div
            style={{
              flex: "3 1 380px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "18px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div
                style={{
                  fontSize: "12px",
                  fontWeight: 600,
                  letterSpacing: ".1em",
                  textTransform: "uppercase",
                  color: "#9B9BA4",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <Cpu size={14} color="#D81F26" />
                <span>AI Investigation (Local LLM)</span>
              </div>
              {analysis && (
                <span
                  style={{
                    fontFamily: "'IBM Plex Mono', monospace",
                    fontSize: "11px",
                    color: "#9B9BA4",
                  }}
                >
                  Model: {analysis.model_name || "qwen2.5:1.5b"}
                </span>
              )}
            </div>

            {analysis?.narrative || liveIncident?.ai_narrative ? (
              <div
                style={{
                  margin: 0,
                  maxWidth: "68ch",
                  lineHeight: 1.6,
                  color: "#EDEDEF",
                  whiteSpace: "pre-wrap",
                }}
              >
                {analysis?.narrative || liveIncident?.ai_narrative}
              </div>
            ) : (
              <>
                <p style={{ margin: 0, maxWidth: "68ch", lineHeight: 1.6 }}>
                  Ten minutes after a console login from an address not seen in the last 90 days,
                  the access key for <code>svc-deploy</code> attached AdministratorAccess to itself.
                  Six GPU instances started in ap-south-1 within five minutes, which matches a
                  crypto-mining pattern.
                </p>
                <p style={{ margin: 0, maxWidth: "68ch", lineHeight: 1.6 }}>
                  The same identity then changed the policy on <code>finance-backups</code> to
                  allow public reads. The agent rates this as a single compromised credential, not
                  an insider action, and recommends containing it now.
                </p>
              </>
            )}

            {/* Proposed Containment */}
            <div
              style={{
                fontSize: "12px",
                fontWeight: 600,
                letterSpacing: ".1em",
                textTransform: "uppercase",
                color: "#9B9BA4",
                marginTop: "6px",
              }}
            >
              Proposed containment
            </div>
            <ol
              style={{
                margin: 0,
                paddingLeft: "20px",
                display: "flex",
                flexDirection: "column",
                gap: "6px",
                maxWidth: "68ch",
                lineHeight: 1.5,
              }}
            >
              <li>Disable the access key for svc-deploy and detach elevated policies.</li>
              <li>Stop the six unknown instances and snapshot their volumes for forensic analysis.</li>
              <li>Restore the private bucket policy on finance-backups.</li>
            </ol>

            {/* Impact Blast Radius if present */}
            {impact && (
              <div
                style={{
                  marginTop: "8px",
                  padding: "14px",
                  borderRadius: "6px",
                  background: "#0A0A0B",
                  border: "1px solid #232327",
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                }}
              >
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 600,
                    letterSpacing: ".1em",
                    textTransform: "uppercase",
                    color: "#9B9BA4",
                  }}
                >
                  Forensic Impact Analysis
                </span>
                <span style={{ fontSize: "13px", color: "#EDEDEF" }}>
                  {impact.potential_impact ||
                    "Full administrative control achieved by attacker. Potential data exfiltration and resource abuse."}
                </span>
              </div>
            )}
          </div>

          {/* Evidence Column */}
          <div
            style={{
              flex: "2 1 320px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div
              style={{
                fontSize: "12px",
                fontWeight: 600,
                letterSpacing: ".1em",
                textTransform: "uppercase",
                color: "#9B9BA4",
              }}
            >
              Evidence ({evidenceList.length} Correlated Events)
            </div>

            <div
              style={{
                background: "#0A0A0B",
                border: "1px solid #232327",
                borderRadius: "6px",
                padding: "6px 14px",
                display: "flex",
                flexDirection: "column",
              }}
            >
              {evidenceList.map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "2px",
                    padding: "12px 0",
                    borderTop: idx > 0 ? "1px solid #1C1C20" : "none",
                  }}
                >
                  <span
                    style={{
                      fontFamily: "'IBM Plex Mono', monospace",
                      fontSize: "12px",
                      color: item.color,
                      fontWeight: 600,
                    }}
                  >
                    {item.time}
                  </span>
                  <span
                    style={{
                      fontFamily: "'IBM Plex Mono', monospace",
                      fontSize: "13px",
                      overflowWrap: "anywhere",
                      color: "#EDEDEF",
                    }}
                  >
                    {item.desc}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Action Buttons: Reject & Approve */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "flex-end",
            gap: "12px",
            paddingTop: "20px",
            borderTop: "1px solid #232327",
          }}
        >
          <button
            type="button"
            className="btn"
            onClick={onReject}
            disabled={isProcessing || isContained || isRejected}
          >
            {isProcessing ? "Processing..." : "Reject"}
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={onApprove}
            disabled={isProcessing || isContained}
          >
            {isProcessing ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Executing Containment...</span>
              </>
            ) : isContained ? (
              <span>Containment Enforced ✓</span>
            ) : (
              <span>Approve Containment</span>
            )}
          </button>
        </div>
      </section>
    </main>
  );
}

