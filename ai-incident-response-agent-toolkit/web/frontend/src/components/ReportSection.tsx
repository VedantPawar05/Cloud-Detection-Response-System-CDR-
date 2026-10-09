"use client";

import React from "react";
import { FileText, Download, ExternalLink, ShieldCheck } from "lucide-react";

interface ReportSectionProps {
  available: boolean;
  incidentId: string;
}

export function ReportSection({ available, incidentId }: ReportSectionProps) {
  if (!available) {
    return null;
  }

  return (
    <div className="border border-slate-800 bg-[#0f172a]/90 backdrop-blur rounded-xl p-5 shadow-lg">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-lg bg-cyan-950/80 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
            <FileText className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-400 bg-cyan-950/60 border border-cyan-800/50 px-2 py-0.5 rounded">
                INCIDENT REPORT
              </span>
              <h4 className="text-sm font-semibold text-slate-200">
                Official Incident Dossier Generated
              </h4>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Comprehensive forensic evidence, MITRE attack mapping, and post-containment audit
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center space-x-3">
          <a
            href="/api/reports/html"
            target="_blank"
            rel="noopener noreferrer"
            id="view-html-report-btn"
            className="flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs font-semibold transition border border-cyan-400/40 shadow-sm"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>OPEN HTML REPORT</span>
          </a>

          <a
            href="/api/reports/json"
            download="incident-report.json"
            id="view-json-report-btn"
            className="flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-xs font-semibold transition border border-slate-700"
          >
            <Download className="w-3.5 h-3.5 text-slate-400" />
            <span>VIEW JSON REPORT</span>
          </a>
        </div>
      </div>
    </div>
  );
}
