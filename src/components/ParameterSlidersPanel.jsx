/**
 * ParameterSlidersPanel – Step 3: "Parameter Tuning"
 *
 * Interactive sliders for all simulation parameters.
 * Each slider shows:
 *  • Current value
 *  • Min/max range
 *  • Impact indicator (green / amber / red dot)
 *  • Explanation of the parameter's effect
 *
 * Changes propagate immediately to AppContext → ShardNodeExplorer reacts.
 */

import React from 'react';
import { useApp } from '../context/AppContext';

// ─── Parameter definitions ────────────────────────────────────────────────────
const PARAM_DEFS = [
  {
    key:   'shardCount',
    label: 'Shard Count',
    min:   1,
    max:   16,
    step:  1,
    unit:  '',
    group: 'Cluster',
    desc:  'Number of data shards. More shards = higher fan-out parallelism, but more merge overhead and tail-latency exposure.',
    impactFn: (v) => v > 8 ? 'high' : v > 4 ? 'medium' : 'low',
  },
  {
    key:   'nodeCount',
    label: 'Node Count',
    min:   1,
    max:   8,
    step:  1,
    unit:  '',
    group: 'Cluster',
    desc:  'Physical nodes in the cluster. Shards are round-robin distributed. More nodes → better parallelism but more network hops.',
    impactFn: (v) => v > 5 ? 'high' : v > 2 ? 'medium' : 'low',
  },
  {
    key:   'replicationFactor',
    label: 'Replication Factor',
    min:   1,
    max:   3,
    step:  1,
    unit:  '×',
    group: 'Cluster',
    desc:  'How many nodes hold each shard copy. Higher replication improves read availability but increases write overhead and storage.',
    impactFn: (v) => v === 3 ? 'high' : v === 2 ? 'medium' : 'low',
  },
  {
    key:   'efSearch',
    label: 'efSearch (HNSW)',
    min:   10,
    max:   500,
    step:  10,
    unit:  '',
    group: 'Query',
    desc:  'Exploration breadth of the HNSW graph traversal. Higher values improve recall at the cost of compute — key lever for the latency/recall trade-off.',
    impactFn: (v) => v > 200 ? 'high' : v > 80 ? 'medium' : 'low',
  },
  {
    key:   'filterStrictness',
    label: 'Filter Strictness',
    min:   0,
    max:   1,
    step:  0.05,
    unit:  '%',
    group: 'Query',
    desc:  'How restrictive the price filter is. 0 = no filter applied. 1 = extremely strict — very few products match. High strictness shrinks the HNSW subgraph and may trigger brute-force fallback.',
    impactFn: (v) => v > 0.65 ? 'high' : v > 0.3 ? 'medium' : 'low',
    format: (v) => `${Math.round(v * 100)}%`,
  },
];

// ─── Impact dot ──────────────────────────────────────────────────────────────
function ImpactDot({ level }) {
  const color =
    level === 'high'   ? 'bg-rose-500' :
    level === 'medium' ? 'bg-amber-500' :
                         'bg-emerald-500';
  return (
    <span
      title={`Impact: ${level}`}
      className={`inline-block w-2 h-2 rounded-full ${color} shrink-0 mt-0.5`}
    />
  );
}

// ─── Impact bar (visual feedback) ────────────────────────────────────────────
function ImpactBar({ level }) {
  const width  = level === 'high' ? '90%' : level === 'medium' ? '55%' : '20%';
  const color  =
    level === 'high'   ? '#EF4444' :
    level === 'medium' ? '#F59E0B' : '#10B981';
  return (
    <div className="h-1 bg-slate-700 rounded-full overflow-hidden w-full">
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width, background: color }}
      />
    </div>
  );
}

