'use client';

import React from 'react';
import {
  LayoutDashboard,
  Users,
  Shield,
  KeyRound,
  Radio,
  FolderArchive,
  Activity,
  ShieldAlert,
  ChevronRight,
  Database,
} from 'lucide-react';

export type ActiveTab =
  | 'dashboard'
  | 'users'
  | 'roles'
  | 'credentials'
  | 'sessions'
  | 's3'
  | 'activity'
  | 'security';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
}

export function Sidebar({ activeTab, onSelectTab }: SidebarProps) {
  const navSections = [
    {
      title: 'Overview',
      items: [
        { id: 'dashboard' as ActiveTab, label: 'Dashboard', icon: LayoutDashboard },
      ],
    },
    {
      title: 'IAM & Access Management',
      items: [
        { id: 'users' as ActiveTab, label: 'Users', icon: Users },
        { id: 'roles' as ActiveTab, label: 'Roles & Policies', icon: Shield },
        { id: 'credentials' as ActiveTab, label: 'Credentials (Keys)', icon: KeyRound },
        { id: 'sessions' as ActiveTab, label: 'Active Sessions', icon: Radio },
      ],
    },
    {
      title: 'Storage & Data',
      items: [
        { id: 's3' as ActiveTab, label: 'S3 Buckets', icon: FolderArchive },
      ],
    },
    {
      title: 'Governance & Auditing',
      items: [
        { id: 'activity' as ActiveTab, label: 'CloudTrail / Activity', icon: Activity },
      ],
    },
    {
      title: 'Security & Containment',
      items: [
        { id: 'security' as ActiveTab, label: 'Containment Console', icon: ShieldAlert },
      ],
    },
  ];

  return (
    <aside className="w-64 bg-[#0f172a] border-r border-[#1e293b] flex flex-col h-[calc(100vh-3.5rem)] sticky top-14 select-none">
      <div className="p-3 border-b border-slate-800/80">
        <div className="px-2 py-1.5 bg-slate-900/90 rounded border border-slate-800 text-[11px] text-slate-400 font-mono flex items-center justify-between">
          <span className="text-slate-300 font-semibold">Service Navigation</span>
          <span className="text-[10px] text-amber-400 bg-amber-950/60 px-1 rounded border border-amber-800/50">AWS-SIM</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-3 px-2 space-y-5">
        {navSections.map((section, idx) => (
          <div key={idx} className="space-y-1">
            <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {section.title}
            </div>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelectTab(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded text-xs font-medium transition ${
                      isActive
                        ? 'bg-amber-500/10 text-amber-400 border-l-2 border-amber-500 pl-2.5 shadow-sm font-semibold'
                        : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5">
                      <Icon className={`w-4 h-4 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
                      <span>{item.label}</span>
                    </div>
                    {isActive && <ChevronRight className="w-3.5 h-3.5 text-amber-400" />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="p-3 border-t border-slate-800/80 bg-slate-950/40 text-[11px] text-slate-500 flex flex-col space-y-1">
        <div className="flex items-center justify-between">
          <span>Backend Target:</span>
          <span className="font-mono text-slate-400">:9000</span>
        </div>
        <div className="flex items-center justify-between">
          <span>CDR Ready:</span>
          <span className="text-emerald-400 font-medium">YES</span>
        </div>
      </div>
    </aside>
  );
}
