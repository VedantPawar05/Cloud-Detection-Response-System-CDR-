'use client';

import React, { useState } from 'react';
import { useCloud } from '@/context/CloudContext';
import { KeyRound, ShieldAlert, AlertCircle, RefreshCw } from 'lucide-react';

export function CredentialsView() {
  const { cloudState, revokeCredential, refreshState } = useCloud();
  const [revokingId, setRevokingId] = useState<string | null>(null);

  if (!cloudState) return null;

  const handleRevoke = async (credId: string) => {
    if (!confirm(`Revoke synthetic access key ${credId}?`)) return;
    try {
      setRevokingId(credId);
      await revokeCredential(credId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to revoke';
      alert(`Error: ${msg}`);
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center space-x-2">
          <h1 className="text-lg font-bold text-white tracking-tight">Simulated Access Credentials</h1>
          <span className="px-2 py-0.5 text-xs font-semibold rounded bg-amber-500/10 text-amber-400 border border-amber-500/30">
            SIMULATED IDENTIFIERS ONLY
          </span>
        </div>
        <p className="text-xs text-slate-400 mt-1">
          Synthetic access keys mapped to cloud identities for API and CLI authorization testing.
        </p>
      </div>

      <div className="bg-[#131b2e] border border-slate-800 rounded-lg overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#182238] border-b border-slate-800 text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Credential ID</th>
                <th className="py-3 px-4">Identity Owner</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Created Date</th>
                <th className="py-3 px-4">Last Used</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
              {cloudState.credentials.map((cred) => {
                const isRevoked = cred.status === 'REVOKED';
                return (
                  <tr key={cred.credential_id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3 px-4 font-bold text-amber-300">
                      <div className="flex items-center space-x-2">
                        <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                        <span>{cred.credential_id}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-slate-200 font-sans font-medium">
                      {cred.identity_id}
                    </td>

                    <td className="py-3 px-4 text-slate-400 font-sans">{cred.type}</td>

                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                          isRevoked
                            ? 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                            : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                        }`}
                      >
                        {cred.status}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-slate-400 font-sans">
                      {new Date(cred.created_at).toLocaleDateString()}
                    </td>

                    <td className="py-3 px-4 text-slate-400 font-sans">
                      {cred.last_used === 'Never' ? 'Never' : new Date(cred.last_used).toLocaleTimeString()}
                    </td>

                    <td className="py-3 px-4 text-right font-sans">
                      {!isRevoked ? (
                        <button
                          onClick={() => handleRevoke(cred.credential_id)}
                          disabled={revokingId === cred.credential_id}
                          className="px-2.5 py-1 bg-rose-950/60 hover:bg-rose-900 border border-rose-800/70 text-rose-300 rounded text-[11px] font-medium transition"
                        >
                          {revokingId === cred.credential_id ? 'Revoking...' : 'Revoke Key'}
                        </button>
                      ) : (
                        <span className="text-slate-600 text-[11px] italic">Revoked</span>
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
