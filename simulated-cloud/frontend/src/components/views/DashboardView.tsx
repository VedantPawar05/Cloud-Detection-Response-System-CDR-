'use client';

import React from 'react';
import { useCloud } from '@/context/CloudContext';
import {
  Users,
  Radio,
  FolderArchive,
  FileText,
  KeyRound,
  Activity,
  ShieldCheck,
  ShieldAlert,
  HardDrive,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { ActiveTab } from '../layout/Sidebar';

interface DashboardViewProps {
  onNavigate: (tab: ActiveTab) => void;
}

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const { cloudState } = useCloud();

  if (!cloudState) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  const { overview, audit_events, buckets, users } = cloudState;

  const statCards = [
    {
      title: 'Total IAM Users',
      value: overview.total_users,
      subtitle: `${overview.active_users} Active, ${overview.disabled_users} Disabled`,
      icon: Users,
      color: 'text-sky-400',
      tab: 'users' as ActiveTab,
    },
    {
      title: 'Active Sessions',
      value: overview.active_sessions,
      subtitle: `${overview.terminated_sessions} Terminated`,
      icon: Radio,
      color: 'text-emerald-400',
      tab: 'sessions' as ActiveTab,
    },
    {
      title: 'S3 Buckets',
      value: overview.total_buckets,
      subtitle: `${overview.total_objects} Synthetic Objects`,
      icon: FolderArchive,
      color: 'text-amber-400',
      tab: 's3' as ActiveTab,
    },
    {
      title: 'Access Credentials',
      value: overview.active_credentials,
      subtitle: `${overview.revoked_credentials} Revoked`,
      icon: KeyRound,
      color: 'text-indigo-400',
      tab: 'credentials' as ActiveTab,
    },
    {
      title: 'Recent Audit Events',
      value: audit_events.length,
      subtitle: 'CloudTrail Event Stream',
      icon: Activity,
      color: 'text-purple-400',
      tab: 'activity' as ActiveTab,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border border-slate-700/80 rounded-lg p-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-xl font-bold text-white tracking-tight">Simulated Cloud Dashboard</h1>
              <span className="px-2 py-0.5 text-xs font-semibold rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                STATEFUL LOCAL ENGINE
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Fully isolated AWS-like cloud environment pre-seeded with synthetic users, IAM policies,
              sensitive S3 buckets, and active sessions. Ready for Cloud Detection & Response monitoring.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => onNavigate('security')}
              className="px-3 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold rounded text-xs transition flex items-center space-x-1.5 shadow-sm"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>Containment Console</span>
            </button>
            <button
              onClick={() => onNavigate('s3')}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-medium rounded text-xs transition flex items-center space-x-1.5"
            >
              <FolderArchive className="w-4 h-4 text-amber-400" />
              <span>Inspect S3</span>
            </button>
          </div>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div
              key={idx}
              onClick={() => onNavigate(stat.tab)}
              className="bg-[#131b2e] border border-slate-800 hover:border-slate-700 rounded-lg p-4 cursor-pointer transition hover:shadow-md group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{stat.title}</span>
                <Icon className={`w-4 h-4 ${stat.color}`} />
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <div className="text-2xl font-bold text-white tracking-tight">{stat.value}</div>
              </div>
              <div className="mt-1 text-[11px] text-slate-500 flex items-center justify-between">
                <span>{stat.subtitle}</span>
                <ArrowRight className="w-3 h-3 text-slate-600 group-hover:text-amber-400 transition transform group-hover:translate-x-0.5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Two Column Layout: S3 Storage Summary & CloudTrail Live Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Storage & Sensitive Resources */}
        <div className="bg-[#131b2e] border border-slate-800 rounded-lg p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <HardDrive className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-white">S3 Storage Summary</h2>
            </div>
            <button
              onClick={() => onNavigate('s3')}
              className="text-xs text-amber-400 hover:text-amber-300 font-medium flex items-center space-x-1"
            >
              <span>View All Buckets</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-2.5">
            {buckets.map((b) => (
              <div
                key={b.bucket_name}
                onClick={() => onNavigate('s3')}
                className="p-3 bg-slate-900/70 border border-slate-800/80 rounded-md hover:border-slate-700 transition cursor-pointer flex items-center justify-between"
              >
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-mono font-bold text-slate-200">{b.bucket_name}</span>
                    <span className="text-[10px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
                      {b.region}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">{b.sensitivity_summary}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-semibold text-amber-400">{b.object_count} objects</div>
                  <div className="text-[10px] text-slate-500">{b.owner}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: CloudTrail Activity Stream */}
        <div className="bg-[#131b2e] border border-slate-800 rounded-lg p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <Activity className="w-4 h-4 text-purple-400" />
              <h2 className="text-sm font-semibold text-white">CloudTrail Audit Stream</h2>
            </div>
            <button
              onClick={() => onNavigate('activity')}
              className="text-xs text-purple-400 hover:text-purple-300 font-medium flex items-center space-x-1"
            >
              <span>View Full Log</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-2">
            {audit_events.slice(0, 5).map((evt) => {
              const isSuccess = evt.result === 'SUCCESS';
              const isDenied = evt.result === 'DENIED';
              return (
                <div
                  key={evt.event_id}
                  className="p-2.5 bg-slate-900/70 border border-slate-800/80 rounded-md flex items-center justify-between text-xs font-mono"
                >
                  <div className="flex items-center space-x-2.5">
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${
                        isSuccess
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                          : isDenied
                          ? 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                          : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                      }`}
                    >
                      {evt.result}
                    </span>
                    <span className="font-semibold text-slate-200">{evt.operation}</span>
                    <span className="text-slate-500 text-[11px]">by</span>
                    <span className="text-sky-300 font-sans text-[11px] font-medium">{evt.identity}</span>
                  </div>

                  <div className="text-right text-[11px] text-slate-400 flex items-center space-x-2">
                    <span className="text-slate-500">{evt.service}</span>
                    <span className="text-[10px] text-slate-600">
                      {new Date(evt.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
