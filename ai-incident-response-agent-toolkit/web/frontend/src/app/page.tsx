"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Sidebar, NavView } from "@/components/layout/Sidebar";
import { TopHeader } from "@/components/layout/TopHeader";
import { DashboardView } from "@/components/views/DashboardView";
import { IncidentsView } from "@/components/views/IncidentsView";
import { AttackTimelineView } from "@/components/views/AttackTimelineView";
import { AuditLogsView } from "@/components/views/AuditLogsView";
import { CloudConsoleView } from "@/components/views/CloudConsoleView";
import { ReportsView } from "@/components/views/ReportsView";
import { SettingsView } from "@/components/views/SettingsView";
import { DemoState, SyntheticEvent, GenAIAnalysis, ImpactAnalysis } from "@/types";

export default function CDRDashboardApp() {
  const [activeView, setActiveView] = useState<NavView>("dashboard");
  const [fastSpeed, setFastSpeed] = useState(true);
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  const [demoState, setDemoState] = useState<DemoState>({
    status: "idle",
    step: 0,
    step_message: "System online. Ready to run simulation.",
    events_count: 0,
    incident: null,
    correlated: null,
    action_name: null,
    action_info: null,
    containment_result: null,
    verification_result: null,
    access_blocked: null,
    reports_generated: false,
    error: null,
    updated_at: 0,
    metrics: {
      active_incidents: 0,
      critical: 0,
      investigated: 0,
      contained: 0,
    },
  });

  const [events, setEvents] = useState<SyntheticEvent[]>([]);
  const [analysis, setAnalysis] = useState<GenAIAnalysis | null>(null);
  const [impact, setImpact] = useState<ImpactAnalysis | null>(null);
  const [health, setHealth] = useState({
    backend_online: true,
    ollama_available: true,
    ollama_model: "qwen2.5:1.5b",
    cloud_available: true,
    cloud_url: "http://localhost:9000",
  });

  // Health check polling
  useEffect(() => {
    async function checkHealth() {
      try {
        const res = await fetch("/api/health").catch(() => null);
        if (res && res.ok) {
          const data = await res.json();
          setHealth({
            backend_online: true,
            ollama_available: data.ollama?.available ?? false,
            ollama_model: data.ollama?.target_model ?? "qwen2.5:1.5b",
            cloud_available: data.simulated_cloud?.available ?? false,
            cloud_url: data.simulated_cloud?.base_url ?? "http://localhost:9000",
          });
        } else {
          setHealth((prev) => ({ ...prev, backend_online: false }));
        }
      } catch {
        setHealth((prev) => ({ ...prev, backend_online: false }));
      }
    }

    checkHealth();
    const interval = setInterval(checkHealth, 3000);
    return () => clearInterval(interval);
  }, []);

  // Poll state and events every 600ms safely
  const fetchStateAndEvents = useCallback(async () => {
    try {
      const [stateRes, eventsRes] = await Promise.all([
        fetch("/api/demo/state").catch(() => null),
        fetch("/api/events").catch(() => null),
      ]);

      if (stateRes && stateRes.ok) {
        const stateData: DemoState = await stateRes.json();
        setDemoState(stateData);

        if (stateData.incident) {
          const incId = stateData.incident.incident_id;
          const [analysisRes, impactRes] = await Promise.all([
            fetch(`/api/incidents/${incId}/analysis`).catch(() => null),
            fetch(`/api/incidents/${incId}/impact`).catch(() => null),
          ]);
          if (analysisRes && analysisRes.ok) {
            setAnalysis(await analysisRes.json());
          }
          if (impactRes && impactRes.ok) {
            setImpact(await impactRes.json());
          }
        } else {
          setAnalysis(null);
          setImpact(null);
        }
      }

      if (eventsRes && eventsRes.ok) {
        const eventsData = await eventsRes.json();
        setEvents(eventsData.events || []);
      }
    } catch {
      // Graceful offline fallback without noisy console errors
    }
  }, []);

  useEffect(() => {
    fetchStateAndEvents();
    const interval = setInterval(fetchStateAndEvents, 600);
    return () => clearInterval(interval);
  }, [fetchStateAndEvents]);

  // Refresh and reset demo state
  const handleRefreshAndReset = async () => {
    try {
      await fetch("/api/demo/reset", { method: "POST" }).catch(() => null);
    } catch (err) {
      console.warn("Reset error:", err);
    }
    await fetchStateAndEvents();
  };

  // Simulation Trigger
  const handleStartSimulation = async () => {
    try {
      const res = await fetch("/api/demo/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenario: "credential_compromise",
          speed: fastSpeed ? "fast" : "normal",
          skip_ai: false,
          mode: "auto",
        }),
      });
      if (res.ok) {
        fetchStateAndEvents();
      }
    } catch (err) {
      console.error("Failed to start simulation:", err);
    }
  };

  // Human Containment Approval
  const handleApproveContainment = async () => {
    const incId = demoState.incident?.incident_id || "INC-2041";
    setIsProcessingAction(true);
    try {
      const res = await fetch(`/api/incidents/${incId}/response/approve`, {
        method: "POST",
      });
      if (res.ok) {
        await fetchStateAndEvents();
      }
    } catch (err) {
      console.error("Failed to approve containment:", err);
    } finally {
      setIsProcessingAction(false);
    }
  };

  // Human Containment Rejection
  const handleRejectContainment = async () => {
    const incId = demoState.incident?.incident_id || "INC-2041";
    setIsProcessingAction(true);
    try {
      const res = await fetch(`/api/incidents/${incId}/response/reject`, {
        method: "POST",
      });
      if (res.ok) {
        await fetchStateAndEvents();
      }
    } catch (err) {
      console.error("Failed to reject containment:", err);
    } finally {
      setIsProcessingAction(false);
    }
  };

  const isSimulating = [
    "simulating",
    "detecting",
    "correlating",
    "investigating",
    "containing",
  ].includes(demoState.status);

  // View Title Mapping
  const viewTitles: Record<NavView, string> = {
    dashboard: "Dashboard",
    incidents: "Incidents",
    "attack-timeline": "Attack Timeline",
    "audit-logs": "Audit Logs",
    "cloud-console": "Cloud Console",
    reports: "Reports",
    settings: "Settings",
  };

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        minHeight: "100vh",
        background: "#0A0A0B",
        color: "#EDEDEF",
        fontFamily: "'IBM Plex Sans', system-ui, sans-serif",
        fontSize: "14px",
        lineHeight: 1.5,
      }}
    >
      {/* 240px Fixed Sidebar */}
      <Sidebar
        activeView={activeView}
        onNavigate={(view) => setActiveView(view)}
        activeIncidentCount={demoState.incident ? 1 : 0}
      />

      {/* Main Container */}
      <div
        style={{
          flex: "999 1 560px",
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
          minHeight: "100vh",
        }}
      >
        {/* Top Header */}
        <TopHeader
          title={viewTitles[activeView]}
          backendOnline={health.backend_online}
          llmReady={health.ollama_available}
          llmModel={health.ollama_model}
          cloudOnline={health.cloud_available}
          isSimulating={isSimulating}
          simulationStatus={demoState.status}
          stepMessage={demoState.step_message}
          fastSpeed={fastSpeed}
          onToggleSpeed={() => setFastSpeed((prev) => !prev)}
          onRunSimulation={handleStartSimulation}
        />

        {/* View Switcher */}
        {activeView === "dashboard" && (
          <DashboardView
            demoState={demoState}
            events={events}
            isSimulating={isSimulating}
            onRunSimulation={handleStartSimulation}
            onRefresh={handleRefreshAndReset}
            onViewAllActivity={() => setActiveView("audit-logs")}
            onSelectIncident={(id) => {
              setActiveView("incidents");
            }}
          />
        )}

        {activeView === "incidents" && (
          <IncidentsView
            demoState={demoState}
            events={events}
            analysis={analysis}
            impact={impact}
            isProcessing={isProcessingAction}
            onApprove={handleApproveContainment}
            onReject={handleRejectContainment}
            onNavigateToTimeline={() => setActiveView("attack-timeline")}
          />
        )}

        {activeView === "attack-timeline" && (
          <AttackTimelineView demoState={demoState} events={events} />
        )}

        {activeView === "audit-logs" && <AuditLogsView events={events} />}

        {activeView === "cloud-console" && (
          <CloudConsoleView demoState={demoState} />
        )}

        {activeView === "reports" && <ReportsView demoState={demoState} />}

        {activeView === "settings" && (
          <SettingsView
            currentModel={health.ollama_model}
          />
        )}
      </div>
    </div>
  );
}
