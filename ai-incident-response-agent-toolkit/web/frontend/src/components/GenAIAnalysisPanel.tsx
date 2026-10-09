"use client";

import React from "react";
import { Cpu, CheckCircle2, RotateCcw, ShieldCheck, Lock, Bot } from "lucide-react";
import { GenAIAnalysis } from "@/types";

interface GenAIAnalysisPanelProps {
  analysis: GenAIAnalysis | null;
  narrative: string | null;
  status: string;
}

export function GenAIAnalysisPanel({
  analysis,
  narrative,
  status,
}: GenAIAnalysisPanelProps) {
  const isInvestigating = status === "investigating";
  const isComplete = Boolean(narrative && narrative.length > 0 && !isInvestigating);

  return (
    <div className="border border-indigo-500/30 bg-[#0d1326]/90 backdrop-blur rounded-xl p-5 shadow-[0_0_25px_rgba(99,102,241,0.08)]">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-indigo-500/20 gap-3">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-950/80 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
            <Bot className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-indigo-400 bg-indigo-950/60 border border-indigo-800/50 px-2 py-0.5 rounded">
                LOCAL GENERATIVE AI
              </span>
              <span className="text-xs font-semibold text-slate-200">
                Autonomous Incident Investigation
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Forensic analysis powered by local qwen2.5:1.5b via Ollama
            </p>
          </div>
        </div>

        {/* Model Meta Tags */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <div className="bg-slate-900/90 border border-slate-800 px-2.5 py-1 rounded text-slate-300 flex items-center space-x-1.5">
            <Cpu className="w-3.5 h-3.5 text-indigo-400" />
            <span className="text-slate-400">Model:</span>
            <span className="text-indigo-300 font-semibold">{analysis?.model_name || "qwen2.5:1.5b"}</span>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 px-2.5 py-1 rounded text-slate-300 flex items-center space-x-1.5 hidden md:flex">
            <Lock className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-emerald-400 font-medium">OFFLINE / NO CLOUD LLM</span>
          </div>

          <div>
            {isInvestigating ? (
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded bg-indigo-950 text-indigo-300 border border-indigo-700/60 animate-pulse">
                <RotateCcw className="w-3 h-3 animate-spin" />
                <span>INVESTIGATING</span>
              </span>
            ) : isComplete ? (
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded bg-emerald-950/80 text-emerald-400 border border-emerald-700/60">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                <span>INVESTIGATION COMPLETE</span>
              </span>
            ) : (
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded bg-slate-800 text-slate-400 border border-slate-700">
                <span>PENDING</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="mt-4">
        {isInvestigating ? (
          <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-indigo-950/60 border border-indigo-500/40 flex items-center justify-center text-indigo-400 animate-spin">
              <RotateCcw className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-200">
                Local LLM (qwen2.5:1.5b) Performing Forensic Reconstruction...
              </p>
              <p className="text-xs font-mono text-slate-500 mt-1 max-w-md">
                Analyzing authentic CloudTrail audit events, assessing credential abuse killchain, evaluating data access scope, and formulating containment actions.
              </p>
            </div>
          </div>
        ) : narrative ? (
          <div className="space-y-4">
            <div className="bg-slate-950/70 border border-slate-800/80 rounded-lg p-4 font-mono text-xs text-slate-200 whitespace-pre-wrap leading-relaxed max-h-[380px] overflow-y-auto">
              {narrative}
            </div>

            {/* AI Execution Details */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] font-mono text-slate-500 border-t border-slate-800/60">
              <div className="flex items-center space-x-4">
                <span>Runtime: <strong className="text-slate-300">Ollama / Local</strong></span>
                <span>Model: <strong className="text-indigo-400">qwen2.5:1.5b</strong></span>
              </div>
              <div className="flex items-center space-x-1 text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>100% Local Inference · Zero Cloud LLM Egress</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-xs font-mono text-slate-500">
            Local GenAI investigation will initiate automatically once attack events are detected and correlated.
          </div>
        )}
      </div>
    </div>
  );
}
