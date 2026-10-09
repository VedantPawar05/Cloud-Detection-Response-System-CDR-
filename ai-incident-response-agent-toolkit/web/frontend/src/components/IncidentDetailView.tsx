"use client";

import React, { useState } from "react";
import { Incident, SyntheticEvent, GenAIAnalysis, ImpactAnalysis, VerificationResult } from "@/types";
import { IncidentTimeline } from "./IncidentTimeline";
import { CorrelatedEventsTable } from "./CorrelatedEventsTable";
import { GenAIAnalysisPanel } from "./GenAIAnalysisPanel";
import { ImpactPanel } from "./ImpactPanel";
import { ResponsePanel } from "./ResponsePanel";
import { ReportSection } from "./ReportSection";
import {
  ShieldAlert,
  Clock,
  Layers,
  Bot,
  Activity,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Lock,
} from "lucide-react";

interface IncidentDetailViewProps {
  incident: Incident;
  events: SyntheticEvent[];
  correlatedTimeline: any[];
  analysis: GenAIAnalysis | null;
  impact: ImpactAnalysis | null;
  actionName: string | null;
  actionInfo: any;
  status: string;
  accessBlocked: boolean | null;
  containmentResult: any;
  verificationResult?: VerificationResult | null;
  reportsGenerated: boolean;
  onApprove: () => void;
  onReject: () => void;
  isProcessing: boolean;
}

export function IncidentDetailView({
  incident,
  events,
  correlatedTimeline,
  analysis,
  impact,
  actionName,
  actionInfo,
  status,
  accessBlocked,
  containmentResult,
  verificationResult,
  reportsGenerated,
  onApprove,
  onReject,
  isProcessing,
}: IncidentDetailViewProps) {
  const [activeTab, setActiveTab] = useState<"overview" | "genai" | "impact" | "events">(
    "overview"
  );

  const isContained = status === "contained" || status === "CONTAINED";

  return (
    <div className="space-y-6">
      {/* ── Section A: Incident Header ────────────────────────────────────── */}
      <div className="border border-slate-800 bg-[#0f172a]/90 backdrop-blur rounded-xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center space-x-3">
              <span className="text-sm font-mono font-bold text-cyan-400 bg-cyan-950/70 border border-cyan-800/60 px-3 py-1 rounded">
                {incident.incident_id}
              </span>
              <span className="text-xs font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-red-950/80 text-red-400 border border-red-800/60">
                {incident.severity} SEVERITY
              </span>
              <span
                className={`text-xs font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded border ${
                  isContained
                    ? "bg-emerald-950/80 text-emerald-400 border-emerald-700/60"
                    : status === "awaiting_approval"
                    ? "bg-amber-950/80 text-amber-300 border-amber-700/60 animate-pulse"
                    : "bg-indigo-950/80 text-indigo-400 border-indigo-700/60"
                }`}
              >
                {status.toUpperCase()}
              </span>
            </div>

            <h2 className="text-xl font-bold text-slate-100 mt-2.5">
              {incident.rule_name}
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
              {incident.rule_description}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col items-start md:items-end gap-2 text-xs font-mono text-slate-400 shrink-0">
            <div className="flex items-center space-x-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              <span>Detected: {incident.detected_at?.replace("T", " ").slice(0, 19) || "Live"}</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-slate-300">{events.length} Correlated Events</span>
            </div>
          </div>
        </div>

        {/* ── Section C: Attack Timeline ──────────────────────────────────── */}
        <div className="mt-6 pt-5 border-t border-slate-800/80">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-mono font-bold text-slate-300 uppercase tracking-wider flex items-center space-x-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              <span>Reconstructed Attack Timeline</span>
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              Chronological Killchain Progression
            </span>
          </div>
          <IncidentTimeline timeline={correlatedTimeline} />
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center space-x-2 border-b border-slate-800 font-mono text-xs">
        <button
          onClick={() => setActiveTab("overview")}
          className={`pb-3 px-3 font-semibold transition border-b-2 ${
            activeTab === "overview"
              ? "border-cyan-400 text-cyan-400"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          Investigation & Response
        </button>
        <button
          onClick={() => setActiveTab("genai")}
          className={`pb-3 px-3 font-semibold transition border-b-2 flex items-center space-x-1.5 ${
            activeTab === "genai"
              ? "border-indigo-400 text-indigo-400"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <Bot className="w-3.5 h-3.5" />
          <span>Local GenAI Analysis</span>
        </button>
        <button
          onClick={() => setActiveTab("impact")}
          className={`pb-3 px-3 font-semibold transition border-b-2 ${
            activeTab === "impact"
              ? "border-amber-400 text-amber-400"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          Impact Analysis
        </button>
        <button
          onClick={() => setActiveTab("events")}
          className={`pb-3 px-3 font-semibold transition border-b-2 ${
            activeTab === "events"
              ? "border-cyan-400 text-cyan-400"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          Correlated Events ({events.length})
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: GenAI Investigation Highlights */}
          <div className="lg:col-span-7 space-y-6">
            <GenAIAnalysisPanel
              analysis={analysis}
              narrative={incident.ai_narrative}
              status={status}
            />

            {/* Impact Highlights */}
            <ImpactPanel impact={impact} />
          </div>

          {/* Right Column: Containment & Human Approval */}
          <div className="lg:col-span-5 space-y-6">
            <ResponsePanel
              actionName={actionName}
              actionInfo={actionInfo}
              status={status}
              accessBlocked={accessBlocked}
              containmentResult={containmentResult}
              verificationResult={verificationResult}
              onApprove={onApprove}
              onReject={onReject}
              isProcessing={isProcessing}
            />

            {/* Report Dossier Card */}
            <ReportSection available={reportsGenerated} incidentId={incident.incident_id} />
          </div>
        </div>
      )}

      {activeTab === "genai" && (
        <div className="space-y-6">
          <GenAIAnalysisPanel
            analysis={analysis}
            narrative={incident.ai_narrative}
            status={status}
          />
        </div>
      )}

      {activeTab === "impact" && (
        <div className="space-y-6">
          <ImpactPanel impact={impact} />
        </div>
      )}

      {activeTab === "events" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold text-slate-300 uppercase tracking-wider">
              Complete Correlated Synthetic Telemetry ({events.length} Records)
            </h3>
            <span className="text-[11px] font-mono text-slate-500">
              Grounded in simulated cloud logs
            </span>
          </div>
          <CorrelatedEventsTable events={events} />
        </div>
      )}
    </div>
  );
}
