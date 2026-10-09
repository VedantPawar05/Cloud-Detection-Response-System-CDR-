'use client';

import React, { useState } from 'react';
import { useCloud } from '@/context/CloudContext';
import { Radio, ShieldAlert, Monitor, Globe } from 'lucide-react';

export function SessionsView() {
  const { cloudState, terminateSession, activeSession } = useCloud();
  const [terminatingId, setTerminatingId] = useState<string | null>(null);

  if (!cloudState) return null;

  const handleTerminate = async (sessionId: string) => {
    if (!confirm(`Terminate active session ${sessionId}?`)) return;
    try {
      setTerminatingId(sessionId);
      await terminateSession(sessionId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to terminate session';
      alert(`Error: ${msg}`);
    } finally {
      setTerminatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center space-x-2">
          <h1 className="text-lg font-bold text-white tracking-tight">Active & Historical Sessions</h1>
          <span className="px-2 py-0.5 text-xs font-semibold rounded bg-slate-800 text-slate-300 border border-slate-700">
            {cloudState.sessions.length} Total Sessions
          </span>
        </div>
        <p className="text-xs text-slate-400 mt-1">
          Stateful sessions initiated via ConsoleLogin or STS AssumeRole with simulated source IP addresses.
        </p>
      </div>

      <div className="bg-[#131b2e] border border-slate-800 rounded-lg overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#182238] border-b border-slate-800 text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Session ID</th>
                <th className="py-3 px-4">Identity</th>
                <th className="py-3 px-4">Active Role</th>
                <th className="py-3 px-4">Source IP</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Created</th>
                <th className="py-3 px-4">Last Activity</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
              {cloudState.sessions.map((sess) => {
                const isTerminated = sess.status === 'TERMINATED';
                const isCurrent = activeSession?.session_id === sess.session_id;

                return (
                  <tr
                    key={sess.session_id}
                    className={`hover:bg-slate-800/40 transition ${isCurrent ? 'bg-amber-500/5' : ''}`}
                  >
                    <td className="py-3 px-4 font-bold text-slate-200">
                      <div className="flex items-center space-x-2">
                        <Radio className={`w-3.5 h-3.5 ${isTerminated ? 'text-slate-500' : 'text-emerald-400'}`} />
                        <span>{sess.session_id}</span>
                        {isCurrent && (
                          <span className="px-1.5 py-0.2 text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded font-sans">
                            CURRENT
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-slate-200 font-sans font-medium">
                      {sess.identity_id}
                    </td>

                    <td className="py-3 px-4 text-amber-400">{sess.role}</td>

                    <td className="py-3 px-4 text-sky-400">
                      <div className="flex items-center space-x-1">
                        <Globe className="w-3 h-3 text-slate-500" />
                        <span>{sess.source_ip}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                          isTerminated
                            ? 'bg-slate-800 text-slate-400 border border-slate-700'
                            : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                        }`}
                      >
                        {sess.status}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-slate-400 font-sans">
                      {new Date(sess.created_at).toLocaleTimeString()}
                    </td>

                    <td className="py-3 px-4 text-slate-400 font-sans">
                      {new Date(sess.last_activity).toLocaleTimeString()}
                    </td>

                    <td className="py-3 px-4 text-right font-sans">
                      {!isTerminated ? (
                        <button
                          onClick={() => handleTerminate(sess.session_id)}
                          disabled={terminatingId === sess.session_id}
                          className="px-2.5 py-1 bg-rose-950/60 hover:bg-rose-900 border border-rose-800/70 text-rose-300 rounded text-[11px] font-medium transition"
                        >
                          {terminatingId === sess.session_id ? 'Terminating...' : 'Terminate'}
                        </button>
                      ) : (
                        <span className="text-slate-600 text-[11px] italic">Terminated</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
