"use client";

import React, { useState } from "react";
import { DemoState, SyntheticEvent } from "@/types";
import { Loader2, RotateCw } from "lucide-react";

interface DashboardViewProps {
  demoState: DemoState;
  events: SyntheticEvent[];
  isSimulating: boolean;
  onRunSimulation: () => void;
  onRefresh: () => Promise<void> | void;
  onViewAllActivity: () => void;
  onSelectIncident: (id: string) => void;
}

export function DashboardView({
  demoState,
  events,
  isSimulating,
  onRunSimulation,
  onRefresh,
  onViewAllActivity,
  onSelectIncident,
}: DashboardViewProps) {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshSuccess, setRefreshSuccess] = useState(false);

  const handleRefreshClick = async () => {
    setIsRefreshing(true);
    try {
      await onRefresh();
      setRefreshSuccess(true);
      setTimeout(() => setRefreshSuccess(false), 1500);
    } catch (err) {
      console.error("Refresh error:", err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const hasIncident = Boolean(demoState.incident);
  const openIncidentsCount = 14 + (hasIncident ? 1 : 0);
  const criticalCount = 3 + (demoState.incident?.severity === "CRITICAL" ? 1 : 0);
  const awaitingCount =
    demoState.status === "awaiting_approval" ? 3 : 2;

  // Format recent activity: combine real events if available, or default to mock activity
  const recentEvents = events.slice(-6).reverse();

  return (
    <main style={{ padding: "32px", display: "flex", flexDirection: "column", gap: "28px" }}>
      {/* Title & Actions */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: "16px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "6px", minWidth: 0 }}>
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
            Dashboard
          </h1>
          <p style={{ margin: 0, color: "#9B9BA4", fontSize: "15px" }}>
            Live view of cloud threats, AI investigations and containment status.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px" }}>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(demoState, null, 2));
              const downloadAnchor = document.createElement("a");
              downloadAnchor.setAttribute("href", dataStr);
              downloadAnchor.setAttribute("download", `cdr-state-${Date.now()}.json`);
              document.body.appendChild(downloadAnchor);
              downloadAnchor.click();
              downloadAnchor.remove();
            }}
          >
            Export
          </button>
          <button
            type="button"
            className={`btn ${refreshSuccess ? "on" : ""}`}
            onClick={handleRefreshClick}
            disabled={isRefreshing}
            style={{ gap: "6px" }}
          >
            <RotateCw size={14} className={isRefreshing ? "animate-spin" : ""} />
            <span>{refreshSuccess ? "Refreshed ✓" : isRefreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={onRunSimulation}
            disabled={isSimulating}
          >
            {isSimulating ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Simulating...</span>
              </>
            ) : (
              <span>Run Simulation</span>
            )}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "16px" }}>
        {/* Open Incidents */}
        <div
          className="panel"
          style={{
            flex: "1 1 220px",
            minWidth: 0,
            padding: "20px 22px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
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
            Open Incidents
          </div>
          <div
            style={{
              fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
              fontSize: "60px",
              fontWeight: 600,
              lineHeight: 1,
              color: "#EDEDEF",
            }}
          >
            {openIncidentsCount}
          </div>
          <div style={{ fontSize: "13px", color: "#9B9BA4" }}>
            <span style={{ color: "#FF9142", fontWeight: 600 }}>+3</span> since yesterday
          </div>
        </div>

        {/* Critical Alerts */}
        <div
          className="panel"
          style={{
            flex: "1 1 220px",
            minWidth: 0,
            padding: "20px 22px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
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
            Critical Alerts
          </div>
          <div
            style={{
              fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
              fontSize: "60px",
              fontWeight: 600,
              lineHeight: 1,
              color: "#FF3B3F",
            }}
          >
            {criticalCount}
          </div>
          <div style={{ fontSize: "13px", color: "#9B9BA4" }}>
            <span style={{ color: "#FF3B3F", fontWeight: 600 }}>{awaitingCount}</span> awaiting approval
          </div>
        </div>

        {/* Resources Monitored */}
        <div
          className="panel"
          style={{
            flex: "1 1 220px",
            minWidth: 0,
            padding: "20px 22px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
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
            Resources Monitored
          </div>
          <div
            style={{
              fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
              fontSize: "60px",
              fontWeight: 600,
              lineHeight: 1,
              color: "#EDEDEF",
            }}
          >
            248
          </div>
          <div style={{ fontSize: "13px", color: "#9B9BA4" }}>
            <span style={{ color: "#FF9142", fontWeight: 600 }}>4</span> with public access
          </div>
        </div>

        {/* Mean Time to Contain */}
        <div
          className="panel"
          style={{
            flex: "1 1 220px",
            minWidth: 0,
            padding: "20px 22px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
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
            Mean Time to Contain
          </div>
          <div
            style={{
              fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
              fontSize: "60px",
              fontWeight: 600,
              lineHeight: 1,
              color: "#EDEDEF",
            }}
          >
            18
            <span style={{ fontSize: "28px", color: "#9B9BA4", marginLeft: "4px" }}>
              min
            </span>
          </div>
          <div style={{ fontSize: "13px", color: "#9B9BA4" }}>
            <span style={{ color: "#4ADE80", fontWeight: 600 }}>6 min faster</span> than last week
          </div>
        </div>
      </div>

      {/* Charts Section: Threats Line Chart + Severity Horizontal Bars */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "16px" }}>
        {/* Line Chart */}
        <section
          className="panel"
          style={{
            flex: "3 1 480px",
            minWidth: 0,
            padding: "22px",
            display: "flex",
            flexDirection: "column",
            gap: "18px",
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "12px" }}>
            <h2
              style={{
                margin: 0,
                fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
                fontSize: "22px",
                fontWeight: 600,
                letterSpacing: ".03em",
              }}
            >
              Threats detected per day
            </h2>
            <span style={{ fontSize: "12px", color: "#9B9BA4" }}>Last 7 days</span>
          </div>

          <svg
            viewBox="0 0 600 230"
            style={{ width: "100%", height: "auto", display: "block" }}
            role="img"
            aria-label="Line chart of threats detected per day"
          >
            <g stroke="#232327" strokeWidth="1">
              <line x1="48" y1="190" x2="590" y2="190" />
              <line x1="48" y1="140" x2="590" y2="140" />
              <line x1="48" y1="90" x2="590" y2="90" />
              <line x1="48" y1="40" x2="590" y2="40" />
            </g>
            <g fontFamily="IBM Plex Mono, monospace" fontSize="12" fill="#9B9BA4" textAnchor="end">
              <text x="38" y="194">0</text>
              <text x="38" y="144">10</text>
              <text x="38" y="94">20</text>
              <text x="38" y="44">30</text>
            </g>
            <path
              d="M48 150 L135 120 L222 135 L309 80 L396 105 L483 60 L570 95 L570 190 L48 190 Z"
              fill="rgba(255,59,63,0.12)"
            />
            <path
              d="M48 150 L135 120 L222 135 L309 80 L396 105 L483 60 L570 95"
              fill="none"
              stroke="#FF3B3F"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <circle cx="570" cy="95" r="10" fill="rgba(255,59,63,0.22)" />
            <circle cx="570" cy="95" r="5" fill="#FF3B3F" />
            <text
              x="570"
              y="76"
              fontFamily="IBM Plex Mono, monospace"
              fontSize="13"
              fontWeight="500"
              fill="#EDEDEF"
              textAnchor="middle"
            >
              19
            </text>
            <g fontFamily="IBM Plex Mono, monospace" fontSize="12" fill="#9B9BA4" textAnchor="middle">
              <text x="48" y="214">Mon</text>
              <text x="135" y="214">Tue</text>
              <text x="222" y="214">Wed</text>
              <text x="309" y="214">Thu</text>
              <text x="396" y="214">Fri</text>
              <text x="483" y="214">Sat</text>
              <text x="570" y="214">Sun</text>
            </g>
          </svg>
        </section>

        {/* Severity Bars */}
        <section
          className="panel"
          style={{
            flex: "2 1 320px",
            minWidth: 0,
            padding: "22px",
            display: "flex",
            flexDirection: "column",
            gap: "22px",
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "12px" }}>
            <h2
              style={{
                margin: 0,
                fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
                fontSize: "22px",
                fontWeight: 600,
                letterSpacing: ".03em",
              }}
            >
              Open incidents by severity
            </h2>
            <span style={{ fontSize: "12px", color: "#9B9BA4" }}>
              {openIncidentsCount} total
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "22px", paddingTop: "6px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <span style={{ flex: "0 0 68px", fontSize: "13px", color: "#9B9BA4" }}>Critical</span>
              <div style={{ flex: 1, minWidth: 0, height: "12px", borderRadius: "6px", background: "#1C1C20" }}>
                <div style={{ width: "65%", height: "12px", borderRadius: "6px", background: "#FF3B3F" }} />
              </div>
              <span style={{ flex: "0 0 24px", textAlign: "right", fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px" }}>
                {criticalCount}
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <span style={{ flex: "0 0 68px", fontSize: "13px", color: "#9B9BA4" }}>High</span>
              <div style={{ flex: 1, minWidth: 0, height: "12px", borderRadius: "6px", background: "#1C1C20" }}>
                <div style={{ width: "80%", height: "12px", borderRadius: "6px", background: "#FF9142" }} />
              </div>
              <span style={{ flex: "0 0 24px", textAlign: "right", fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px" }}>
                4
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <span style={{ flex: "0 0 68px", fontSize: "13px", color: "#9B9BA4" }}>Medium</span>
              <div style={{ flex: 1, minWidth: 0, height: "12px", borderRadius: "6px", background: "#1C1C20" }}>
                <div style={{ width: "100%", height: "12px", borderRadius: "6px", background: "#F5C542" }} />
              </div>
              <span style={{ flex: "0 0 24px", textAlign: "right", fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px" }}>
                5
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <span style={{ flex: "0 0 68px", fontSize: "13px", color: "#9B9BA4" }}>Low</span>
              <div style={{ flex: 1, minWidth: 0, height: "12px", borderRadius: "6px", background: "#1C1C20" }}>
                <div style={{ width: "40%", height: "12px", borderRadius: "6px", background: "#8FA0B8" }} />
              </div>
              <span style={{ flex: "0 0 24px", textAlign: "right", fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px" }}>
                2
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Recent Activity Panel */}
      <section
        className="panel"
        style={{
          padding: "22px 22px 8px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
          <h2
            style={{
              margin: 0,
              fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
              fontSize: "22px",
              fontWeight: 600,
              letterSpacing: ".03em",
            }}
          >
            Recent Activity
          </h2>
          <button type="button" className="btn sm" onClick={onViewAllActivity}>
            View All ({events.length > 0 ? events.length : "1,284"})
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          {recentEvents.length > 0 ? (
            recentEvents.map((evt) => {
              const timeStr = evt.timestamp
                ? evt.timestamp.includes("T")
                  ? evt.timestamp.split("T")[1].slice(0, 8)
                  : evt.timestamp.slice(0, 8)
                : "02:36";

              const dotClass =
                evt.severity === "CRITICAL"
                  ? "critical"
                  : evt.severity === "HIGH"
                  ? "high"
                  : evt.severity === "MEDIUM"
                  ? "high"
                  : evt.metadata?.blocked
                  ? "critical"
                  : "good";

              return (
                <div
                  key={evt.event_id}
                  className="row"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "16px",
                    padding: "14px 6px",
                  }}
                >
                  <span
                    style={{
                      flex: "0 0 65px",
                      fontFamily: "'IBM Plex Mono', monospace",
                      fontSize: "13px",
                      color: "#9B9BA4",
                    }}
                  >
                    {timeStr}
                  </span>
                  <span className={`dot ${dotClass}`} />
                  <span style={{ flex: 1, minWidth: 0, color: "#EDEDEF" }}>
                    <strong style={{ color: "#fff" }}>{evt.actor}</strong>: {evt.action} on{" "}
                    <code
                      style={{
                        fontFamily: "'IBM Plex Mono', monospace",
                        color: "#9B9BA4",
                        fontSize: "12px",
                      }}
                    >
                      {evt.resource}
                    </code>
                    {evt.metadata?.blocked && (
                      <span className="pill critical" style={{ marginLeft: "8px", height: "18px", fontSize: "11px" }}>
                        BLOCKED
                      </span>
                    )}
                  </span>
                </div>
              );
            })
          ) : (
            <>
              <div
                className="row"
                style={{ display: "flex", alignItems: "center", gap: "16px", padding: "14px 6px", cursor: "pointer" }}
                onClick={() => onSelectIncident("INC-2041")}
              >
                <span style={{ flex: "0 0 52px", fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px", color: "#9B9BA4" }}>
                  02:36
                </span>
                <span className="dot critical" />
                <span style={{ flex: 1, minWidth: 0 }}>
                  AI agent proposed containment for INC-2041. Waiting for analyst approval.
                </span>
              </div>

              <div
                className="row"
                style={{ display: "flex", alignItems: "center", gap: "16px", padding: "14px 6px", cursor: "pointer" }}
                onClick={() => onSelectIncident("INC-2041")}
              >
                <span style={{ flex: "0 0 52px", fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px", color: "#9B9BA4" }}>
                  02:34
                </span>
                <span className="dot critical" />
                <span style={{ flex: 1, minWidth: 0 }}>
                  New incident INC-2041 opened: admin policy attached to svc-deploy.
                </span>
              </div>

              <div className="row" style={{ display: "flex", alignItems: "center", gap: "16px", padding: "14px 6px" }}>
                <span style={{ flex: "0 0 52px", fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px", color: "#9B9BA4" }}>
                  01:58
                </span>
                <span className="dot good" />
                <span style={{ flex: 1, minWidth: 0 }}>
                  Public access removed from bucket logs-archive-prod.
                </span>
              </div>

              <div className="row" style={{ display: "flex", alignItems: "center", gap: "16px", padding: "14px 6px" }}>
                <span style={{ flex: "0 0 52px", fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px", color: "#9B9BA4" }}>
                  01:12
                </span>
                <span className="dot low" />
                <span style={{ flex: 1, minWidth: 0 }}>
                  Simulation SIM-17 finished. 9 of 10 attack steps were detected.
                </span>
              </div>

              <div className="row" style={{ display: "flex", alignItems: "center", gap: "16px", padding: "14px 6px" }}>
                <span style={{ flex: "0 0 52px", fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px", color: "#9B9BA4" }}>
                  00:47
                </span>
                <span className="dot high" />
                <span style={{ flex: 1, minWidth: 0 }}>
                  Suspicious Lambda invocation linked to INC-2038.
                </span>
              </div>

              <div className="row" style={{ display: "flex", alignItems: "center", gap: "16px", padding: "14px 6px" }}>
                <span style={{ flex: "0 0 52px", fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px", color: "#9B9BA4" }}>
                  00:20
                </span>
                <span className="dot low" />
                <span style={{ flex: 1, minWidth: 0 }}>
                  Local LLM reloaded. Response time is back to normal.
                </span>
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

