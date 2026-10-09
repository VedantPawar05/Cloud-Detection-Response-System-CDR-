export interface SyntheticEvent {
  event_id: string;
  timestamp: string;
  event_type: string;
  actor: string;
  source_ip: string;
  cloud_service: string;
  resource: string;
  action: string;
  severity: "INFO" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  scenario_id: string;
  metadata?: {
    result?: "SUCCESS" | "DENIED" | string;
    reason?: string | null;
    target?: string | null;
    blocked?: boolean;
    external_cloud?: boolean;
    session_id?: string | null;
    details?: Record<string, any>;
    [key: string]: any;
  };
}

export interface Incident {
  incident_id: string;
  scenario_id: string;
  detected_at: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "DETECTED" | "INVESTIGATING" | "CONFIRMED" | "RESPONSE_PENDING" | "CONTAINED" | "CLOSED";
  trigger_event_id: string;
  related_event_ids: string[];
  rule_name: string;
  rule_description: string;
  actor: string;
  source_ip: string;
  affected_resources: string[];
  event_types_seen: string[];
  ai_narrative: string;
  recommended_action: string;
  containment_reason: string;
}

export interface CorrelatedSummary {
  incident_id: string;
  actor: string;
  event_count: number;
  unique_services: string[];
  unique_resources: string[];
  timeline: Array<{
    event_id: string;
    timestamp: string;
    event_type: string;
    cloud_service: string;
    resource: string;
    action: string;
    severity: string;
  }>;
}

export interface VerificationResult {
  verified: boolean;
  access_blocked: boolean;
  allowed: boolean;
  reason: string;
  test_operation: string;
  test_target: string;
  audit_event_id?: string;
  denied_event_found?: boolean;
  denied_event?: Record<string, any>;
  status_label?: string;
}

export interface DemoState {
  status: "idle" | "simulating" | "detecting" | "correlating" | "investigating" | "awaiting_approval" | "containing" | "contained" | "rejected" | "error";
  step: number;
  step_message: string;
  events_count: number;
  is_external?: boolean;
  cloud_url?: string;
  incident: Incident | null;
  correlated: CorrelatedSummary | null;
  action_name: string | null;
  action_info: {
    display?: string;
    description?: string;
    target_type?: string;
  } | null;
  containment_result: Record<string, any> | null;
  verification_result: VerificationResult | null;
  access_blocked: boolean | null;
  reports_generated: boolean;
  error: string | null;
  updated_at: number;
  metrics: {
    active_incidents: number;
    critical: number;
    investigated: number;
    contained: number;
  };
}

export interface GenAIAnalysis {
  incident_id: string;
  model_type: string;
  model_name: string;
  execution_mode: string;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETE";
  narrative: string;
  iterations: number;
  tool_calls: Array<{
    tool: string;
    input: any;
    output: any;
  }>;
}

export interface ImpactAnalysis {
  incident_id: string;
  affected_identity: string;
  source_ip: string;
  affected_resources: string[];
  cloud_services: string[];
  observed_sensitive_actions: Array<{
    event_type: string;
    resource: string;
    service: string;
    action: string;
  }>;
  potential_impact: string;
  containment_state: string;
  access_blocked: boolean | null;
  verification_result?: VerificationResult | null;
}

export interface SystemHealth {
  status: string;
  system: string;
  session_status: string;
  simulated_cloud: {
    available: boolean;
    base_url: string;
  };
  ollama: {
    available: boolean;
    models: string[];
    target_model: string;
  };
}
