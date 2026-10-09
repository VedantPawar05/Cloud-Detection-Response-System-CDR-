"use client";

import React from "react";
import { ArrowRight, ShieldAlert, AlertTriangle, Eye, ShieldCheck } from "lucide-react";

interface TimelineEvent {
  event_id: string;
  timestamp: string;
  event_type: string;
  cloud_service: string;
  resource: string;
  action: string;
  severity: string;
}

interface IncidentTimelineProps {
  timeline: TimelineEvent[];
}

export function IncidentTimeline({ timeline }: IncidentTimelineProps) {
  if (!timeline || timeline.length === 0) {
    return (
      <div className="p-6 text-center text-xs font-mono text-slate-500">
        No attack timeline reconstructed yet.
      </div>
    );
  }

  const getSeverityColor = (sev: string) => {
    switch (sev) {
      case "CRITICAL":
        return "border-red-500/50 bg-red-950/40 text-red-300";
      case "HIGH":
      case "MEDIUM":
        return "border-amber-500/50 bg-amber-950/40 text-amber-300";
      default:
        return "border-slate-700 bg-slate-800/60 text-slate-300";
    }
  };

  return (
    <div className="w-full overflow-x-auto pb-3 pt-1">
      <div className="flex items-center space-x-2 min-w-max px-1">
        {timeline.map((item, idx) => {
          const isLast = idx === timeline.length - 1;
          const time = item.timestamp.split("T")[1]?.slice(0, 8) || item.timestamp;

          return (
            <React.Fragment key={item.event_id || idx}>
              <div
                className={`border rounded-lg p-3 w-48 shrink-0 transition-all hover:scale-102 ${getSeverityColor(
                  item.severity
                )}`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                  <span>STEP {idx + 1}</span>
                  <span>{time}</span>
                </div>

                <div className="font-mono font-semibold text-xs text-slate-100 truncate">
                  {item.event_type}
                </div>

                <div className="mt-2 text-[11px] font-mono text-slate-400 space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Service:</span>
                    <span className="text-slate-300">{item.cloud_service}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Action:</span>
                    <span className="text-slate-300 truncate max-w-[100px] text-right">
                      {item.action}
                    </span>
                  </div>
                </div>

                <div className="mt-2 pt-2 border-t border-slate-700/50 flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase px-1.5 py-0.2 rounded bg-slate-900/80 border border-slate-800">
                    {item.severity}
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono truncate max-w-[90px]">
                    {item.resource}
                  </span>
                </div>
              </div>

              {!isLast && (
                <div className="shrink-0 flex items-center justify-center text-slate-600 px-1">
                  <ArrowRight className="w-4 h-4 text-cyan-500/70" />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
