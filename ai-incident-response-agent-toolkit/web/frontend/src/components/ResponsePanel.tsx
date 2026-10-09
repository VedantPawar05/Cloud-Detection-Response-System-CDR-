"use client";

import React from "react";
import { ShieldAlert, ShieldCheck, CheckCircle2, XCircle, RotateCcw, Lock, AlertTriangle, FileCheck, Ban } from "lucide-react";
import { VerificationResult } from "@/types";

interface ResponsePanelProps {
  actionName: string | null;
  actionInfo: {
    display?: string;
    description?: string;
  } | null;
  status: string;
  accessBlocked: boolean | null;
  containmentResult: Record<string, any> | null;
  verificationResult?: VerificationResult | null;
  onApprove: () => void;
  onReject: () => void;
  isProcessing: boolean;
}

export function ResponsePanel({
  actionName,
  actionInfo,
  status,
  accessBlocked,
  containmentResult,
  verificationResult,
  onApprove,
  onReject,
  isProcessing,
}: ResponsePanelProps) {
  const isContained = status === "contained" || status === "CONTAINED";
  const isRejected = status === "rejected";
  const isAwaitingApproval = status === "awaiting_approval" || status === "RESPONSE_PENDING";

  return (
    <div className="border border-amber-500/30 bg-[#161208]/90 backdrop-blur rounded-xl p-5 shadow-[0_0_25px_rgba(245,158,11,0.06)]">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-amber-500/20">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-950/80 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
          </div>
          <div>
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400">
              AI RESPONSE RECOMMENDATION
            </h3>
            <span className="text-[11px] text-slate-400">
              Staged Containment & Human-in-the-Loop Approval
            </span>
          </div>
        </div>

        {/* State Badge */}
        {isContained ? (
          <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs font-mono font-bold bg-emerald-950/90 text-emerald-400 border border-emerald-600/70 shadow-[0_0_10px_rgba(16,185,129,0.2)]">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>CONTAINMENT VERIFIED</span>
          </span>
        ) : isRejected ? (
          <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs font-mono font-bold bg-red-950/90 text-red-400 border border-red-700/60">
            <XCircle className="w-3.5 h-3.5" />
            <span>RESPONSE REJECTED</span>
          </span>
        ) : isAwaitingApproval ? (
          <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs font-mono font-bold bg-amber-950/90 text-amber-300 border border-amber-600/70 animate-pulse">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span>APPROVAL REQUIRED</span>
          </span>
        ) : (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-xs font-mono bg-slate-800 text-slate-400">
            <span>PENDING INVESTIGATION</span>
          </span>
        )}
      </div>

      {/* Main Body */}
      <div className="mt-4">
        {isContained ? (
          /* Contained & Verified Success State */
          <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-emerald-400 font-mono text-sm font-semibold">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <span>CONTAINMENT VERIFIED</span>
              </div>
              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/80 border border-emerald-800/60 px-2 py-0.5 rounded">
                SIMULATED AWS CLOUD UPDATED
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-mono">
              <div className="bg-slate-950/70 p-2.5 rounded border border-slate-800">
                <span className="text-slate-500 block text-[10px] uppercase">Identity</span>
                <span className="text-slate-200 font-semibold mt-0.5 block">
                  {containmentResult?.identity_id || "test-attacker"}
                </span>
              </div>

              <div className="bg-slate-950/70 p-2.5 rounded border border-slate-800">
                <span className="text-slate-500 block text-[10px] uppercase">Cloud State</span>
                <span className="text-amber-400 font-semibold mt-0.5 block">
                  {containmentResult?.details?.status || "BLOCKED_AND_DISABLED"}
                </span>
              </div>

              <div className="bg-slate-950/70 p-2.5 rounded border border-slate-800">
                <span className="text-slate-500 block text-[10px] uppercase">Verification Test</span>
                <div className="flex items-center space-x-1.5 mt-0.5 text-red-400 font-bold">
                  <Lock className="w-3.5 h-3.5 text-red-400" />
                  <span>ACCESS DENIED</span>
                </div>
              </div>

              <div className="bg-slate-950/70 p-2.5 rounded border border-slate-800">
                <span className="text-slate-500 block text-[10px] uppercase">Enforcement Reason</span>
                <span className="text-red-300 font-mono mt-0.5 block">
                  {verificationResult?.reason || "identity_disabled"}
                </span>
              </div>
            </div>

            {verificationResult?.audit_event_id && (
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 bg-slate-950/60 p-2 rounded border border-slate-800/80">
                <span className="flex items-center space-x-1.5">
                  <FileCheck className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Audit Evidence Ingested:</span>
                </span>
                <strong className="text-cyan-400">{verificationResult.audit_event_id}</strong>
              </div>
            )}

            <p className="text-[11px] font-mono text-slate-400 leading-relaxed pt-1">
              The external Project 1 Simulated Cloud disabled identity credentials via REST API. Subsequent test operations confirmed access refusal.
            </p>
          </div>
        ) : isRejected ? (
          /* Rejected State */
          <div className="bg-red-950/20 border border-red-500/20 rounded-lg p-4 space-y-2 text-xs font-mono">
            <div className="flex items-center space-x-2 text-red-400 font-semibold">
              <XCircle className="w-4 h-4 text-red-400" />
              <span>RESPONSE REJECTED</span>
            </div>
            <p className="text-slate-400 leading-relaxed">
              Containment: <strong className="text-red-300">NOT EXECUTED</strong>. The simulated cloud identity remains active.
            </p>
          </div>
        ) : isAwaitingApproval ? (
          /* Awaiting Approval State */
          <div className="space-y-4">
            <div className="bg-slate-950/70 border border-slate-800/90 rounded-lg p-4 space-y-2">
              <div className="text-xs font-mono">
                <span className="text-slate-500 uppercase text-[10px] block">RECOMMENDED ACTION</span>
                <span className="text-amber-400 font-bold text-sm">
                  {actionInfo?.display || actionName || "Disable compromised IAM identity"}
                </span>
              </div>
              <p className="text-xs text-slate-300 font-mono leading-relaxed pt-1">
                Description: {actionInfo?.description || "Execute POST /api/security/block-user-access against Project 1 to immediately revoke active sessions and block credential reuse."}
              </p>
            </div>

            {/* Operator Approval Banner */}
            <div className="bg-amber-950/30 border border-amber-500/30 rounded-lg p-3 text-xs font-mono text-amber-300/90 flex items-center justify-between">
              <span className="flex items-center space-x-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Status: <strong>APPROVAL REQUIRED</strong> (Human authorization required)</span>
              </span>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center space-x-3 pt-1">
              <button
                onClick={onApprove}
                disabled={isProcessing}
                id="approve-containment-btn"
                className="flex-1 flex items-center justify-center space-x-2 py-3 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-xs font-bold transition shadow-lg shadow-emerald-950/60 border border-emerald-400/40 disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <RotateCcw className="w-4 h-4 animate-spin" />
                    <span>EXECUTING CONTAINMENT...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>APPROVE CONTAINMENT</span>
                  </>
                )}
              </button>

              <button
                onClick={onReject}
                disabled={isProcessing}
                id="reject-containment-btn"
                className="px-5 py-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-700/80 font-mono text-xs font-semibold transition disabled:opacity-50"
              >
                REJECT
              </button>
            </div>
          </div>
        ) : (
          <div className="py-6 text-center text-xs font-mono text-slate-500">
            Awaiting incident confirmation and GenAI response recommendation...
          </div>
        )}
      </div>
    </div>
  );
}
