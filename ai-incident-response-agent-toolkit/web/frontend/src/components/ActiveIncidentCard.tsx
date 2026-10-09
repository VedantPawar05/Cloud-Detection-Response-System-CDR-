"use client";

import React from "react";
import { Incident } from "@/types";
import { ShieldAlert, Cpu, ArrowRight, CheckCircle2, AlertTriangle, Layers } from "lucide-react";

interface ActiveIncidentCardProps {
  incident: Incident | null;
  correlatedEventCount: number;
  onSelectIncident: () => void;
  selected: boolean;
}

export function ActiveIncidentCard({
  incident,
  correlatedEventCount,
  onSelectIncident,
  selected,
}: ActiveIncidentCardProps) {
  if (!incident) {
    return (
      <div className="border border-slate-800 bg-[#0f172a]/60 backdrop-blur rounded-xl p-6 flex flex-col items-center justify-center text-center h-[380px]">
        <div className="w-12 h-12 rounded-full bg-slate-800/80 border border-slate-700/60 flex items-center justify-center mb-3 text-slate-500">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-semibold text-slate-300">No Incidents Detected</h3>
        <p className="text-xs text-slate-500 max-w-xs mt-1">
          The Detection Engine continuously monitors simulated cloud telemetry. Launch a simulation to trigger detection.
        </p>
      </div>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "CONTAINED":
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-mono font-semibold bg-emerald-950/80 text-emerald-400 border border-emerald-700/60">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>CONTAINED</span>
          </span>
        );
      case "INVESTIGATING":
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-mono font-semibold bg-indigo-950/80 text-indigo-400 border border-indigo-700/60">
            <Cpu className="w-3.5 h-3.5 text-indigo-400 animate-spin" />
            <span>INVESTIGATING</span>
          </span>
        );
      case "RESPONSE_PENDING":
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-mono font-semibold bg-amber-950/80 text-amber-300 border border-amber-700/60">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span>APPROVAL REQUIRED</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-mono font-semibold bg-red-950/80 text-red-400 border border-red-800/60">
            <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
            <span>{status}</span>
          </span>
        );
    }
  };

  return (
    <div
      className={`border rounded-xl p-5 flex flex-col justify-between transition-all h-[380px] ${
        selected
          ? "border-cyan-500/50 bg-[#0f172a] shadow-[0_0_20px_rgba(6,182,212,0.1)]"
          : "border-slate-800 bg-[#0f172a]/70 hover:border-slate-700"
      }`}
    >
      <div>
        {/* Top Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-mono font-bold text-cyan-400 bg-cyan-950/60 border border-cyan-800/50 px-2 py-0.5 rounded">
              {incident.incident_id}
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              {incident.detected_at?.split("T")[1]?.slice(0, 8) || "LIVE"}
            </span>
          </div>
          {getStatusBadge(incident.status)}
        </div>

        {/* Severity & Title */}
        <div className="mt-4">
          <div className="inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold tracking-wider uppercase bg-red-950/80 text-red-400 border border-red-800/60 mb-1.5">
            {incident.severity} SEVERITY
          </div>
          <h3 className="text-base font-semibold text-slate-100 leading-snug">
            {incident.rule_name}
          </h3>
          <p className="text-xs text-slate-400 mt-2 line-clamp-3 leading-relaxed">
            {incident.rule_description}
          </p>
        </div>

        {/* Correlation & Actor Meta */}
        <div className="mt-4 grid grid-cols-2 gap-2 text-xs font-mono bg-slate-900/80 border border-slate-800/80 p-2.5 rounded-lg">
          <div>
            <span className="text-slate-500 block text-[10px] uppercase">Correlated Events</span>
            <div className="flex items-center space-x-1.5 mt-0.5 text-cyan-400 font-semibold">
              <Layers className="w-3.5 h-3.5" />
              <span>{correlatedEventCount || incident.related_event_ids?.length || 0} Events</span>
            </div>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px] uppercase">Actor Identity</span>
            <span className="text-slate-200 mt-0.5 block truncate font-medium">
              {incident.actor}
            </span>
          </div>
        </div>
      </div>

      {/* Button */}
      <button
        onClick={onSelectIncident}
        className="w-full mt-4 flex items-center justify-center space-x-2 py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-cyan-950/80 text-slate-200 hover:text-cyan-300 border border-slate-700 hover:border-cyan-700/60 transition text-xs font-mono font-medium"
      >
        <span>VIEW INCIDENT INVESTIGATION</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
