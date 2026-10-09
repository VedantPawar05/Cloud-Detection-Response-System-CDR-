'use client';

import React, { useState } from 'react';
import { useCloud } from '@/context/CloudContext';
import { AuditEvent, AuditResult } from '@/types/cloud';
import { Activity, Search, Filter, ShieldCheck, ShieldAlert, RefreshCw, Layers } from 'lucide-react';

export function ActivityView() {
  const { cloudState, refreshState, loading } = useCloud();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedService, setSelectedService] = useState<string>('ALL');
  const [selectedResult, setSelectedResult] = useState<string>('ALL');
  const [selectedIdentity, setSelectedIdentity] = useState<string>('ALL');

  if (!cloudState) return null;

  const events = cloudState.audit_events.filter((evt) => {
    const matchesSearch =
      evt.event_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      evt.operation.toLowerCase().includes(searchTerm.toLowerCase()) ||
      evt.identity.toLowerCase().includes(searchTerm.toLowerCase()) ||
      evt.resource.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (evt.target && evt.target.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (evt.reason && evt.reason.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesService = selectedService === 'ALL' || evt.service.toUpperCase() === selectedService.toUpperCase();
    const matchesResult = selectedResult === 'ALL' || evt.result === selectedResult;
    const matchesIdentity = selectedIdentity === 'ALL' || evt.identity.toLowerCase() === selectedIdentity.toLowerCase();

    return matchesSearch && matchesService && matchesResult && matchesIdentity;
  });

  const uniqueServices = Array.from(new Set(cloudState.audit_events.map((e) => e.service)));
  const uniqueIdentities = Array.from(new Set(cloudState.audit_events.map((e) => e.identity)));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-lg font-bold text-white tracking-tight">CloudTrail / Activity Log</h1>
            <span className="px-2 py-0.5 text-xs font-semibold rounded bg-purple-500/10 text-purple-300 border border-purple-500/30">
              AUDIT TRAIL STREAM
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Authoritative record of all simulated AWS management, IAM, and S3 data-plane actions.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => refreshState()}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs transition flex items-center space-x-1.5 border border-slate-700"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-amber-400' : ''}`} />
            <span>Refresh Events</span>
          </button>
        </div>
      </div>

      {/* Filter Controls Bar */}
      <div className="bg-[#131b2e] border border-slate-800 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
        {/* Search */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
          <input
            type="text"
            placeholder="Search events, targets, reasons..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500"
          />
        </div>

        {/* Service Filter */}
        <div className="flex items-center space-x-2">
          <span className="text-slate-400 text-[11px]">Service:</span>
          <select
            value={selectedService}
            onChange={(e) => setSelectedService(e.target.value)}
            className="flex-1 bg-slate-900 border border-slate-700 rounded py-1.5 px-2 text-slate-200 text-xs focus:outline-none"
          >
            <option value="ALL">All Services</option>
            {uniqueServices.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {/* Result Filter */}
        <div className="flex items-center space-x-2">
          <span className="text-slate-400 text-[11px]">Result:</span>
          <select
            value={selectedResult}
            onChange={(e) => setSelectedResult(e.target.value)}
            className="flex-1 bg-slate-900 border border-slate-700 rounded py-1.5 px-2 text-slate-200 text-xs focus:outline-none"
          >
            <option value="ALL">All Results</option>
            <option value="SUCCESS">SUCCESS</option>
            <option value="DENIED">DENIED</option>
            <option value="ERROR">ERROR</option>
          </select>
        </div>

        {/* Identity Filter */}
        <div className="flex items-center space-x-2">
          <span className="text-slate-400 text-[11px]">Identity:</span>
          <select
            value={selectedIdentity}
            onChange={(e) => setSelectedIdentity(e.target.value)}
            className="flex-1 bg-slate-900 border border-slate-700 rounded py-1.5 px-2 text-slate-200 text-xs focus:outline-none"
          >
            <option value="ALL">All Identities</option>
            {uniqueIdentities.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Events Table */}
      <div className="bg-[#131b2e] border border-slate-800 rounded-lg overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#182238] border-b border-slate-800 text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Event Time</th>
                <th className="py-3 px-4">Event ID</th>
                <th className="py-3 px-4">Identity</th>
                <th className="py-3 px-4">Operation</th>
                <th className="py-3 px-4">Service</th>
                <th className="py-3 px-4">Resource / Target</th>
                <th className="py-3 px-4">Result</th>
                <th className="py-3 px-4">Source IP</th>
                <th className="py-3 px-4">Denial Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
              {events.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500 font-sans">
                    No matching CloudTrail audit events found.
                  </td>
                </tr>
              ) : (
                events.map((evt) => {
                  const isSuccess = evt.result === 'SUCCESS';
                  const isDenied = evt.result === 'DENIED';

                  return (
                    <tr
                      key={evt.event_id}
                      className={`hover:bg-slate-800/40 transition ${
                        isDenied ? 'bg-rose-950/15' : ''
                      }`}
                    >
                      <td className="py-3 px-4 text-slate-400 font-sans whitespace-nowrap">
                        {new Date(evt.timestamp).toLocaleTimeString()}
                        <div className="text-[10px] text-slate-600 font-mono">
                          {new Date(evt.timestamp).toISOString().split('T')[0]}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-slate-300 font-bold">{evt.event_id}</td>

                      <td className="py-3 px-4 text-sky-300 font-sans font-medium">{evt.identity}</td>

                      <td className="py-3 px-4 text-slate-100 font-bold">{evt.operation}</td>

                      <td className="py-3 px-4 text-purple-300 font-sans font-medium">{evt.service}</td>

                      <td className="py-3 px-4 text-slate-300">
                        <div>{evt.resource}</div>
                        {evt.target && (
                          <div className="text-[10px] text-amber-400 font-semibold">{evt.target}</div>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                            isSuccess
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                              : isDenied
                              ? 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                              : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                          }`}
                        >
                          {evt.result}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-slate-400">{evt.source_ip}</td>

                      <td className="py-3 px-4">
                        {evt.reason ? (
                          <span className="px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800 text-[10px]">
                            {evt.reason}
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
