'use client';

import React, { useState, useEffect } from 'react';
import { IAMUser, Credential, Session, AuditEvent } from '@/types/cloud';
import { CloudApi } from '@/lib/api';
import { useCloud } from '@/context/CloudContext';
import {
  X,
  User,
  Shield,
  KeyRound,
  Radio,
  Activity,
  AlertTriangle,
  CheckCircle,
  Ban,
  Lock,
} from 'lucide-react';

interface UserDetailModalProps {
  username: string;
  onClose: () => void;
}

export function UserDetailModal({ username, onClose }: UserDetailModalProps) {
  const { disableUser, blockUserAccess, refreshState } = useCloud();
  const [data, setData] = useState<{
    user: IAMUser;
    effective_permissions: string[];
    credentials: Credential[];
    sessions: Session[];
    recent_activity: AuditEvent[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchDetail = async () => {
    try {
      setLoading(true);
      const res = await CloudApi.getUserDetail(username);
      setData(res);
    } catch (err) {
      console.error('Failed to fetch user details', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [username]);

  const handleDisable = async () => {
    if (!confirm(`Are you sure you want to DISABLE identity ${username}?`)) return;
    try {
      setActionLoading(true);
      await disableUser(username);
      await fetchDetail();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Action failed';
      alert(`Containment failed: ${msg}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleBlockAll = async () => {
    if (!confirm(`Trigger full CDR containment block on ${username}? (Disable user, revoke creds, kill sessions)`))
      return;
    try {
      setActionLoading(true);
      await blockUserAccess(username);
      await fetchDetail();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Action failed';
      alert(`Containment failed: ${msg}`);
    } finally {
      setActionLoading(false);
    }
  };

  if (!data && loading) {
    return (
      <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center z-50 p-4">
        <div className="bg-[#131b2e] border border-slate-700 rounded-lg p-6 max-w-md w-full text-center text-slate-300">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500 mx-auto mb-3"></div>
          <p className="text-xs font-mono">Fetching IAM Identity State...</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { user, effective_permissions, credentials, sessions, recent_activity } = data;
  const isDisabled = user.status === 'DISABLED';

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-[#131b2e] border border-slate-700 rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#1a233a] border-b border-slate-700/80 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className={`p-2 rounded-lg ${isDisabled ? 'bg-rose-500/10 text-rose-400' : 'bg-sky-500/10 text-sky-400'}`}>
              <User className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-bold text-white font-mono">{user.username}</h2>
                <span
                  className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                    isDisabled
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/50'
                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                  }`}
                >
                  {user.status}
                </span>
              </div>
              <p className="text-xs text-slate-400">{user.display_name} • {user.email}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1 text-xs">
          {/* Containment Actions Banner */}
          <div className={`p-4 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isDisabled
              ? 'bg-rose-950/40 border-rose-800/80 text-rose-200'
              : 'bg-slate-900 border-slate-800 text-slate-300'
          }`}>
            <div>
              <div className="font-semibold flex items-center space-x-1.5">
                {isDisabled ? <AlertTriangle className="w-4 h-4 text-rose-400" /> : <Lock className="w-4 h-4 text-amber-400" />}
                <span>Containment Status: {isDisabled ? 'CONTAINED / DISABLED' : 'ACTIVE IN CLOUD'}</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {isDisabled
                  ? 'All subsequent access attempts by this identity will be rejected with reason: identity_disabled'
                  : 'Identity has active permissions to perform simulated operations.'}
              </p>
            </div>

            <div className="flex items-center space-x-2">
              {!isDisabled && (
                <>
                  <button
                    onClick={handleDisable}
                    disabled={actionLoading}
                    className="px-3 py-1.5 bg-rose-900/80 hover:bg-rose-800 text-rose-200 border border-rose-700 font-medium rounded transition"
                  >
                    Disable User
                  </button>
                  <button
                    onClick={handleBlockAll}
                    disabled={actionLoading}
                    className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded transition shadow-sm"
                  >
                    Full Containment Block
                  </button>
                </>
              )}
            </div>
          </div>

          {/* User Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-900/70 p-3 rounded-lg border border-slate-800">
            <div>
              <div className="text-[10px] uppercase text-slate-500 font-semibold">User ID</div>
              <div className="font-mono text-slate-200 mt-0.5">{user.user_id}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-slate-500 font-semibold">Created Date</div>
              <div className="text-slate-300 mt-0.5">{new Date(user.created_at).toLocaleDateString()}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-slate-500 font-semibold">Last Login</div>
              <div className="text-slate-300 mt-0.5">
                {user.last_login === 'Never' ? 'Never' : new Date(user.last_login).toLocaleTimeString()}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-slate-500 font-semibold">Attached Roles</div>
              <div className="text-amber-400 font-mono mt-0.5">{user.roles.join(', ') || 'None'}</div>
            </div>
          </div>

          {/* Effective Permissions */}
          <div className="space-y-2">
            <div className="flex items-center space-x-2 text-slate-200 font-semibold">
              <Shield className="w-4 h-4 text-sky-400" />
              <span>Effective IAM Permissions</span>
            </div>
            <div className="flex flex-wrap gap-1.5 bg-slate-900/70 p-3 rounded-lg border border-slate-800">
              {effective_permissions.map((perm) => (
                <span
                  key={perm}
                  className="px-2 py-0.5 bg-slate-800 text-slate-300 font-mono text-[11px] rounded border border-slate-700"
                >
                  {perm}
                </span>
              ))}
            </div>
          </div>

          {/* Credentials and Active Sessions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Credentials */}
            <div className="space-y-2">
              <div className="flex items-center space-x-2 text-slate-200 font-semibold">
                <KeyRound className="w-4 h-4 text-indigo-400" />
                <span>Credentials ({credentials.length})</span>
              </div>
              <div className="space-y-1.5 bg-slate-900/70 p-3 rounded-lg border border-slate-800 max-h-36 overflow-y-auto">
                {credentials.length === 0 ? (
                  <span className="text-slate-500">No credentials</span>
                ) : (
                  credentials.map((c) => (
                    <div
                      key={c.credential_id}
                      className="flex items-center justify-between p-1.5 bg-slate-800/80 rounded border border-slate-700 font-mono text-[11px]"
                    >
                      <span className="text-slate-200">{c.credential_id}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded text-[10px] ${
                          c.status === 'ACTIVE'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Sessions */}
            <div className="space-y-2">
              <div className="flex items-center space-x-2 text-slate-200 font-semibold">
                <Radio className="w-4 h-4 text-emerald-400" />
                <span>Simulated Sessions ({sessions.length})</span>
              </div>
              <div className="space-y-1.5 bg-slate-900/70 p-3 rounded-lg border border-slate-800 max-h-36 overflow-y-auto">
                {sessions.length === 0 ? (
                  <span className="text-slate-500">No active sessions</span>
                ) : (
                  sessions.map((s) => (
                    <div
                      key={s.session_id}
                      className="flex items-center justify-between p-1.5 bg-slate-800/80 rounded border border-slate-700 font-mono text-[11px]"
                    >
                      <div>
                        <span className="text-slate-200">{s.session_id}</span>
                        <span className="text-slate-500 ml-1.5 text-[10px]">({s.source_ip})</span>
                      </div>
                      <span
                        className={`px-1.5 py-0.2 rounded text-[10px] ${
                          s.status === 'ACTIVE'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-700 text-slate-400'
                        }`}
                      >
                        {s.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Recent CloudTrail Activity */}
          <div className="space-y-2">
            <div className="flex items-center space-x-2 text-slate-200 font-semibold">
              <Activity className="w-4 h-4 text-purple-400" />
              <span>Recent Activity Timeline</span>
            </div>
            <div className="space-y-1 bg-slate-900/70 p-3 rounded-lg border border-slate-800 max-h-44 overflow-y-auto font-mono text-[11px]">
              {recent_activity.length === 0 ? (
                <span className="text-slate-500 font-sans">No recent activity logged for this user.</span>
              ) : (
                recent_activity.map((evt) => (
                  <div
                    key={evt.event_id}
                    className="flex items-center justify-between p-1.5 hover:bg-slate-800/50 rounded"
                  >
                    <div className="flex items-center space-x-2">
                      <span
                        className={`px-1 rounded text-[9px] ${
                          evt.result === 'SUCCESS'
                            ? 'text-emerald-400 bg-emerald-950/60 border border-emerald-800/50'
                            : 'text-rose-400 bg-rose-950/60 border border-rose-800/50'
                        }`}
                      >
                        {evt.result}
                      </span>
                      <span className="text-slate-300 font-semibold">{evt.operation}</span>
                      <span className="text-slate-500">[{evt.service}]</span>
                      {evt.target && <span className="text-amber-300/80">({evt.target})</span>}
                      {evt.reason && <span className="text-rose-400 text-[10px]">reason: {evt.reason}</span>}
                    </div>
                    <span className="text-slate-500 text-[10px]">
                      {new Date(evt.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-[#1a233a] border-t border-slate-700/80 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-xs font-medium transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
