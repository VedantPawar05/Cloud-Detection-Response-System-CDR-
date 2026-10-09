"use client";

import React from "react";
import { SyntheticEvent } from "@/types";
import { ShieldAlert, AlertTriangle, Eye, Ban } from "lucide-react";

interface CorrelatedEventsTableProps {
  events: SyntheticEvent[];
}

export function CorrelatedEventsTable({ events }: CorrelatedEventsTableProps) {
  if (!events || events.length === 0) {
    return (
      <div className="p-6 text-center text-xs font-mono text-slate-500">
        No correlated events available.
      </div>
    );
  }

  const getSeverityBadge = (event: SyntheticEvent) => {
    if (event.metadata?.blocked) {
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-red-950 text-red-400 border border-red-800">
          <Ban className="w-3 h-3 text-red-400" />
          <span>BLOCKED</span>
        </span>
      );
    }
    switch (event.severity) {
      case "CRITICAL":
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-red-950 text-red-300 border border-red-700">
            <ShieldAlert className="w-3 h-3 text-red-400" />
            <span>CRITICAL</span>
          </span>
        );
      case "HIGH":
      case "MEDIUM":
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-950 text-amber-300 border border-amber-700">
            <AlertTriangle className="w-3 h-3 text-amber-400" />
            <span>{event.severity}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-slate-800 text-slate-400 border border-slate-700">
            <Eye className="w-3 h-3 text-slate-400" />
            <span>OBSERVED</span>
          </span>
        );
    }
  };

  return (
    <div className="border border-slate-800 bg-slate-900/40 rounded-lg overflow-x-auto">
      <table className="w-full text-left text-xs font-mono">
        <thead className="bg-slate-900/90 border-b border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider">
          <tr>
            <th className="px-4 py-2.5">Time</th>
            <th className="px-4 py-2.5">Event Type</th>
            <th className="px-4 py-2.5">Identity (Actor)</th>
            <th className="px-4 py-2.5">Cloud Service</th>
            <th className="px-4 py-2.5">Action</th>
            <th className="px-4 py-2.5">Target Resource</th>
            <th className="px-4 py-2.5">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/60 text-slate-300">
          {events.map((event, idx) => {
            const time = event.timestamp.split("T")[1]?.slice(0, 8) || event.timestamp;
            return (
              <tr key={event.event_id || idx} className="hover:bg-slate-800/30 transition">
                <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{time}</td>
                <td className="px-4 py-2.5 font-semibold text-slate-100 whitespace-nowrap">
                  {event.event_type}
                </td>
                <td className="px-4 py-2.5 text-slate-300 whitespace-nowrap">
                  <span className="bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800">
                    {event.actor}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-cyan-400 whitespace-nowrap">
                  {event.cloud_service}
                </td>
                <td className="px-4 py-2.5 text-slate-300 whitespace-nowrap">
                  {event.action}
                </td>
                <td className="px-4 py-2.5 text-slate-400 max-w-xs truncate" title={event.resource}>
                  {event.resource}
                </td>
                <td className="px-4 py-2.5 whitespace-nowrap">
                  {getSeverityBadge(event)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
