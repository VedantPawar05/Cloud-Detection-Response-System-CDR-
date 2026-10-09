"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Header } from "@/components/Header";
import { StatusCards } from "@/components/StatusCards";
import { EventStream } from "@/components/EventStream";
import { ActiveIncidentCard } from "@/components/ActiveIncidentCard";
import { IncidentDetailView } from "@/components/IncidentDetailView";
import { DemoState, SyntheticEvent, GenAIAnalysis, ImpactAnalysis } from "@/types";
import { ShieldCheck, AlertCircle, RefreshCw } from "lucide-react";

export default function DashboardPage() {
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
    ollama_available: true,
    ollama_model: "qwen2.5:1.5b",
    cloud_available: true,
    cloud_url: "http://localhost:9000",
  });
  const [isProcessingAction, setIsProcessingAction] = useState(false);
  const [viewMode, setViewMode] = useState<"dashboard" | "detail">("dashboard");

  // Fetch API Health on mount
  useEffect(() => {
    async function checkHealth() {
      try {
        const res = await fetch("/api/health");
        if (res.ok) {
          const data = await res.json();
          setHealth({
            ollama_available: data.ollama?.available ?? false,
            ollama_model: data.ollama?.target_model ?? "qwen2.5:1.5b",
            cloud_available: data.simulated_cloud?.available ?? false,
            cloud_url: data.simulated_cloud?.base_url ?? "http://localhost:9000",
          });
        }
      } catch (err) {
        console.error("Failed to fetch health:", err);
      }
    }
    checkHealth();
    const hInterval = setInterval(checkHealth, 3000);
    return () => clearInterval(hInterval);
  }, []);

  // Poll state and events every 500ms
  const fetchStateAndEvents = useCallback(async () => {
    try {
      const [stateRes, eventsRes] = await Promise.all([
        fetch("/api/demo/state"),
        fetch("/api/events"),
      ]);

      if (stateRes.ok) {
        const stateData: DemoState = await stateRes.json();
        setDemoState(stateData);

        // Fetch analysis and impact if incident is available
        if (stateData.incident) {
          const incId = stateData.incident.incident_id;
          const [analysisRes, impactRes] = await Promise.all([
            fetch(`/api/incidents/${incId}/analysis`),
            fetch(`/api/incidents/${incId}/impact`),
          ]);
          if (analysisRes.ok) {
            setAnalysis(await analysisRes.json());
          }
          if (impactRes.ok) {
            setImpact(await impactRes.json());
          }
        } else {
          setAnalysis(null);
          setImpact(null);
        }
      }

      if (eventsRes.ok) {
        const eventsData = await eventsRes.json();
        setEvents(eventsData.events || []);
      }
    } catch (err) {
      console.error("Error polling state:", err);
    }
  }, []);

  useEffect(() => {
    fetchStateAndEvents();
    const interval = setInterval(fetchStateAndEvents, 600);
    return () => clearInterval(interval);
  }, [fetchStateAndEvents]);

  // Simulation Trigger
  const handleStartSimulation = async (fast: boolean, skipAi: boolean) => {
    try {
      const res = await fetch("/api/demo/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenario: "credential_compromise",
          speed: fast ? "fast" : "normal",
          skip_ai: skipAi,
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
    if (!demoState.incident) return;
    setIsProcessingAction(true);
    try {
      const incId = demoState.incident.incident_id;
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
    if (!demoState.incident) return;
    setIsProcessingAction(true);
    try {
      const incId = demoState.incident.incident_id;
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

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col font-sans">
      {/* Top Header */}
      <Header
        status={demoState.status}
        stepMessage={demoState.step_message}
        onStartSimulation={handleStartSimulation}
        isSimulating={isSimulating}
        ollamaAvailable={health.ollama_available}
        ollamaModel={health.ollama_model}
        cloudAvailable={health.cloud_available}
        cloudUrl={health.cloud_url}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-6 space-y-6">
        {/* KPI Metric Summary Cards */}
        <StatusCards
          activeIncidents={demoState.metrics.active_incidents}
          critical={demoState.metrics.critical}
          investigated={demoState.metrics.investigated}
          contained={demoState.metrics.contained}
        />

        {/* Dashboard Grid: Live Stream + Active Incident Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Live Event Ingestion Stream */}
          <div className="lg:col-span-8">
            <EventStream events={events} isSimulating={isSimulating} />
          </div>

          {/* Right: Active Incident Card */}
          <div className="lg:col-span-4">
            <ActiveIncidentCard
              incident={demoState.incident}
              correlatedEventCount={demoState.correlated?.event_count || events.length}
              onSelectIncident={() => setViewMode("detail")}
              selected={viewMode === "detail"}
            />
          </div>
        </div>

        {/* Incident Investigation Deck (Full Width) */}
        {demoState.incident && (
          <div id="incident-investigation-section" className="pt-2 animate-fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
                <span>Incident Investigation & Response Dossier</span>
              </h2>

              <span className="text-xs font-mono text-slate-400">
                Incident ID: <strong className="text-cyan-400">{demoState.incident.incident_id}</strong>
              </span>
            </div>

            <div className="mt-4">
              <IncidentDetailView
                incident={demoState.incident}
                events={events}
                correlatedTimeline={demoState.correlated?.timeline || []}
                analysis={analysis}
                impact={impact}
                actionName={demoState.action_name}
                actionInfo={demoState.action_info}
                status={demoState.status}
                accessBlocked={demoState.access_blocked}
                containmentResult={demoState.containment_result}
                verificationResult={demoState.verification_result}
                reportsGenerated={demoState.reports_generated}
                onApprove={handleApproveContainment}
                onReject={handleRejectContainment}
                isProcessing={isProcessingAction}
              />
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-[#090d16] py-4 text-center text-xs font-mono text-slate-500">
        <p>
          Cloud Detection & Response System · Final Year Project · AI-Based Event Correlation & Local GenAI Investigation
        </p>
      </footer>
    </div>
  );
}
