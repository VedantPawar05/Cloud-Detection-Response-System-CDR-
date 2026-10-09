'use client';

import React, { useState } from 'react';
import { useCloud } from '@/context/CloudContext';
import { IAMUser } from '@/types/cloud';
import { UserDetailModal } from '../modals/UserDetailModal';
import { Users, Search, Shield, KeyRound, Radio, ExternalLink, ShieldAlert } from 'lucide-react';

export function UsersView() {
  const { cloudState, switchIdentity, currentIdentity } = useCloud();
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  if (!cloudState) return null;

  const users = cloudState.users.filter(
    (u) =>
      u.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.display_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.roles.some((r) => r.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-lg font-bold text-white tracking-tight">IAM Users</h1>
            <span className="px-2 py-0.5 text-xs font-semibold rounded bg-slate-800 text-slate-300 border border-slate-700">
              {cloudState.users.length} Identities
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Simulated cloud identities with attached IAM roles, access keys, and session tracking.
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
          <input
            type="text"
            placeholder="Filter users or roles..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-[#131b2e] border border-slate-800 rounded-lg overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#182238] border-b border-slate-800 text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">User Name</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Attached Role</th>
                <th className="py-3 px-4 text-center">Credentials</th>
                <th className="py-3 px-4 text-center">Sessions</th>
                <th className="py-3 px-4">Last Login</th>
                <th className="py-3 px-4">Created Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
              {users.map((user) => {
                const isSelectedAsActive = currentIdentity === user.username;
                const isDisabled = user.status === 'DISABLED';
                return (
                  <tr
                    key={user.user_id}
                    className={`hover:bg-slate-800/40 transition cursor-pointer ${
                      isSelectedAsActive ? 'bg-amber-500/5' : ''
                    }`}
                    onClick={() => setSelectedUser(user.username)}
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center space-x-2 font-sans">
                        <div className="font-semibold text-slate-100 font-mono text-xs">{user.username}</div>
                        {isSelectedAsActive && (
                          <span className="px-1.5 py-0.2 text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded font-sans">
                            CURRENT
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 font-sans">{user.display_name}</div>
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                          isDisabled
                            ? 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                            : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                        }`}
                      >
                        {user.status}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-amber-400">
                      {user.roles.join(', ') || 'No Role'}
                    </td>

                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                        <KeyRound className="w-3 h-3 mr-1 text-indigo-400" />
                        {user.credentials.length}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                        <Radio className="w-3 h-3 mr-1 text-emerald-400" />
                        {user.active_sessions.length}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-slate-400 font-sans">
                      {user.last_login === 'Never' ? 'Never' : new Date(user.last_login).toLocaleTimeString()}
                    </td>

                    <td className="py-3 px-4 text-slate-400 font-sans">
                      {new Date(user.created_at).toLocaleDateString()}
                    </td>

                    <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end space-x-2 font-sans">
                        {!isSelectedAsActive && !isDisabled && (
                          <button
                            onClick={() => switchIdentity(user.username)}
                            className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-[11px] transition"
                          >
                            Switch to
                          </button>
                        )}
                        <button
                          onClick={() => setSelectedUser(user.username)}
                          className="p-1 text-slate-400 hover:text-amber-400 transition"
                          title="View user details & permissions"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {selectedUser && (
        <UserDetailModal username={selectedUser} onClose={() => setSelectedUser(null)} />
      )}
    </div>
  );
}
