'use client';

import React, { useState } from 'react';
import { useCloud } from '@/context/CloudContext';
import { TopNav } from '@/components/layout/TopNav';
import { Sidebar, ActiveTab } from '@/components/layout/Sidebar';
import { DashboardView } from '@/components/views/DashboardView';
import { UsersView } from '@/components/views/UsersView';
import { RolesView } from '@/components/views/RolesView';
import { CredentialsView } from '@/components/views/CredentialsView';
import { SessionsView } from '@/components/views/SessionsView';
import { S3View } from '@/components/views/S3View';
import { ActivityView } from '@/components/views/ActivityView';
import { SecurityView } from '@/components/views/SecurityView';
import { AlertCircle, RefreshCw } from 'lucide-react';

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const { cloudState, loading, error, refreshState } = useCloud();

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0f19]">
      <TopNav />

      {/* Backend connection failure alert */}
      {error && (
        <div className="bg-rose-950/80 border-b border-rose-800/80 px-4 py-2.5 text-xs text-rose-200 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>
              <strong>Backend Disconnected:</strong> {error}. Ensure FastAPI backend is running on{' '}
              <code className="bg-rose-900/60 px-1.5 py-0.5 rounded font-mono text-white">
                http://localhost:9000
              </code>
            </span>
          </div>
          <button
            onClick={() => refreshState()}
            className="px-2.5 py-1 bg-rose-900 hover:bg-rose-800 rounded font-medium text-white transition flex items-center space-x-1"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Retry</span>
          </button>
        </div>
      )}

      <div className="flex-1 flex">
        <Sidebar activeTab={activeTab} onSelectTab={setActiveTab} />

        <main className="flex-1 p-6 overflow-y-auto max-w-7xl mx-auto w-full">
          {activeTab === 'dashboard' && <DashboardView onNavigate={setActiveTab} />}
          {activeTab === 'users' && <UsersView />}
          {activeTab === 'roles' && <RolesView />}
          {activeTab === 'credentials' && <CredentialsView />}
          {activeTab === 'sessions' && <SessionsView />}
          {activeTab === 's3' && <S3View />}
          {activeTab === 'activity' && <ActivityView />}
          {activeTab === 'security' && <SecurityView />}
        </main>
      </div>
    </div>
  );
}
