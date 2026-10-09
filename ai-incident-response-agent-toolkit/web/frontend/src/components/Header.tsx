"use client";

import React from "react";
import { Play, RotateCcw, Shield, Cpu, Activity, Cloud, CloudOff, AlertCircle } from "lucide-react";

interface HeaderProps {
  status: string;
  stepMessage: string;
  onStartSimulation: (fast: boolean, skipAi: boolean) => void;
  isSimulating: boolean;
  ollamaAvailable: boolean;
  ollamaModel: string;
  cloudAvailable: boolean;
  cloudUrl: string;
}

export function Header({
  status,
  stepMessage,
  onStartSimulation,
  isSimulating,
  ollamaAvailable,
  ollamaModel,
  cloudAvailable,
  cloudUrl,
}: HeaderProps) {
  const [speed, setSpeed] = React.useState<"fast" | "normal">("fast");

  return (
    <header className="border-b border-slate-800 bg-[#0c1220]/90 backdrop-blur sticky top-0 z-40 px-6 py-4">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        {/* Left: Project Brand */}
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-cyan-950/60 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.15)]">
            <Shield className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-xs font-bold uppercase tracking-widest text-cyan-400 bg-cyan-950/50 border border-cyan-800/40 px-2 py-0.5 rounded">
                CDR SYSTEM
              </span>
              <h1 className="text-lg font-semibold text-slate-100 tracking-tight">
                Cloud Detection & Response
              </h1>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              AI-Assisted Incident Investigation & Correlation Engine
            </p>
          </div>
        </div>

        {/* Center: Live Status & System Connections Banner */}
        <div className="flex flex-wrap items-center gap-3 bg-slate-900/60 border border-slate-800/80 px-3.5 py-2 rounded-lg">
          {/* CDR Backend Status */}
          <div className="flex items-center space-x-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="text-[11px] font-mono font-semibold text-slate-300">CDR ONLINE</span>
          </div>

          <div className="h-3.5 w-px bg-slate-800 hidden sm:block" />

          {/* Simulated Cloud Connection */}
          <div className="flex items-center space-x-1.5 text-[11px] font-mono">
            {cloudAvailable ? (
              <>
                <Cloud className="w-3.5 h-3.5 text-cyan-400" />
                <span className="text-slate-400">CLOUD:</span>
                <span className="text-emerald-400 font-semibold">CONNECTED</span>
              </>
            ) : (
              <>
                <CloudOff className="w-3.5 h-3.5 text-red-400" />
                <span className="text-slate-400">CLOUD:</span>
                <span className="text-red-400 font-semibold">OFFLINE</span>
              </>
            )}
          </div>

          <div className="h-3.5 w-px bg-slate-800 hidden sm:block" />

          {/* Local LLM (Ollama) */}
          <div className="flex items-center space-x-1.5 text-[11px] font-mono">
            <Cpu className="w-3.5 h-3.5 text-indigo-400" />
            <span className="text-slate-400">LLM:</span>
            {ollamaAvailable ? (
              <span className="text-indigo-300 font-medium">
                {ollamaModel} (Local)
              </span>
            ) : (
              <span className="text-amber-400 font-medium">Ollama Offline</span>
            )}
          </div>
        </div>

        {/* Right: Simulation Controls */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-md p-0.5 text-xs font-mono">
            <button
              onClick={() => setSpeed("fast")}
              className={`px-2.5 py-1 rounded transition ${
                speed === "fast"
                  ? "bg-cyan-950 text-cyan-300 border border-cyan-800/50"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Fast (0.2s)
            </button>
            <button
              onClick={() => setSpeed("normal")}
              className={`px-2.5 py-1 rounded transition ${
                speed === "normal"
                  ? "bg-cyan-950 text-cyan-300 border border-cyan-800/50"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Real-time (0.8s)
            </button>
          </div>

          <button
            onClick={() => onStartSimulation(speed === "fast", false)}
            disabled={isSimulating}
            id="start-simulation-btn"
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition shadow-lg ${
              isSimulating
                ? "bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700"
                : "bg-cyan-600 hover:bg-cyan-500 text-white border border-cyan-400/30 shadow-cyan-950/50 hover:shadow-cyan-900/40"
            }`}
          >
            {isSimulating ? (
              <>
                <RotateCcw className="w-4 h-4 animate-spin text-cyan-400" />
                <span>Simulating...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>START SIMULATION</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Real-time Subheader / Live Status Banner */}
      {status !== "idle" && (
        <div className="max-w-7xl mx-auto mt-3 pt-3 border-t border-slate-800/60 flex items-center justify-between text-xs font-mono">
          <div className="flex items-center space-x-2 text-slate-300">
            <Activity className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
            <span className="text-cyan-400 font-semibold uppercase">{status}</span>
            <span className="text-slate-500">|</span>
            <span className="text-slate-300">{stepMessage}</span>
          </div>
          <span className="text-slate-500 text-[11px]">Pipeline: External Simulated AWS Cloud (:9000)</span>
        </div>
      )}
    </header>
  );
}
