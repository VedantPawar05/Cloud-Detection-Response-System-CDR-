"use client";

import React from "react";
import { SyntheticEvent } from "@/types";
import { Activity, ShieldAlert, AlertTriangle, Eye, ShieldCheck, Ban, CheckCircle, XCircle, Lock } from "lucide-react";

interface EventStreamProps {
  events: SyntheticEvent[];
  isSimulating: boolean;
}

export function EventStream({ events, isSimulating }: EventStreamProps) {
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [events]);

  const getResultBadge = (event: SyntheticEvent) => {
    const isDenied = event.metadata?.result === "DENIED" || event.metadata?.blocked === true;
    const reason = event.metadata?.reason;

    if (reason === "identity_disabled" || event.metadata?.blocked) {
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-red-950/90 text-red-300 border border-red-700/80 shadow-[0_0_8px_rgba(239,68,68,0.2)]">
          <Ban className="w-3 h-3 text-red-400" />
          <span>DENIED ({reason || "BLOCKED"})</span>
        </span>
      );
    }

    if (isDenied) {
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-red-950/80 text-red-400 border border-red-800/60">
          <XCircle className="w-3 h-3 text-red-400" />
          <span>DENIED</span>
        </span>
      );
    }

    if (event.severity === "CRITICAL") {
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-red-950/80 text-red-300 border border-red-700/60">
          <ShieldAlert className="w-3 h-3 text-red-400" />
          <span>CRITICAL</span>
        </span>
      );
    }

    if (event.severity === "HIGH") {
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-amber-950/80 text-amber-300 border border-amber-700/60">
          <AlertTriangle className="w-3 h-3 text-amber-400" />
          <span>SUSPICIOUS</span>
        </span>
      );
    }

    return (
      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-emerald-950/60 text-emerald-400 border border-emerald-800/50">
        <CheckCircle className="w-3 h-3 text-emerald-400" />
        <span>SUCCESS</span>
      </span>
    );
  };

  const formatTarget = (event: SyntheticEvent) => {
    if (event.metadata?.target) {
      return event.metadata.target;
    }
    const parts = event.resource.split(":::");
    if (parts.length > 1) {
      return parts[1];
    }
    return event.resource;
  };

  return (
    <div className="border border-slate-800 bg-[#0f172a]/80 backdrop-blur rounded-xl overflow-hidden flex flex-col h-[380px]">
      {/* Stream Header */}
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between bg-slate-900/60">
        <div className="flex items-center space-x-2">
          <Activity className="w-4 h-4 text-cyan-400" />
          <h2 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider">
            Live CloudTrail Audit Event Stream
          </h2>
          <span className="text-[10px] font-mono text-cyan-400 bg-cyan-950/80 border border-cyan-800/60 px-1.5 py-0.5 rounded">
            {events.length} EVENTS
          </span>
        </div>

        {isSimulating && (
          <div className="flex items-center space-x-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-500"></span>
            </span>
            <span className="text-[11px] font-mono text-cyan-400">INGESTING TELEMETRY</span>
          </div>
        )}
      </div>

      {/* Stream Table */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto font-mono text-xs">
        {events.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-2 p-6">
            <Activity className="w-8 h-8 text-slate-700 animate-pulse" />
            <p className="text-xs">Event pipeline idle. Click &quot;START SIMULATION&quot; to begin external attack flow.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/60">
            {events.map((event, idx) => {
              const timeStr = event.timestamp.split("T")[1]?.slice(0, 8) || event.timestamp;
              const isPostContainmentDenied = event.metadata?.reason === "identity_disabled";
              const targetStr = formatTarget(event);

              return (
                <div
                  key={event.event_id || idx}
                  className={`px-4 py-2.5 flex items-center justify-between transition-colors animate-fade-in ${
                    isPostContainmentDenied
                      ? "bg-red-950/30 border-l-2 border-red-500"
                      : "hover:bg-slate-800/40"
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <span className="text-slate-500 text-[10px] shrink-0 font-mono">{timeStr}</span>
                    
                    {/* Event ID */}
                    <span className="text-[10px] text-cyan-400/80 bg-slate-900 border border-slate-800/80 px-1.5 py-0.5 rounded shrink-0 hidden sm:inline">
                      {event.event_id || `evt-${idx}`}
                    </span>

                    {/* Operation */}
                    <span className={`font-semibold truncate ${
                      event.metadata?.result === "DENIED" ? "text-amber-300" : "text-slate-200"
                    }`}>
                      {event.event_type}
                    </span>

                    {/* Identity */}
                    <span className="text-slate-300 text-[11px] bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded truncate">
                      {event.actor}
                    </span>

                    {/* Service */}
                    <span className="text-cyan-400 text-[11px] uppercase shrink-0">
                      {event.cloud_service}
                    </span>

                    {/* Target / Resource */}
                    {targetStr && (
                      <span className="text-slate-400 text-[11px] hidden md:inline truncate max-w-[200px]" title={event.resource}>
                        {targetStr}
                      </span>
                    )}
                  </div>

                  <div className="shrink-0 ml-3">
                    {getResultBadge(event)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
