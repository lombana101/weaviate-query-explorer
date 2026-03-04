/**
 * Observation2Panel – Step 4: P99 Latency ~800ms
 *
 * Explains the anatomy of a hybrid query execution and lists
 * 5 root-cause hypotheses for the observed P99.
 */
import React, { useState } from 'react';
import { useApp } from '../context/AppContext';

// ─── Latency sources conceptual diagram ──────────────────────────────────────
function LatencySourcesDiagram({ shardCount }) {
  const displayShards = Math.min(shardCount, 6);

  const COST_DRIVERS = [
    {
      color:  '#EF4444',
      label:  'HNSW Traversal',
      body:   'Dominant cost. Scales with efSearch — the size of the candidate list explored during graph search. Reducing ef is the highest-leverage latency fix.',
    },
    {
      color:  '#F59E0B',
      label:  'BM25 + Filter',
      body:   'Relatively fixed. Inverted index keyword scan + roaring bitmap construction for the price filter. Fast in modern Weaviate (v1.18+).',
    },
    {
      color:  '#6366f1',
      label:  'Network + Merge',
      body:   'Scales with shard count. Coordinator fans out in parallel then runs RRF merge. Total latency is bounded by the slowest shard, not the average.',
    },
  ];

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900 p-4 flex flex-col gap-4">

      {/* Header + source */}
      <div className="flex justify-between items-start flex-wrap gap-2">
        <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
          Hybrid Query Execution Model
        </p>
        <span className="text-[9px] text-slate-600 italic">
          ref: Weaviate community — 500K obj / 1536d / 3 shards / 32 RPS → p99 = 740ms
        </span>
      </div>

      {/* Execution flow */}
      <div className="flex flex-col items-center gap-1.5">
        {/* Coordinator */}
        <div className="px-4 py-1.5 rounded-lg border border-indigo-700 bg-indigo-950/30 text-xs font-semibold text-indigo-300">
          Coordinator
        </div>

        <div className="flex flex-col items-center">
          <div className="h-3 w-px bg-slate-700" />
          <span className="text-[9px] text-slate-500 italic">fan-out — parallel</span>
          <div className="h-3 w-px bg-slate-700" />
        </div>

        {/* Shards */}
        <div className="flex gap-2 flex-wrap justify-center">
          {Array.from({ length: displayShards }, (_, i) => (
            <div key={i} className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-center">
              <p className="text-[10px] font-mono text-slate-400 mb-1.5">S{i}</p>
              <div className="flex gap-1 justify-center">
                {COST_DRIVERS.map((c) => (
                  <span key={c.label} title={c.label}
                    className="w-2 h-2 rounded-full" style={{ background: c.color }} />
                ))}
              </div>
            </div>
          ))}
          {shardCount > 6 && (
            <div className="rounded-lg border border-slate-700 bg-slate-800/40 px-3 py-2 text-center self-center">
              <p className="text-[10px] text-slate-500">+{shardCount - 6} more</p>
            </div>
          )}
        </div>

        <div className="flex flex-col items-center">
          <div className="h-3 w-px bg-slate-700" />
          <span className="text-[9px] text-rose-400 italic">waits for slowest</span>
          <div className="h-3 w-px bg-slate-700" />
        </div>

        {/* Merge */}
        <div className="px-4 py-1.5 rounded-lg border border-slate-600 bg-slate-800 text-xs text-slate-300">
          RRF Merge → Result
        </div>
      </div>

      {/* Cost driver legend */}
      <div className="grid grid-cols-3 gap-2">
        {COST_DRIVERS.map(({ color, label, body }) => (
          <div key={label} className="rounded-lg border border-slate-700 bg-slate-800/40 p-3">
            <div className="flex items-center gap-1.5 mb-1.5">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: color }} />
              <span className="text-[10px] font-semibold text-slate-300">{label}</span>
            </div>
            <p className="text-[10px] text-slate-500 leading-relaxed">{body}</p>
          </div>
        ))}
      </div>

      {/* Tail latency callout */}
      <div className="flex items-start gap-2 rounded-lg bg-rose-900/20 border border-rose-800/40 px-3 py-2">
        <span className="text-rose-400 shrink-0 text-xs">⚠</span>
        <p className="text-[10px] text-rose-300/80 leading-relaxed">
          <strong>P99 multiplier:</strong> The coordinator waits for the <em>slowest shard</em>.
          With {shardCount} shards, there's a {shardCount}× chance of hitting a slow outlier.
          P99 is typically <strong>3–7× the median</strong>. Tail latency is the core distributed systems problem here.
        </p>
      </div>
    </div>
  );
}

