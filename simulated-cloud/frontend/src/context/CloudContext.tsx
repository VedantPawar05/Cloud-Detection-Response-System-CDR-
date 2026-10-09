'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { CloudState, IAMUser, Session, GetObjectResponse, SecurityActionResponse } from '@/types/cloud';
import { CloudApi } from '@/lib/api';

interface CloudContextType {
  cloudState: CloudState | null;
  loading: boolean;
  error: string | null;
  currentIdentity: string;
  activeSession: Session | null;
  refreshState: () => Promise<void>;
  switchIdentity: (identity_id: string, role?: string) => Promise<void>;
  resetState: () => Promise<void>;
  disableUser: (identity_id: string) => Promise<SecurityActionResponse>;
  revokeCredential: (credential_id: string) => Promise<SecurityActionResponse>;
  terminateSession: (session_id: string) => Promise<SecurityActionResponse>;
  blockUserAccess: (identity_id: string) => Promise<SecurityActionResponse>;
  getObject: (bucket_name: string, key: string) => Promise<GetObjectResponse>;
}

const CloudContext = createContext<CloudContextType | undefined>(undefined);

export function CloudProvider({ children }: { children: React.ReactNode }) {
  const [cloudState, setCloudState] = useState<CloudState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentIdentity, setCurrentIdentity] = useState<string>('developer');
  const [activeSession, setActiveSession] = useState<Session | null>(null);

  const refreshState = useCallback(async () => {
    try {
      const state = await CloudApi.getCloudState();
      setCloudState(state);
      setError(null);

      // Verify active session validity against authoritative state
      if (activeSession) {
        const found = state.sessions.find(
          (s) => s.session_id === activeSession.session_id && s.status === 'ACTIVE'
        );
        if (!found) {
          setActiveSession(null);
        } else {
          setActiveSession(found);
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to connect to Simulated Cloud Backend';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [activeSession]);

  const switchIdentity = async (identity_id: string, role?: string) => {
    try {
      setLoading(true);
      const res = await CloudApi.login(identity_id, role);
      setCurrentIdentity(identity_id);
      setActiveSession({
        session_id: res.session_id,
        identity_id: res.identity_id,
        role: res.role,
        status: res.status as 'ACTIVE',
        source_ip: res.source_ip,
        created_at: res.created_at,
        last_activity: res.created_at,
      });
      await refreshState();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      alert(`Identity switch failed: ${msg}`);
      await refreshState();
    } finally {
      setLoading(false);
    }
  };

  const resetState = async () => {
    try {
      setLoading(true);
      await CloudApi.resetCloudState();
      setActiveSession(null);
      setCurrentIdentity('developer');
      await refreshState();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Reset failed';
      alert(`Reset failed: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  const disableUser = async (identity_id: string) => {
    const res = await CloudApi.disableUser(identity_id);
    await refreshState();
    return res;
  };

  const revokeCredential = async (credential_id: string) => {
    const res = await CloudApi.revokeCredential(credential_id);
    await refreshState();
    return res;
  };

  const terminateSession = async (session_id: string) => {
    const res = await CloudApi.terminateSession(session_id);
    await refreshState();
    return res;
  };

  const blockUserAccess = async (identity_id: string) => {
    const res = await CloudApi.blockUserAccess(identity_id);
    await refreshState();
    return res;
  };

  const getObject = async (bucket_name: string, key: string): Promise<GetObjectResponse> => {
    const res = await CloudApi.statefulGetObject(
      currentIdentity,
      bucket_name,
      key,
      activeSession?.session_id
    );
    // Refresh state so new audit event appears immediately
    await refreshState();
    return res;
  };

  useEffect(() => {
    refreshState();
    // Background polling every 4 seconds to catch state mutations / audit events
    const interval = setInterval(() => {
      refreshState();
    }, 4000);
    return () => clearInterval(interval);
  }, [refreshState]);

  return (
    <CloudContext.Provider
      value={{
        cloudState,
        loading,
        error,
        currentIdentity,
        activeSession,
        refreshState,
        switchIdentity,
        resetState,
        disableUser,
        revokeCredential,
        terminateSession,
        blockUserAccess,
        getObject,
      }}
    >
      {children}
    </CloudContext.Provider>
  );
}

export function useCloud() {
  const context = useContext(CloudContext);
  if (!context) {
    throw new Error('useCloud must be used within a CloudProvider');
  }
  return context;
}
