'use client';

import React, { useState } from 'react';
import { useCloud } from '@/context/CloudContext';
import {
  ShieldAlert,
  ShieldCheck,
  Ban,
  KeyRound,
  Radio,
  Users,
  AlertTriangle,
  Play,
  CheckCircle2,
  Lock,
  RotateCcw,
} from 'lucide-react';

export function SecurityView() {
  const {
    cloudState,
    disableUser,
    revokeCredential,
    terminateSession,
    blockUserAccess,
    resetState,
  } = useCloud();

  const [targetIdentity, setTargetIdentity] = useState<string>('test-attacker');
  const [targetCredId, setTargetCredId] = useState<string>('SIM-ACCESS-004');
  const [targetSessionId, setTargetSessionId] = useState<string>('');
  const [actionStatus, setActionStatus] = useState<{
    message: string;
    type: 'success' | 'error';
    auditId?: string;
  } | null>(null);
  const [executing, setExecuting] = useState(false);

  if (!cloudState) return null;

  const { overview, audit_events } = cloudState;
  const deniedEvents = audit_events.filter((e) => e.result === 'DENIED');

  const handleExecuteBlock = async () => {
    try {
      setExecuting(true);
      const res = await blockUserAccess(targetIdentity);
      setActionStatus({
        type: 'success',
        message: `Containment applied to ${targetIdentity}: User status -> DISABLED, credentials revoked, sessions terminated.`,
        auditId: res.audit_event_id || undefined,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Containment execution failed';
      setActionStatus({
        type: 'error',
        message: msg,
      });
    } finally {
      setExecuting(false);
    }
  };

  const handleExecuteDisable = async () => {
    try {
      setExecuting(true);
      const res = await disableUser(targetIdentity);
      setActionStatus({
        type: 'success',
        message: `User ${targetIdentity} disabled in backend state.`,
        auditId: res.audit_event_id || undefined,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Action failed';
      setActionStatus({
        type: 'error',
        message: msg,
      });
    } finally {
      setExecuting(false);
    }
  };

  const handleExecuteRevoke = async () => {
    try {
      setExecuting(true);
      const res = await revokeCredential(targetCredId);
      setActionStatus({
        type: 'success',
        message: `Credential ${targetCredId} revoked.`,
        auditId: res.audit_event_id || undefined,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Action failed';
      setActionStatus({
        type: 'error',
        message: msg,
      });
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#131b2e] border border-slate-800 rounded-lg p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <ShieldAlert className="w-5 h-5 text-amber-400" />
              <h1 className="text-lg font-bold text-white tracking-tight">
                Security Posture & Containment Hub
              </h1>
              <span className="px-2 py-0.5 text-xs font-semibold rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                CDR INTEGRATION READY
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Administrative state mutation console. Simulates rapid containment actions that the future
              Cloud Detection & Response (CDR) engine will execute via REST APIs.
            </p>
          </div>

          <button
            onClick={() => {
              if (confirm('Reset entire cloud laboratory state back to default seed?')) {
                resetState();
                setActionStatus({
                  type: 'success',
                  message: 'Simulated cloud state reset to initial seed values.',
                });
              }
            }}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded text-xs font-medium transition flex items-center space-x-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5 text-rose-400" />
            <span>Reset Laboratory</span>
          </button>
        </div>
      </div>

      {/* Security Posture Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#131b2e] border border-slate-800 p-4 rounded-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Users Status</span>
            <Users className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline space-x-3">
            <span className="text-2xl font-bold text-emerald-400">{overview.active_users}</span>
            <span className="text-xs text-slate-500 font-medium">Active</span>
            <span className="text-slate-600">/</span>
            <span className="text-2xl font-bold text-rose-400">{overview.disabled_users}</span>
            <span className="text-xs text-slate-500 font-medium">Disabled</span>
          </div>
        </div>

        <div className="bg-[#131b2e] border border-slate-800 p-4 rounded-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Credentials Posture</span>
            <KeyRound className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="mt-2 flex items-baseline space-x-3">
            <span className="text-2xl font-bold text-emerald-400">{overview.active_credentials}</span>
            <span className="text-xs text-slate-500 font-medium">Active</span>
            <span className="text-slate-600">/</span>
            <span className="text-2xl font-bold text-rose-400">{overview.revoked_credentials}</span>
            <span className="text-xs text-slate-500 font-medium">Revoked</span>
          </div>
        </div>

        <div className="bg-[#131b2e] border border-slate-800 p-4 rounded-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Active Sessions</span>
            <Radio className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline space-x-3">
            <span className="text-2xl font-bold text-emerald-400">{overview.active_sessions}</span>
            <span className="text-xs text-slate-500 font-medium">Live</span>
            <span className="text-slate-600">/</span>
            <span className="text-2xl font-bold text-slate-400">{overview.terminated_sessions}</span>
            <span className="text-xs text-slate-500 font-medium">Terminated</span>
          </div>
        </div>

        <div className="bg-[#131b2e] border border-slate-800 p-4 rounded-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Security Access Denials</span>
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          </div>
          <div className="mt-2 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-rose-400">{deniedEvents.length}</span>
            <span className="text-xs text-slate-500 font-medium">Recorded Denials</span>
          </div>
        </div>
      </div>

      {/* Live Containment Action Triggers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Containment Execution Panel */}
        <div className="bg-[#131b2e] border border-slate-800 rounded-lg p-5 space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-800 pb-3">
            <Lock className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-white">Trigger Simulated Containment</h2>
          </div>

          {/* Action Result Notification */}
          {actionStatus && (
            <div
              className={`p-3 rounded-lg text-xs flex items-start space-x-2 font-mono ${
                actionStatus.type === 'success'
                  ? 'bg-emerald-950/60 border border-emerald-800 text-emerald-300'
                  : 'bg-rose-950/60 border border-rose-800 text-rose-300'
              }`}
            >
              {actionStatus.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              )}
              <div>
                <p>{actionStatus.message}</p>
                {actionStatus.auditId && (
                  <p className="text-[10px] text-emerald-400/80 mt-1">
                    Audit Event: {actionStatus.auditId}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* 1. Full CDR Block */}
          <div className="p-3.5 bg-slate-900/80 border border-slate-800 rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">
                1. Full Threat Containment Block (Recommended for CDR)
              </span>
              <span className="text-[10px] text-amber-400 font-mono bg-amber-950/60 px-1.5 py-0.5 rounded border border-amber-800/40">
                POST /api/security/block-user-access
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Disables identity, revokes all active credentials, terminates active sessions, and records containment event.
            </p>

            <div className="flex items-center space-x-2">
              <select
                value={targetIdentity}
                onChange={(e) => setTargetIdentity(e.target.value)}
                className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded px-2.5 py-1.5 focus:outline-none flex-1 font-mono"
              >
                {cloudState.users.map((u) => (
                  <option key={u.user_id} value={u.username}>
                    {u.username} ({u.status})
                  </option>
                ))}
              </select>

              <button
                onClick={handleExecuteBlock}
                disabled={executing}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded text-xs transition shadow-sm flex items-center space-x-1"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>Execute Block</span>
              </button>
            </div>
          </div>

          {/* 2. Granular Credential Revoke */}
          <div className="p-3.5 bg-slate-900/80 border border-slate-800 rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">2. Revoke Specific Access Key</span>
              <span className="text-[10px] text-slate-400 font-mono">
                POST /api/security/revoke-credential
              </span>
            </div>

            <div className="flex items-center space-x-2">
              <select
                value={targetCredId}
                onChange={(e) => setTargetCredId(e.target.value)}
                className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded px-2.5 py-1.5 focus:outline-none flex-1 font-mono"
              >
                {cloudState.credentials.map((c) => (
                  <option key={c.credential_id} value={c.credential_id}>
                    {c.credential_id} ({c.identity_id} - {c.status})
                  </option>
                ))}
              </select>

              <button
                onClick={handleExecuteRevoke}
                disabled={executing}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-medium rounded text-xs transition"
              >
                Revoke Key
              </button>
            </div>
          </div>
        </div>

        {/* Verification & Lifecycle Walkthrough */}
        <div className="bg-[#131b2e] border border-slate-800 rounded-lg p-5 space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-800 pb-3">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-white">CDR Statefulness Test Flow</h2>
          </div>

          <div className="space-y-3 text-xs text-slate-300">
            <div className="p-3 bg-slate-900/90 rounded border border-slate-800 space-y-1">
              <div className="font-semibold text-amber-300">Step 1: Verify Initial Access</div>
              <p className="text-slate-400 text-[11px]">
                Switch active identity to <span className="font-mono text-slate-200">test-attacker</span> in the top navigation.
                Open <span className="font-mono text-slate-200">finance-data</span> & fetch <span className="font-mono text-slate-200">financial_report.pdf</span>.
                Access is <span className="text-emerald-400 font-semibold">GRANTED (200 OK)</span>.
              </p>
            </div>

            <div className="p-3 bg-slate-900/90 rounded border border-slate-800 space-y-1">
              <div className="font-semibold text-amber-300">Step 2: Apply Containment</div>
              <p className="text-slate-400 text-[11px]">
                Trigger <span className="font-mono text-rose-300 font-semibold">Execute Block</span> on <span className="font-mono text-slate-200">test-attacker</span>.
                Notice status flips to <span className="text-rose-400 font-bold font-mono">DISABLED</span> across top bar, IAM users table, and details modal.
              </p>
            </div>

            <div className="p-3 bg-slate-900/90 rounded border border-slate-800 space-y-1">
              <div className="font-semibold text-amber-300">Step 3: Verify Denial & Audit</div>
              <p className="text-slate-400 text-[11px]">
                Try accessing <span className="font-mono text-slate-200">financial_report.pdf</span> again.
                Access is rejected with <span className="text-rose-400 font-bold font-mono">403 ACCESS DENIED (identity_disabled)</span> and logged to CloudTrail.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
