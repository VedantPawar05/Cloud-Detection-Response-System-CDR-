'use client';

import React, { useState } from 'react';
import { useCloud } from '@/context/CloudContext';
import { S3Bucket, S3Object } from '@/types/cloud';
import { ObjectDetailModal } from '../modals/ObjectDetailModal';
import {
  FolderArchive,
  FileText,
  Search,
  ChevronRight,
  HardDrive,
  Lock,
  Eye,
  ShieldAlert,
  ArrowLeft,
} from 'lucide-react';

export function S3View() {
  const { cloudState, currentIdentity } = useCloud();
  const [selectedBucketName, setSelectedBucketName] = useState<string | null>(null);
  const [selectedObjectKey, setSelectedObjectKey] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  if (!cloudState) return null;

  const selectedBucket = selectedBucketName
    ? cloudState.buckets.find((b) => b.bucket_name === selectedBucketName)
    : null;

  const filteredBuckets = cloudState.buckets.filter(
    (b) =>
      b.bucket_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.owner.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.sensitivity_summary.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredObjects = selectedBucket
    ? selectedBucket.objects.filter((obj) =>
        obj.key.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : [];

  return (
    <div className="space-y-5">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono mb-1">
            <button
              onClick={() => {
                setSelectedBucketName(null);
                setSearchTerm('');
              }}
              className={`hover:text-amber-400 transition ${
                !selectedBucketName ? 'text-white font-bold' : 'text-slate-400'
              }`}
            >
              Amazon S3 Buckets
            </button>
            {selectedBucketName && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
                <span className="text-amber-400 font-semibold">{selectedBucketName}</span>
              </>
            )}
          </div>

          <h1 className="text-lg font-bold text-white tracking-tight">
            {selectedBucketName ? `Bucket: ${selectedBucketName}` : 'Simulated S3 Storage'}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {selectedBucketName
              ? `Objects in ${selectedBucketName} • Requesting as identity: ${currentIdentity}`
              : 'Isolated object storage buckets with sensitivity classifications and audit logging.'}
          </p>
        </div>

        {/* Search */}
        <div className="flex items-center space-x-2">
          {selectedBucketName && (
            <button
              onClick={() => {
                setSelectedBucketName(null);
                setSearchTerm('');
              }}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs transition flex items-center space-x-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          )}

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
            <input
              type="text"
              placeholder={selectedBucketName ? 'Search objects...' : 'Search buckets...'}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>
      </div>

      {/* View Mode: Buckets List vs Objects List */}
      {!selectedBucketName ? (
        /* BUCKETS LISTING */
        <div className="bg-[#131b2e] border border-slate-800 rounded-lg overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#182238] border-b border-slate-800 text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Bucket Name</th>
                  <th className="py-3 px-4">Region</th>
                  <th className="py-3 px-4 text-center">Objects</th>
                  <th className="py-3 px-4">Owner</th>
                  <th className="py-3 px-4">Sensitivity / Summary</th>
                  <th className="py-3 px-4">Access Policy</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                {filteredBuckets.map((bucket) => (
                  <tr
                    key={bucket.bucket_name}
                    onClick={() => {
                      setSelectedBucketName(bucket.bucket_name);
                      setSearchTerm('');
                    }}
                    className="hover:bg-slate-800/40 transition cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center space-x-2 font-bold text-slate-100">
                        <FolderArchive className="w-4 h-4 text-amber-400" />
                        <span>{bucket.bucket_name}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-slate-400">{bucket.region}</td>

                    <td className="py-3 px-4 text-center">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-semibold">
                        {bucket.object_count}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-slate-300 font-sans">{bucket.owner}</td>

                    <td className="py-3 px-4 text-slate-300 font-sans">{bucket.sensitivity_summary}</td>

                    <td className="py-3 px-4 text-slate-400 text-[10px] font-sans">
                      {bucket.access_policy}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <button className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-[11px] font-sans font-medium transition">
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* OBJECTS LISTING IN SELECTED BUCKET */
        <div className="space-y-4">
          {/* Bucket Metadata Banner */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <span className="font-semibold text-slate-300">Policy:</span>
                <span className="font-mono text-slate-400">{selectedBucket?.access_policy}</span>
              </div>
              <div className="text-[11px] text-slate-400">
                Sensitivity Profile: <span className="text-amber-400 font-medium">{selectedBucket?.sensitivity_summary}</span>
              </div>
            </div>

            <div className="text-right text-[11px] text-slate-500 font-mono">
              Owner: {selectedBucket?.owner} • Region: {selectedBucket?.region}
            </div>
          </div>

          {/* Objects Table */}
          <div className="bg-[#131b2e] border border-slate-800 rounded-lg overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#182238] border-b border-slate-800 text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Object Key</th>
                    <th className="py-3 px-4">Size</th>
                    <th className="py-3 px-4">Classification</th>
                    <th className="py-3 px-4">Sensitivity</th>
                    <th className="py-3 px-4">Owner</th>
                    <th className="py-3 px-4">Last Modified</th>
                    <th className="py-3 px-4 text-right">Action (GetObject)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                  {filteredObjects.map((obj) => (
                    <tr
                      key={obj.object_id}
                      onClick={() => setSelectedObjectKey(obj.key)}
                      className="hover:bg-slate-800/40 transition cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center space-x-2 font-bold text-slate-100">
                          <FileText className="w-4 h-4 text-sky-400" />
                          <span>{obj.key}</span>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-slate-300">{obj.size_formatted}</td>

                      <td className="py-3 px-4 font-sans">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40">
                          {obj.classification}
                        </span>
                      </td>

                      <td className="py-3 px-4 font-sans">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            obj.sensitivity === 'CRITICAL'
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                              : obj.sensitivity === 'HIGH'
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              : 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                          }`}
                        >
                          {obj.sensitivity}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-slate-400 font-sans">{obj.owner}</td>

                      <td className="py-3 px-4 text-slate-400 font-sans">
                        {new Date(obj.last_modified).toLocaleDateString()}
                      </td>

                      <td className="py-3 px-4 text-right font-sans" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => setSelectedObjectKey(obj.key)}
                          className="px-2.5 py-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded text-[11px] font-medium transition flex items-center space-x-1 ml-auto"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Fetch Object</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Object Detail Modal with Live GetObject Permission Evaluation */}
      {selectedBucketName && selectedObjectKey && (
        <ObjectDetailModal
          bucketName={selectedBucketName}
          objectKey={selectedObjectKey}
          onClose={() => setSelectedObjectKey(null)}
        />
      )}
    </div>
  );
}
