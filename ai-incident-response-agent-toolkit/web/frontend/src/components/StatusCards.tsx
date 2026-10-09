"use client";

import React from "react";
import { AlertOctagon, CheckCircle2, ShieldAlert, Cpu } from "lucide-react";

interface StatusCardsProps {
  activeIncidents: number;
  critical: number;
  investigated: number;
  contained: number;
}

export function StatusCards({
  activeIncidents,
  critical,
  investigated,
  contained,
}: StatusCardsProps) {
  const cards = [
    {
      title: "ACTIVE INCIDENTS",
      value: activeIncidents,
      icon: AlertOctagon,
      textColor: activeIncidents > 0 ? "text-amber-400" : "text-slate-400",
      borderColor: activeIncidents > 0 ? "border-amber-500/30" : "border-slate-800",
      bgGlow: activeIncidents > 0 ? "bg-amber-950/20" : "bg-slate-900/40",
      badge: activeIncidents > 0 ? "UNDER MONITORING" : "CLEAR",
    },
    {
      title: "CRITICAL SEVERITY",
      value: critical,
      icon: ShieldAlert,
      textColor: critical > 0 ? "text-red-400" : "text-slate-400",
      borderColor: critical > 0 ? "border-red-500/30" : "border-slate-800",
      bgGlow: critical > 0 ? "bg-red-950/20" : "bg-slate-900/40",
      badge: critical > 0 ? "IMMEDIATE ATTENTION" : "NONE",
    },
    {
      title: "AI INVESTIGATED",
      value: investigated,
      icon: Cpu,
      textColor: investigated > 0 ? "text-indigo-400" : "text-slate-400",
      borderColor: investigated > 0 ? "border-indigo-500/30" : "border-slate-800",
      bgGlow: investigated > 0 ? "bg-indigo-950/20" : "bg-slate-900/40",
      badge: investigated > 0 ? "LOCAL LLM COMPLETE" : "IDLE",
    },
    {
      title: "CONTAINED",
      value: contained,
      icon: CheckCircle2,
      textColor: contained > 0 ? "text-emerald-400" : "text-slate-400",
      borderColor: contained > 0 ? "border-emerald-500/30" : "border-slate-800",
      bgGlow: contained > 0 ? "bg-emerald-950/20" : "bg-slate-900/40",
      badge: contained > 0 ? "ACCESS BLOCKED" : "PENDING",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card, idx) => {
        const Icon = card.icon;
        return (
          <div
            key={idx}
            className={`border rounded-xl p-4 transition-all duration-200 ${card.borderColor} ${card.bgGlow} bg-[#0f172a]/70 backdrop-blur`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-medium text-slate-400 uppercase tracking-wider">
                {card.title}
              </span>
              <Icon className={`w-4 h-4 ${card.textColor}`} />
            </div>

            <div className="mt-3 flex items-baseline justify-between">
              <span className={`text-3xl font-mono font-bold tracking-tight ${card.textColor}`}>
                {card.value}
              </span>
              <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wide bg-slate-800/80 px-2 py-0.5 rounded">
                {card.badge}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
