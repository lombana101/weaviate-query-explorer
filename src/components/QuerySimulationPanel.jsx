/**
 * QuerySimulationPanel – Step 2: "Query Strategies"
 *
 * Lets users:
 *  1. Select a query type (vector / pre-filter / post-filter / hybrid)
 *  2. See an explanation of the strategy with pros/cons
 *  3. Hit "Run Query" to trigger the animated fan-out
 *  4. Review aggregate and per-shard metrics
 */

import React from 'react';
import { useApp } from '../context/AppContext';
import { QUERY_COLORS, QUERY_LABELS, getQueryTypeInfo } from '../simulation/engine';
import MetricCard from './shared/MetricCard';

// ─── Query type selector button ───────────────────────────────────────────────
function QueryTypeButton({ qt, active, onClick }) {
  const color  = QUERY_COLORS[qt];
  const label  = QUERY_LABELS[qt];
  return (
    <button
      onClick={onClick}
      style={{ borderColor: active ? color : undefined }}
      className={`w-full text-left rounded-xl border p-3 transition-all duration-200 ${
        active
          ? 'bg-slate-800 shadow-md'
          : 'border-slate-700 bg-slate-800/30 hover:bg-slate-800/60'
      }`}
    >
      <div className="flex items-center gap-2">
        <span
          className="w-3 h-3 rounded-full shrink-0"
          style={{ background: color }}
        />
        <span className={`text-sm font-semibold ${active ? 'text-white' : 'text-slate-400'}`}>
          {label}
        </span>
      </div>
    </button>
  );
}

// ─── Pros / Cons list ─────────────────────────────────────────────────────────
function ProConList({ items, type }) {
  return (
    <ul className="space-y-1">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-1.5 text-xs text-slate-400">
          <span className={type === 'pro' ? 'text-emerald-400 mt-0.5' : 'text-rose-400 mt-0.5'}>
            {type === 'pro' ? '✓' : '✗'}
          </span>
          {item}
        </li>
      ))}
    </ul>
  );
}

// ─── Algorithm trace ──────────────────────────────────────────────────────────
function AlgoTrace({ algo }) {
  return (
    <div className="rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 mt-2">
      <p className="text-[10px] font-semibold text-indigo-400 uppercase tracking-wider mb-1">
        Execution Path
      </p>
      <p className="text-xs text-slate-400 font-mono leading-relaxed">{algo}</p>
    </div>
  );
}

