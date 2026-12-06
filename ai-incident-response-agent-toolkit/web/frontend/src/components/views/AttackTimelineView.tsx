"use client";

import React from "react";
import { DemoState, SyntheticEvent } from "@/types";

interface AttackTimelineViewProps {
  demoState: DemoState;
  events: SyntheticEvent[];
}

export function AttackTimelineView({ demoState, events }: AttackTimelineViewProps) {
  const liveIncident = demoState.incident;
  const isContained = demoState.status === "contained" || Boolean(demoState.access_blocked);
  const isAwaiting = demoState.status === "awaiting_approval";

  // Build steps from correlated timeline if available, or use the rich mockup steps
  const correlated = demoState.correlated?.timeline;

  const steps =
    correlated && correlated.length > 0
      ? correlated.map((item, idx) => {
          const time = item.timestamp
            ? item.timestamp.includes("T")
              ? item.timestamp.split("T")[1].slice(0, 8)
              : item.timestamp.slice(0, 8)
            : `02:14:0${idx}`;

          const isLast = idx === correlated.length - 1;
          const sev = item.severity?.toLowerCase() || "high";

          // Map action/event_type to phase
          let phase = "Reconnaissance";
          if (idx === 0) phase = "Initial access";
          else if (item.event_type.includes("policy") || item.action.includes("Policy"))
            phase = "Privilege escalation";
          else if (item.cloud_service.toLowerCase() === "ec2" || item.action.includes("RunInstances"))
            phase = "Impact & Mining";
          else if (item.cloud_service.toLowerCase() === "s3")
            phase = "Data exposure";
          else if (isLast)
            phase = isContained ? "Containment Enforced" : "Detection & Response";

          return {
            time,
            phase,
            title: `${item.action} (${item.cloud_service})`,
            desc: `Observed ${item.event_type} on resource ${item.resource}. Threat severity: ${item.severity}.`,
            severity: sev === "critical" ? "critical" : sev === "high" ? "high" : "medium",
            isLast,
            hollow: isLast && !isContained,
          };
        })
      : [
          {
            time: "02:14:07",
            phase: "Initial access",
            title: "Console login from a new location",
            desc: "Valid credentials for svc-deploy used from 203.0.113.42. No MFA prompt was shown.",
            severity: "high",
            isLast: false,
          },
          {
            time: "02:15:31",
            phase: "Discovery",
            title: "IAM roles and policies listed",
            desc: "A run of read-only API calls enumerated every role and attached policy in the account.",
            severity: "medium",
            isLast: false,
          },
          {
            time: "02:19:48",
            phase: "Privilege escalation",
            title: "AdministratorAccess attached to svc-deploy",
            desc: "The identity granted itself full admin rights. This is the point where the attack became serious.",
            severity: "critical",
            isLast: false,
          },
          {
            time: "02:23:12",
            phase: "Impact",
            title: "Six GPU instances launched",
            desc: "p3.2xlarge instances started in ap-south-1 with no matching deployment ticket.",
            severity: "high",
            isLast: false,
          },
          {
            time: "02:31:55",
            phase: "Data exposure",
            title: "Bucket policy opened to public reads",
            desc: "finance-backups became readable by anyone on the internet.",
            severity: "critical",
            isLast: false,
          },
          {
            time: "02:34:20",
            phase: "Detection",
            title: `AI agent opened ${liveIncident?.incident_id || "INC-2041"}`,
            desc: "The local model linked the earlier events into one incident and rated it critical.",
            severity: "good",
            isLast: false,
          },
          {
            time: "02:36:02",
            phase: isContained ? "Containment Enforced" : "Response",
            title: isContained ? "Containment executed and verified" : "Containment proposed",
            desc: isContained
              ? "Access key disabled, GPU instances quarantined, bucket policy restored to private. Post-containment verification confirmed ACCESS DENIED."
              : "Disable the key, stop the instances and restore the bucket policy. Waiting for analyst approval.",
            severity: isContained ? "good" : "medium",
            isLast: true,
            hollow: !isContained,
          },
        ];

  return (
    <main
      style={{
        padding: "32px",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "flex-start",
        gap: "16px",
      }}
    >
      {/* Timeline Section */}
      <section
        className="panel"
        style={{
          flex: "3 1 520px",
          minWidth: 0,
          padding: "24px 24px 8px",
          display: "flex",
          flexDirection: "column",
          gap: "26px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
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
            Attack Timeline
          </h2>
          <span style={{ fontSize: "13px", color: "#9B9BA4" }}>
            {liveIncident?.incident_id || "INC-2041"}, compromise of svc-deploy. All times in UTC.
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          {steps.map((st, idx) => (
            <div
              key={idx}
              className={`tl-row ${st.isLast ? "last" : ""}`}
              style={{ display: "flex", gap: "16px" }}
            >
              <span
                style={{
                  flex: "0 0 84px",
                  paddingTop: "2px",
                  fontFamily: "'IBM Plex Mono', monospace",
                  fontSize: "13px",
                  color: "#9B9BA4",
                }}
              >
                {st.time}
              </span>

              <div
                style={{
                  flex: "0 0 24px",
                  position: "relative",
                  display: "flex",
                  justifyContent: "center",
                  alignSelf: "stretch",
                }}
              >
                <span className="tl-ln" />
                <span
                  className={`dot ${st.severity} ${st.hollow ? "hollow" : ""}`}
                  style={{
                    position: "relative",
                    width: "14px",
                    height: "14px",
                    marginTop: "6px",
                  }}
                />
              </div>

              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                  paddingBottom: "30px",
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
                  {st.phase}
                </span>
                <span style={{ fontSize: "17px", fontWeight: 600, color: "#EDEDEF" }}>
                  {st.title}
                </span>
                <span style={{ color: "#9B9BA4", maxWidth: "60ch", lineHeight: 1.5 }}>
                  {st.desc}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Incident Summary Sidebar */}
      <section
        className="panel"
        style={{
          flex: "1 1 280px",
          minWidth: 0,
          padding: "24px",
          display: "flex",
          flexDirection: "column",
          gap: "18px",
        }}
      >
        <h2
          style={{
            margin: 0,
            fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
            fontSize: "22px",
            fontWeight: 600,
            letterSpacing: ".03em",
            color: "#EDEDEF",
          }}
        >
          Incident summary
        </h2>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "12px",
              padding: "12px 0",
              borderTop: "1px solid #1C1C20",
            }}
          >
            <span style={{ color: "#9B9BA4" }}>Incident</span>
            <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px" }}>
              {liveIncident?.incident_id || "INC-2041"}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "12px",
              padding: "12px 0",
              borderTop: "1px solid #1C1C20",
            }}
          >
            <span style={{ color: "#9B9BA4" }}>Identity</span>
            <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px" }}>
              {liveIncident?.actor || "svc-deploy"}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "12px",
              padding: "12px 0",
              borderTop: "1px solid #1C1C20",
            }}
          >
            <span style={{ color: "#9B9BA4" }}>Region</span>
            <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px" }}>
              ap-south-1
            </span>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "12px",
              padding: "12px 0",
              borderTop: "1px solid #1C1C20",
            }}
          >
            <span style={{ color: "#9B9BA4" }}>First event</span>
            <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px" }}>
              02:14:07
            </span>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "12px",
              padding: "12px 0",
              borderTop: "1px solid #1C1C20",
            }}
          >
            <span style={{ color: "#9B9BA4" }}>Time to detect</span>
            <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px" }}>
              20 min
            </span>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "12px",
              padding: "12px 0",
              borderTop: "1px solid #1C1C20",
            }}
          >
            <span style={{ color: "#9B9BA4" }}>Affected</span>
            <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px" }}>
              {liveIncident?.affected_resources?.length
                ? `${liveIncident.affected_resources.length} resources`
                : "6 instances, 1 bucket"}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              padding: "12px 0",
              borderTop: "1px solid #1C1C20",
            }}
          >
            <span style={{ color: "#9B9BA4" }}>Status</span>
            <span
              className={`pill ${
                isContained ? "good" : isAwaiting ? "medium" : "critical"
              }`}
            >
              {isContained ? "Contained" : isAwaiting ? "Awaiting approval" : "Open"}
            </span>
          </div>
        </div>
      </section>
    </main>
  );
}

