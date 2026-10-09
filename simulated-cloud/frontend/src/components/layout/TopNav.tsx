'use client';

import React from 'react';
import { useCloud } from '@/context/CloudContext';
import {
  ShieldAlert,
  UserCheck,
  RefreshCw,
  Server,
  Globe,
  Lock,
  ChevronDown,
  RotateCcw,
} from 'lucide-react';

export function TopNav() {
  const { cloudState, currentIdentity, activeSession, switchIdentity, resetState, refreshState, loading } =
    useCloud();

  const users = cloudState?.users || [];
  const currentUserObj = users.find((u) => u.username === currentIdentity);
  const isCurrentUserDisabled = currentUserObj?.status === 'DISABLED';

  return (
    <header className="h-14 bg-[#161e2e] border-b border-[#2d3748] flex items-center justify-between px-4 sticky top-0 z-40 text-slate-200">
      {/* Brand & Simulated Badge */}
      <div className="flex items-center space-x-3">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded bg-gradient-to-tr from-amber-500 to-orange-600 flex items-center justify-center font-bold text-white shadow-md text-sm tracking-wider">
            CL
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-semibold text-sm tracking-tight text-white">CloudLab Console</span>
              <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                SIMULATED AWS LAB
              </span>
            </div>
          </div>
        </div>

        {/* Org & Account Metadata */}
        <div className="hidden lg:flex items-center space-x-3 ml-6 pl-4 border-l border-slate-700/60 text-xs text-slate-400">
          <div className="flex items-center space-x-1.5">
            <Server className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-slate-300 font-medium">AcmeCloud Labs</span>
          </div>
          <span className="text-slate-600">•</span>
          <div className="flex items-center space-x-1 font-mono text-[11px] text-slate-300 bg-slate-800/80 px-2 py-0.5 rounded border border-slate-700">
            <span>Acc:</span>
            <span className="text-amber-400 font-semibold">123456789012</span>
          </div>
          <span className="text-slate-600">•</span>
          <div className="flex items-center space-x-1.5 text-slate-300">
            <Globe className="w-3.5 h-3.5 text-sky-400" />
            <span>ap-south-1 (Mumbai)</span>
          </div>
        </div>
      </div>

      {/* Right Controls: Active Identity Switcher, Reset, Refresh */}
      <div className="flex items-center space-x-3 text-xs">
        {/* State Status Badge */}
        <div className="hidden sm:flex items-center space-x-1.5 bg-emerald-950/50 border border-emerald-800/50 text-emerald-400 px-2.5 py-1 rounded text-[11px]">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>Authoritative Cloud State</span>
        </div>

        {/* Identity Switcher Dropdown */}
        <div className="relative flex items-center bg-[#1e293b] rounded border border-slate-700 px-2 py-1 space-x-2">
          <div className="flex items-center space-x-1.5">
            <UserCheck className={`w-3.5 h-3.5 ${isCurrentUserDisabled ? 'text-rose-400' : 'text-emerald-400'}`} />
            <span className="text-slate-400">Active Identity:</span>
          </div>
          <select
            value={currentIdentity}
            onChange={(e) => switchIdentity(e.target.value)}
            className="bg-transparent text-white font-medium text-xs focus:outline-none cursor-pointer pr-1"
          >
            {users.map((u) => (
              <option key={u.user_id} value={u.username} className="bg-slate-900 text-slate-200">
                {u.username} ({u.roles[0] || 'no-role'}) {u.status === 'DISABLED' ? '[DISABLED]' : ''}
              </option>
            ))}
          </select>
          {isCurrentUserDisabled && (
            <span className="px-1.5 py-0.2 text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 rounded">
              DISABLED
            </span>
          )}
        </div>

        {/* Active Session Indicator */}
        {activeSession && (
          <div className="hidden md:flex items-center space-x-1.5 font-mono text-[11px] text-slate-400 bg-slate-900 px-2 py-1 rounded border border-slate-800">
            <Lock className="w-3 h-3 text-amber-400" />
            <span className="text-slate-200">{activeSession.session_id}</span>
          </div>
        )}

        {/* Manual Refresh */}
        <button
          onClick={() => refreshState()}
          disabled={loading}
          title="Refresh State from Backend"
          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition border border-slate-700"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-amber-400' : ''}`} />
        </button>

        {/* Reset State Button */}
        <button
          onClick={() => {
            if (confirm('Reset simulated cloud state back to seed values?')) {
              resetState();
            }
          }}
          title="Reset Cloud State to Defaults"
          className="flex items-center space-x-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-rose-950 hover:border-rose-700 text-slate-300 hover:text-rose-300 transition border border-slate-700 text-xs font-medium"
        >
          <RotateCcw className="w-3 h-3 text-rose-400" />
          <span className="hidden md:inline">Reset Lab</span>
        </button>
      </div>
    </header>
  );
}