// ─── Hypothesis card ──────────────────────────────────────────────────────────
function HypothesisCard({ num, title, likelihood, body, signals, color, accent, onClick, active }) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left rounded-xl border ${accent} p-4 transition-all
        ${active ? 'bg-slate-800/60' : 'bg-slate-800/20 hover:bg-slate-800/40'}`}
    >
      <div className="flex items-start gap-3">
        <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${color}`}>
          H{num}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-white">{title}</span>
            <span className={`px-2 py-0.5 rounded-full text-[9px] font-semibold ${
              likelihood === 'High'   ? 'bg-rose-900/50 text-rose-300 border border-rose-800' :
              likelihood === 'Medium' ? 'bg-amber-900/50 text-amber-300 border border-amber-800' :
                                       'bg-slate-700 text-slate-400 border border-slate-600'
            }`}>
              {likelihood} likelihood
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">{body}</p>
          {active && signals && (
            <div className="mt-2 flex flex-col gap-1">
              <p className="text-[10px] font-semibold text-slate-500 uppercase">Signals to check</p>
              {signals.map((s, i) => (
                <span key={i} className="text-[10px] text-slate-500 flex items-start gap-1">
                  <span className="text-slate-600 shrink-0">→</span> {s}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </button>
  );
}

const HYPOTHESES = [
  {
    title:      'HNSW efSearch is too high',
    likelihood: 'High',
    color:      'bg-rose-900/60 text-rose-300',
    accent:     'border-rose-800/50',
    body:       'ef defaults to -1 (dynamic), resolving to max(limit × 2, 100) at query time. A high limit silently inflates ef — e.g. limit=200 → ef=400. Teams may also have explicitly set ef in the schema for accuracy, forgetting the latency cost. Each unit of ef adds ~0.14ms per shard.',
    signals:    ['Check: GET /v1/schema → vectorIndexConfig.ef (is it -1 or explicitly set?)', 'Check the query limit — if limit=100+, dynamic ef is already ≥ 200', 'Run a query with ef=50 vs ef=400 and compare — Avg latency ≈ ef × 0.14ms + constants'],
  },
  {
    title:      'BM25 scanning all queryProperties by default',
    likelihood: 'High',
    color:      'bg-amber-900/60 text-amber-300',
    accent:     'border-amber-800/50',
    body:       'In hybrid mode, if queryProperties is not explicitly set, Weaviate\'s BM25 phase scans every indexed text property in the collection. On a large corpus with multiple text fields (e.g. name, description, tags, category), this multiplies inverted index lookups across all shards, making BM25 the bottleneck rather than HNSW.',
    signals:    ['Check if queryProperties is set in the hybrid() call', 'Count indexed text properties via GET /v1/schema', 'Compare hybrid vs vector-only latency at the same ef — a large gap points to BM25 overhead'],
  },
  {
    title:      'Fan-out across too many shards',
    likelihood: 'Medium',
    color:      'bg-violet-900/60 text-violet-300',
    accent:     'border-violet-800/50',
    body:       'Every query fans out to ALL shards in parallel. The coordinator waits for the slowest shard (tail latency). With many shards, the P99/avg multiplier grows. Merge overhead also scales linearly with shard count.',
    signals:    ['Check: shard count per collection (GET /v1/schema)', 'Measure per-shard latency vs aggregate — is one shard slow?', 'Is shard count proportional to data size?'],
  },
  {
    title:      'Resource contention: CPU / Memory',
    likelihood: 'Medium',
    color:      'bg-blue-900/60 text-blue-300',
    accent:     'border-blue-800/50',
    body:       'HNSW traversal is CPU-bound. If the node is CPU-saturated (other queries, batch imports, backup) P99 spikes. If the HNSW graph doesn\'t fit in RAM, disk I/O causes latency spikes (50–100× slower).',
    signals:    ['Monitor: CPU %, memory usage, disk IOPS during query load', 'Weaviate metric: weaviate_go_memstats_heap_inuse_bytes', 'Check if HNSW index fits in GOMEMLIMIT'],
  },
  {
    title:      'BM25 index not optimised for query patterns',
    likelihood: 'Low',
    color:      'bg-slate-700 text-slate-300',
    accent:     'border-slate-600',
    body:       'If the inverted index is large (many distinct terms, high cardinality fields) or uses suboptimal tokenisation, BM25 scoring can be slow. Less likely to cause 800ms alone, but compounds with other issues.',
    signals:    ['Check tokenisation config per text property', 'Profile BM25-only query (alpha=0) vs vector-only (alpha=1)', 'Look for large text properties with field-level tokenisation'],
  },
];

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function Observation2Panel() {
  const { params, setCurrentStep } = useApp();
  const [activeH, setActiveH] = useState(null);

  return (
    <div className="h-full overflow-y-auto p-5 flex flex-col gap-5 animate-fade-in">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-900/40
          border border-amber-800/60 text-amber-300 text-xs font-medium mb-2">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
          Observation 2 — P99 Latency
        </div>
        <h2 className="text-xl font-bold text-white">
          Why is P99 Latency ~800ms?
        </h2>
      </div>

      {/* ── Key metric callout ── */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-rose-800/50 bg-rose-950/20 p-3 text-center">
          <p className="text-2xl font-bold text-rose-400 tabular-nums">800ms</p>
          <p className="text-[10px] text-rose-300/70 mt-0.5">Reported P99</p>
        </div>
        <div className="rounded-xl border border-slate-700 bg-slate-800/30 p-3 text-center">
          <p className="text-2xl font-bold text-slate-300 tabular-nums">~200ms</p>
          <p className="text-[10px] text-slate-500 mt-0.5">Implied average</p>
        </div>
        <div className="rounded-xl border border-emerald-800/50 bg-emerald-950/20 p-3 text-center">
          <p className="text-2xl font-bold text-emerald-400 tabular-nums">&lt;200ms</p>
          <p className="text-[10px] text-emerald-300/70 mt-0.5">Target P99 SLA</p>
        </div>
      </div>

      {/* ── Latency breakdown ── */}
      <LatencySourcesDiagram shardCount={params.shardCount} />

      {/* ── Hypotheses ── */}
      <div>
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
          <span className="flex-1 h-px bg-slate-700" />
          5 Root-Cause Hypotheses
          <span className="flex-1 h-px bg-slate-700" />
        </p>
        <div className="flex flex-col gap-2">
          {HYPOTHESES.map((h, i) => (
            <HypothesisCard
              key={i}
              num={i + 1}
              {...h}
              active={activeH === i}
              onClick={() => setActiveH(activeH === i ? null : i)}
            />
          ))}
        </div>
      </div>

      <button
        onClick={() => setCurrentStep(4)}
        className="w-full py-3 rounded-xl bg-violet-700 hover:bg-violet-600
          text-white text-sm font-bold transition-all"
      >
        Fix B: Step-by-Step Investigation Plan →
      </button>
    </div>
  );
}
