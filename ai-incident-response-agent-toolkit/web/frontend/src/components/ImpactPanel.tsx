"use client";

import React from "react";
import { ImpactAnalysis } from "@/types";
import { AlertCircle, User, Server, Database, ShieldAlert, Key } from "lucide-react";

interface ImpactPanelProps {
  impact: ImpactAnalysis | null;
}

export function ImpactPanel({ impact }: ImpactPanelProps) {
  if (!impact) {
    return (
      <div className="p-6 text-center text-xs font-mono text-slate-500">
        Impact analysis will be computed once events are correlated.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Identity & Scope Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Compromised Identity */}
        <div className="border border-slate-800 bg-slate-900/60 p-3.5 rounded-lg">
          <div className="flex items-center space-x-2 text-xs font-mono text-slate-400">
            <User className="w-4 h-4 text-cyan-400" />
            <span className="uppercase text-[11px]">Compromised Identity</span>
          </div>
          <div className="mt-2 font-mono text-sm font-semibold text-slate-200 truncate">
            {impact.affected_identity || "Unknown"}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            Source IP: {impact.source_ip || "Simulated External"}
          </div>
        </div>

        {/* Affected Cloud Services */}
        <div className="border border-slate-800 bg-slate-900/60 p-3.5 rounded-lg">
          <div className="flex items-center space-x-2 text-xs font-mono text-slate-400">
            <Server className="w-4 h-4 text-indigo-400" />
            <span className="uppercase text-[11px]">Cloud Services Involved</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {impact.cloud_services?.length ? (
              impact.cloud_services.map((svc) => (
                <span
                  key={svc}
                  className="px-2 py-0.5 rounded text-xs font-mono bg-indigo-950/80 text-indigo-300 border border-indigo-800/60"
                >
                  {svc}
                </span>
              ))
            ) : (
              <span className="text-xs font-mono text-slate-500">None detected</span>
            )}
          </div>
        </div>

        {/* Target Resources */}
        <div className="border border-slate-800 bg-slate-900/60 p-3.5 rounded-lg">
          <div className="flex items-center space-x-2 text-xs font-mono text-slate-400">
            <Database className="w-4 h-4 text-amber-400" />
            <span className="uppercase text-[11px]">Affected Resources</span>
          </div>
          <div className="mt-2 font-mono text-xs text-slate-300 space-y-1">
            {impact.affected_resources?.slice(0, 2).map((res, i) => (
              <div key={i} className="truncate text-[11px] text-slate-300 bg-slate-950/60 px-2 py-0.5 rounded border border-slate-800">
                {res}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Observed Sensitive Actions Table */}
      <div className="border border-slate-800 bg-slate-900/40 rounded-lg overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-900/80 border-b border-slate-800 text-xs font-mono font-semibold text-slate-300 flex items-center justify-between">
          <span className="flex items-center space-x-2">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            <span>Observed Sensitive Telemetry Actions</span>
          </span>
          <span className="text-[11px] text-slate-500 font-normal">
            Grounded in simulated event evidence
          </span>
        </div>

        <div className="divide-y divide-slate-800/60 text-xs font-mono">
          {impact.observed_sensitive_actions?.length ? (
            impact.observed_sensitive_actions.map((act, i) => (
              <div key={i} className="px-4 py-2 flex items-center justify-between hover:bg-slate-800/30">
                <div className="flex items-center space-x-3">
                  <span className="text-cyan-400 font-semibold">{act.event_type}</span>
                  <span className="text-slate-500">({act.service})</span>
                </div>
                <span className="text-slate-400 truncate max-w-xs">{act.resource}</span>
              </div>
            ))
          ) : (
            <div className="p-4 text-slate-500 text-center">No sensitive actions observed</div>
          )}
        </div>
      </div>

      {/* Potential Impact Statement */}
      <div className="border border-amber-500/20 bg-amber-950/20 rounded-lg p-3.5 text-xs text-slate-300 flex items-start space-x-3">
        <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-amber-300 block mb-1">
            Forensic Impact Summary
          </span>
          <p className="leading-relaxed text-slate-300">
            {impact.potential_impact}
          </p>
        </div>
      </div>
    </div>
  );
}
