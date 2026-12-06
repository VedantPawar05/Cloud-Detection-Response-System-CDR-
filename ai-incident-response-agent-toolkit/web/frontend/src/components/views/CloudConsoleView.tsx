"use client";

import React from "react";
import { DemoState } from "@/types";

interface CloudConsoleViewProps {
  demoState: DemoState;
}

export function CloudConsoleView({ demoState }: CloudConsoleViewProps) {
  const isContained = demoState.status === "contained" || Boolean(demoState.access_blocked);

  const resources = [
    {
      name: "finance-backups",
      type: "S3 bucket, ap-south-1",
      scanned: "Scanned 2 min ago",
      status: isContained ? "Restricted" : "Public",
      pillClass: isContained ? "good" : "critical",
    },
    {
      name: "gpu-worker-01 to 06",
      type: "6 EC2 instances, ap-south-1",
      scanned: "Scanned 2 min ago",
      status: isContained ? "Quarantined" : "Public",
      pillClass: isContained ? "good" : "critical",
    },
    {
      name: "svc-deploy",
      type: "IAM user, global",
      scanned: "Scanned 3 min ago",
      status: isContained ? "Quarantined" : "Elevated",
      pillClass: isContained ? "good" : "high",
    },
    {
      name: "prod-payments-db",
      type: "RDS instance, ap-south-1",
      scanned: "Scanned 5 min ago",
      status: "Restricted",
      pillClass: "good",
    },
    {
      name: "invoice-processor",
      type: "Lambda function, ap-south-1",
      scanned: "Scanned 6 min ago",
      status: "Restricted",
      pillClass: "good",
    },
    {
      name: "vpc-production",
      type: "VPC, ap-south-1",
      scanned: "Scanned 12 min ago",
      status: "Restricted",
      pillClass: "good",
    },
    {
      name: "secrets-prod-master",
      type: "Secrets Manager, global",
      scanned: "Scanned 15 min ago",
      status: "Restricted",
      pillClass: "good",
    },
    {
      name: "cloudtrail-audit-trail",
      type: "CloudTrail, ap-south-1",
      scanned: "Scanned 20 min ago",
      status: "Isolated",
      pillClass: "low",
    },
  ];

  return (
    <main style={{ padding: "32px" }}>
      <section
        className="panel"
        style={{
          padding: "24px 24px 12px",
          display: "flex",
          flexDirection: "column",
          gap: "18px",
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
            Cloud Console
          </h2>
          <span style={{ fontSize: "13px", color: "#9B9BA4" }}>
            Resources in the monitored account and who can reach them.
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          {resources.map((res, idx) => (
            <div
              key={idx}
              className="row"
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "10px 24px",
                padding: "16px 8px",
                minHeight: "68px",
                boxSizing: "border-box",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "2px",
                  minWidth: 0,
                  flex: "1 1 260px",
                }}
              >
                <span
                  style={{
                    fontFamily: "'IBM Plex Mono', monospace",
                    fontSize: "15px",
                    fontWeight: 500,
                    overflowWrap: "anywhere",
                    color: "#EDEDEF",
                  }}
                >
                  {res.name}
                </span>
                <span style={{ fontSize: "13px", color: "#9B9BA4" }}>{res.type}</span>
              </div>

              <span
                style={{
                  flex: "0 0 150px",
                  fontSize: "13px",
                  color: "#9B9BA4",
                }}
              >
                {res.scanned}
              </span>

              <span
                style={{
                  flex: "0 0 120px",
                  display: "flex",
                  justifyContent: "flex-end",
                }}
              >
                <span className={`pill ${res.pillClass}`}>{res.status}</span>
              </span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

