'use client';

import React, { useState } from 'react';
import { useCloud } from '@/context/CloudContext';
import { Shield, Users, Key, Search, ChevronDown, ChevronUp } from 'lucide-react';

export function RolesView() {
  const { cloudState } = useCloud();
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedRole, setExpandedRole] = useState<string | null>(null);

  if (!cloudState) return null;

  const roles = cloudState.roles.filter(
    (r) =>
      r.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.permissions.some((p) => p.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-lg font-bold text-white tracking-tight">IAM Roles & Policies</h1>
            <span className="px-2 py-0.5 text-xs font-semibold rounded bg-slate-800 text-slate-300 border border-slate-700">
              {cloudState.roles.length} Roles
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Pre-configured permission policies governing S3 object access, STS role assumptions, and administration.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
          <input
            type="text"
            placeholder="Search roles or permissions..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {roles.map((role) => {
          const isExpanded = expandedRole === role.name;
          const attachedUsers = cloudState.users
            .filter((u) => u.roles.includes(role.name))
            .map((u) => u.username);

          return (
            <div
              key={role.role_id}
              className="bg-[#131b2e] border border-slate-800 rounded-lg p-4 space-y-3 transition hover:border-slate-700"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center space-x-3">
                  <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-mono font-bold text-sm text-slate-100">{role.name}</span>
                      <span className="text-[10px] font-mono text-slate-500">{role.role_id}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{role.description}</p>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <div className="text-right text-xs">
                    <div className="text-slate-400 text-[11px]">Attached Users:</div>
                    <div className="font-mono text-amber-400 font-medium">
                      {attachedUsers.length > 0 ? attachedUsers.join(', ') : 'None'}
                    </div>
                  </div>
                  <button
                    onClick={() => setExpandedRole(isExpanded ? null : role.name)}
                    className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                  >
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Permissions list */}
              <div className="pt-2 border-t border-slate-800/80">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold uppercase text-slate-400">
                    Granted Permissions ({role.permissions.length})
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                  {role.permissions.map((perm) => (
                    <span
                      key={perm}
                      className="px-2 py-0.5 bg-slate-900 border border-slate-700/80 text-sky-300 rounded"
                    >
                      {perm}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
