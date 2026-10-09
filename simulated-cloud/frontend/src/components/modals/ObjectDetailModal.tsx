'use client';

import React, { useState, useEffect } from 'react';
import { S3Object, GetObjectResponse } from '@/types/cloud';
import { useCloud } from '@/context/CloudContext';
import {
  X,
  FileText,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Eye,
  Activity,
  AlertOctagon,
  HardDrive,
  Info,
  Calendar,
  Layers,
} from 'lucide-react';

interface ObjectDetailModalProps {
  bucketName: string;
  objectKey: string;
  onClose: () => void;
}

export function ObjectDetailModal({ bucketName, objectKey, onClose }: ObjectDetailModalProps) {
  const { getObject, currentIdentity, activeSession } = useCloud();
  const [result, setResult] = useState<GetObjectResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchObject = async () => {
    try {
      setLoading(true);
      const res = await getObject(bucketName, objectKey);
      setResult(res);
    } catch (err: unknown) {
      console.error('Failed to get object', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchObject();
  }, [bucketName, objectKey, currentIdentity]);

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-[#131b2e] border border-slate-700 rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#1a233a] border-b border-slate-700/80 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-mono text-slate-400">s3://{bucketName}/</span>
                <h2 className="text-base font-bold text-white font-mono">{objectKey}</h2>
              </div>
              <p className="text-xs text-slate-400">
                Simulated AWS S3 GetObject Operation • Identity: <span className="text-amber-400 font-mono font-medium">{currentIdentity}</span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1 text-xs">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-400 space-y-3">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500"></div>
              <p className="font-mono text-xs">Executing IAM & S3 Access Control Evaluation...</p>
            </div>
          ) : result && !result.allowed ? (
            /* ACCESS DENIED STATE */
            <div className="space-y-4">
              <div className="p-4 bg-rose-950/60 border border-rose-800 rounded-lg text-rose-200 space-y-2">
                <div className="flex items-center space-x-2">
                  <ShieldAlert className="w-5 h-5 text-rose-400" />
                  <span className="font-bold text-sm tracking-wide text-white uppercase">
                    403 ACCESS DENIED
                  </span>
                </div>
                <p className="text-xs text-rose-300">
                  Backend access control engine rejected the request from identity{' '}
                  <span className="font-mono font-bold text-white">'{currentIdentity}'</span>.
                </p>
                <div className="mt-2 p-2.5 bg-rose-900/50 rounded font-mono text-xs border border-rose-800/80 flex items-center justify-between">
                  <div>
                    <span className="text-rose-300">Reason: </span>
                    <span className="text-white font-bold">{result.reason}</span>
                  </div>
                  {result.audit_event_id && (
                    <span className="text-[11px] text-rose-300 bg-rose-950 px-2 py-0.5 rounded border border-rose-800">
                      Audit Event: {result.audit_event_id}
                    </span>
                  )}
                </div>
              </div>

              {/* Explanatory notes */}
              <div className="bg-slate-900/80 p-4 rounded-lg border border-slate-800 space-y-2 text-slate-300 text-xs">
                <div className="flex items-center space-x-1.5 font-semibold text-slate-200">
                  <Info className="w-4 h-4 text-sky-400" />
                  <span>Why was this request blocked?</span>
                </div>
                {result.reason === 'identity_disabled' ? (
                  <p className="text-slate-400 text-[11px] leading-relaxed">
                    The identity <span className="font-mono text-amber-400">{currentIdentity}</span> is currently in{' '}
                    <span className="font-bold text-rose-400 font-mono">DISABLED</span> status (likely contained by security intervention).
                    All cloud resource operations for this identity are rejected at the state store level.
                  </p>
                ) : result.reason === 'session_terminated' ? (
                  <p className="text-slate-400 text-[11px] leading-relaxed">
                    The active session was terminated by an administrative or CDR containment action.
                  </p>
                ) : (
                  <p className="text-slate-400 text-[11px] leading-relaxed">
                    The active IAM roles for this identity lack the required <span className="font-mono text-amber-400">s3:GetObject</span> permission
                    for this resource.
                  </p>
                )}
              </div>
            </div>
          ) : result && result.allowed && result.object_data ? (
            /* ACCESS GRANTED STATE */
            <div className="space-y-5">
              {/* Access Granted Badge */}
              <div className="p-3.5 bg-emerald-950/40 border border-emerald-800/70 rounded-lg text-emerald-200 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  <div>
                    <div className="font-bold text-xs uppercase tracking-wide text-emerald-300">
                      Access Granted (200 OK)
                    </div>
                    <div className="text-[11px] text-emerald-400/80">
                      IAM Policy check passed • S3 GetObject authorization valid
                    </div>
                  </div>
                </div>

                {result.audit_event_id && (
                  <div className="font-mono text-[10px] bg-emerald-900/60 px-2.5 py-1 rounded border border-emerald-700/60 text-emerald-200">
                    Audit ID: {result.audit_event_id}
                  </div>
                )}
              </div>

              {/* Object Metadata Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-900/70 p-3.5 rounded-lg border border-slate-800 text-xs">
                <div>
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">Object Size</div>
                  <div className="font-mono text-slate-200 mt-0.5">{result.object_data.size_formatted}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">Content Type</div>
                  <div className="font-mono text-slate-200 mt-0.5">{result.object_data.content_type}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">Classification</div>
                  <div className="mt-0.5">
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40">
                      {result.object_data.classification}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">Sensitivity</div>
                  <div className="mt-0.5">
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                      {result.object_data.sensitivity}
                    </span>
                  </div>
                </div>
              </div>

              {/* Synthetic Content Preview */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-slate-300 font-semibold">
                  <div className="flex items-center space-x-1.5">
                    <Eye className="w-4 h-4 text-sky-400" />
                    <span>Object Content Payload (Synthetic Data)</span>
                  </div>
                  <span className="text-[10px] text-amber-400 font-mono bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800/50">
                    LAB SYNTHETIC DATA
                  </span>
                </div>

                <div className="p-4 bg-slate-950 border border-slate-800 rounded-lg font-mono text-[11px] text-slate-200 whitespace-pre-wrap max-h-56 overflow-y-auto leading-relaxed selection:bg-amber-500 selection:text-black">
                  {result.object_data.content_preview}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-[#1a233a] border-t border-slate-700/80 flex items-center justify-between">
          <div className="text-[11px] text-slate-500 font-mono">
            {result?.audit_event_id ? `Recorded in CloudTrail (${result.audit_event_id})` : 'Simulated S3 Service'}
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-xs font-medium transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