// ─── Result row for per-shard table ──────────────────────────────────────────
function ShardRow({ shard, color }) {
  const recallPct = Math.round(shard.recall * 100);
  return (
    <tr className="border-t border-slate-700/60">
      <td className="py-1.5 px-3 font-mono text-xs text-slate-300">{shard.label}</td>
      <td className="py-1.5 px-3 text-xs text-slate-500">N{shard.nodeId}</td>
      <td className="py-1.5 px-3 text-xs tabular-nums font-semibold" style={{ color }}>
        {shard.latency} ms
      </td>
      <td className="py-1.5 px-3 text-xs">
        <div className="flex items-center gap-1.5">
          <div className="flex-1 bg-slate-700 rounded-full h-1.5 overflow-hidden w-16">
            <div
              className="h-1.5 rounded-full transition-all duration-700"
              style={{ width: `${recallPct}%`, background: color }}
            />
          </div>
          <span className="tabular-nums text-slate-300 w-8 text-right">{recallPct}%</span>
        </div>
      </td>
      <td className="py-1.5 px-3 text-xs text-slate-500 tabular-nums">
        {shard.vectorCount?.toLocaleString()}
      </td>
    </tr>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function QuerySimulationPanel({ embedded = false }) {
  const { queryType, setQueryType, isSimulating, simulationResult, runQuery } = useApp();

  const info   = getQueryTypeInfo(queryType);
  const color  = QUERY_COLORS[queryType];
  const result = simulationResult;

  return (
    <div className={`${embedded ? '' : 'h-full overflow-y-auto p-5 '}flex flex-col gap-4 animate-fade-in`}>
      {/* ── Header ── */}
      {!embedded && (
        <div>
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-medium mb-2"
            style={{ borderColor: `${color}60`, color, background: `${color}15` }}
          >
            <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: color }} />
            Step 3 of 6 — Query Strategies
          </div>
          <h2 className="text-xl font-bold text-white">Query Simulation</h2>
          <p className="text-slate-400 text-xs mt-1">
            Choose a strategy and run a query to see fan-out, latency, and recall across all shards.
          </p>
        </div>
      )}

      {/* ── Query type selector ── */}
      <div>
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
          Select Strategy
        </p>
        <div className="grid grid-cols-2 gap-2">
          {['vector', 'preFilter', 'postFilter', 'hybrid'].map((qt) => (
            <QueryTypeButton
              key={qt}
              qt={qt}
              active={queryType === qt}
              onClick={() => setQueryType(qt)}
            />
          ))}
        </div>
      </div>

      {/* ── Strategy info card ── */}
      <div
        className="rounded-xl border p-4 transition-all duration-300"
        style={{ borderColor: `${color}50`, background: `${color}08` }}
      >
        <p className="text-sm font-bold text-white mb-0.5">{info.title}</p>
        <p className="text-xs text-slate-400 mb-3 leading-relaxed">{info.tagline}</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider mb-1">Pros</p>
            <ProConList items={info.pros} type="pro" />
          </div>
          <div>
            <p className="text-[10px] font-semibold text-rose-400 uppercase tracking-wider mb-1">Cons</p>
            <ProConList items={info.cons} type="con" />
          </div>
        </div>
        <AlgoTrace algo={info.algo} />
      </div>

      {/* ── Run button ── */}
      <button
        onClick={runQuery}
        disabled={isSimulating}
        style={{ background: isSimulating ? undefined : color }}
        className={`w-full py-3 rounded-xl text-white text-sm font-bold
          transition-all duration-200 shadow-lg disabled:opacity-50
          disabled:cursor-not-allowed ${isSimulating ? 'bg-slate-700' : 'hover:opacity-90'}`}
      >
        {isSimulating ? (
          <span className="flex items-center justify-center gap-2">
            <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            Simulating fan-out…
          </span>
        ) : (
          '▶ Run Query'
        )}
      </button>

      {/* ── Aggregate results ── */}
      {result && !isSimulating && (
        <div className="animate-slide-up">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Aggregate Results
          </p>
          <div className="grid grid-cols-3 gap-2 mb-3">
            <MetricCard
              label="Total Latency"
              value={result.totalLatency}
              unit="ms"
              color="text-white"
            />
            <MetricCard
              label="Merged Recall"
              value={`${(result.mergedRecall * 100).toFixed(1)}`}
              unit="%"
              color={result.mergedRecall > 0.85 ? 'text-emerald-400' : 'text-amber-400'}
            />
            <MetricCard
              label="Fan-out"
              value={result.fanOutDegree}
              unit="shards"
              color="text-indigo-400"
            />
          </div>

          {/* ── Per-shard table ── */}
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Per-Shard Detail
          </p>
          <div className="rounded-xl border border-slate-700 overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-800/80">
                  {['Shard', 'Node', 'Latency', 'Recall', 'Vectors'].map((h) => (
                    <th key={h} className="py-2 px-3 text-left text-[10px] font-semibold
                      text-slate-500 uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.shards.map((s) => (
                  <ShardRow key={s.shardId} shard={s} color={color} />
                ))}
              </tbody>
            </table>
          </div>

          {/* ── Slowest shard callout ── */}
          {(() => {
            const slowest = result.shards.reduce((a, b) => a.latency > b.latency ? a : b);
            return (
              <div className="mt-2 flex items-start gap-2 rounded-lg bg-amber-900/20 border
                border-amber-800/40 px-3 py-2">
                <span className="text-amber-400 text-sm">⚠</span>
                <p className="text-xs text-amber-300/80">
                  <strong>Tail latency bottleneck:</strong> {slowest.label} on N{slowest.nodeId}{' '}
                  is the slowest shard at <strong>{slowest.latency} ms</strong>. The coordinator must
                  wait for every shard — this is the fan-out tax.
                </p>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