// ─── Single slider ────────────────────────────────────────────────────────────
function ParamSlider({ def, value, onChange }) {
  const impact  = def.impactFn(value);
  const display = def.format ? def.format(value) : value;

  return (
    <div className="rounded-xl border border-slate-700/60 bg-slate-800/40 p-4">
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <ImpactDot level={impact} />
          <span className="text-sm font-semibold text-white">{def.label}</span>
          {def.group === 'Query' && (
            <span className="px-1.5 py-0.5 rounded text-[9px] bg-indigo-900/50
              border border-indigo-800 text-indigo-400 font-medium">
              QUERY
            </span>
          )}
        </div>
        <span className="text-base font-bold text-white tabular-nums shrink-0">
          {display}{def.unit && def.unit !== '%' ? ` ${def.unit}` : ''}
        </span>
      </div>

      {/* Slider */}
      <input
        type="range"
        min={def.min}
        max={def.max}
        step={def.step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full mb-2"
        style={{
          background: `linear-gradient(to right, #6366f1 0%, #6366f1 ${
            ((value - def.min) / (def.max - def.min)) * 100
          }%, #334155 ${
            ((value - def.min) / (def.max - def.min)) * 100
          }%, #334155 100%)`,
        }}
      />

      {/* Range labels */}
      <div className="flex justify-between text-[10px] text-slate-600 mb-2">
        <span>{def.format ? def.format(def.min) : def.min}</span>
        <span>{def.format ? def.format(def.max) : def.max}</span>
      </div>

      {/* Impact bar */}
      <ImpactBar level={impact} />

      {/* Description */}
      <p className="text-xs text-slate-500 mt-2 leading-relaxed">{def.desc}</p>
    </div>
  );
}

// ─── Quick preset buttons ─────────────────────────────────────────────────────
const PRESETS = [
  {
    name:   'Small Cluster',
    values: { shardCount: 2, nodeCount: 2, efSearch: 80, filterStrictness: 0.2, replicationFactor: 1 },
  },
  {
    name:   'Typical Production',
    values: { shardCount: 4, nodeCount: 3, efSearch: 128, filterStrictness: 0.4, replicationFactor: 1 },
  },
  {
    name:   'High Recall',
    values: { shardCount: 4, nodeCount: 3, efSearch: 400, filterStrictness: 0.5, replicationFactor: 2 },
  },
  {
    name:   'Strict Filter Stress',
    values: { shardCount: 8, nodeCount: 4, efSearch: 200, filterStrictness: 0.85, replicationFactor: 1 },
  },
];

// ─── Main Component ───────────────────────────────────────────────────────────
export default function ParameterSlidersPanel({ embedded = false }) {
  const { params, updateParam } = useApp();

  const applyPreset = (preset) => {
    Object.entries(preset.values).forEach(([k, v]) => updateParam(k, v));
  };

  const groups = ['Cluster', 'Query'];

  return (
    <div className={`${embedded ? '' : 'h-full overflow-y-auto p-5 '}flex flex-col gap-5 animate-fade-in`}>
      {/* ── Header ── */}
      {!embedded && (
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-900/40
            border border-violet-800/60 text-violet-300 text-xs font-medium mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
            Step 4 of 6 — Parameter Tuning
          </div>
          <h2 className="text-xl font-bold text-white">Cluster & Query Parameters</h2>
          <p className="text-slate-400 text-xs mt-1 leading-relaxed">
            Adjust the sliders below. The cluster diagram and metrics update live.
            Impact dots show: <span className="text-emerald-400">● low</span>{' '}
            <span className="text-amber-400">● medium</span>{' '}
            <span className="text-rose-400">● high</span> effect on system behaviour.
          </p>
        </div>
      )}

      {/* ── Presets ── */}
      <div>
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
          Quick Presets
        </p>
        <div className="grid grid-cols-2 gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.name}
              onClick={() => applyPreset(p)}
              className="text-left rounded-lg border border-slate-700 bg-slate-800/40
                hover:bg-slate-700/60 px-3 py-2 transition-all"
            >
              <p className="text-xs font-semibold text-slate-200">{p.name}</p>
              <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                {p.values.shardCount}s · {p.values.nodeCount}n · ef={p.values.efSearch} ·{' '}
                filter={Math.round(p.values.filterStrictness * 100)}%
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* ── Sliders by group ── */}
      {groups.map((group) => (
        <div key={group}>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3
            flex items-center gap-2">
            <span className="w-4 h-px bg-slate-700" />
            {group} Settings
            <span className="flex-1 h-px bg-slate-700" />
          </p>
          <div className="flex flex-col gap-3">
            {PARAM_DEFS.filter((d) => d.group === group).map((def) => (
              <ParamSlider
                key={def.key}
                def={def}
                value={params[def.key]}
                onChange={(v) => updateParam(def.key, v)}
              />
            ))}
          </div>
        </div>
      ))}

      {/* ── Current config summary ── */}
      <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
          Current Configuration
        </p>
        <div className="font-mono text-xs text-slate-300 space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-500">shardCount</span>
            <span className="text-indigo-300">{params.shardCount}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">nodeCount</span>
            <span className="text-indigo-300">{params.nodeCount}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">replicationFactor</span>
            <span className="text-indigo-300">{params.replicationFactor}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">efSearch</span>
            <span className="text-amber-300">{params.efSearch}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">filterStrictness</span>
            <span className="text-amber-300">{params.filterStrictness}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
