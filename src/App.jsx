/**
 * App.jsx – Weaviate Hybrid Query Troubleshooting Explorer
 *
 * Layout (two-column):
 *  Left  (44%): Tutorial step panel — changes per step
 *  Right (56%): Hybrid pipeline diagram + scenario comparison + key levers
 *
 * Steps:
 *  0  → IntroPanel
 *  1  → Observation1Panel
 *  2  → SolutionAPanel
 *  3  → Observation2Panel
 *  4  → SolutionBPanel
 *  5  → HypothesisOutcomePanel
 */
import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import StepByStepNarrative    from './components/StepByStepNarrative';
import IntroPanel             from './components/IntroPanel';
import Observation1Panel      from './components/Observation1Panel';
import SolutionAPanel         from './components/SolutionAPanel';
import Observation2Panel      from './components/Observation2Panel';
import SolutionBPanel         from './components/SolutionBPanel';
import HypothesisOutcomePanel from './components/HypothesisOutcomePanel';

// ─── Hybrid pipeline diagram ──────────────────────────────────────────────────
function HybridPipelineDiagram() {
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
      <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-3">
        Hybrid Query Pipeline
      </p>
      <svg viewBox="0 0 300 278" className="w-full">
        <defs>
          <marker id="arr" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <polygon points="0 0, 6 3, 0 6" fill="#475569" />
          </marker>
        </defs>

        {/* Query string */}
        <rect x="50" y="6" width="200" height="26" rx="6" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />
        <text x="150" y="23" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontFamily="JetBrains Mono, monospace">
          "Blue iPhone below $500"
        </text>

        {/* ↓ */}
        <line x1="150" y1="32" x2="150" y2="44" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arr)" />

        {/* hybrid() entry */}
        <rect x="85" y="46" width="130" height="24" rx="6" fill="#1e1b4b" stroke="#6366f1" strokeWidth="1.5" />
        <text x="150" y="62" textAnchor="middle" fill="#a5b4fc" fontSize="9" fontFamily="JetBrains Mono, monospace">
          .query.hybrid()
        </text>

        {/* Split */}
        <line x1="110" y1="70" x2="65" y2="94" stroke="#475569" strokeWidth="1" />
        <line x1="190" y1="70" x2="235" y2="94" stroke="#475569" strokeWidth="1" />
        <text x="150" y="86" textAnchor="middle" fill="#334155" fontSize="8" fontFamily="Inter, sans-serif" fontStyle="italic">
          parallel
        </text>

        {/* BM25 */}
        <rect x="8" y="94" width="104" height="46" rx="6" fill="#1c1200" stroke="#F59E0B" strokeWidth="1.5" />
        <text x="60" y="112" textAnchor="middle" fill="#F59E0B" fontSize="9" fontFamily="Inter, sans-serif" fontWeight="600">BM25</text>
        <text x="60" y="124" textAnchor="middle" fill="#92400e" fontSize="8" fontFamily="Inter, sans-serif">Inverted index</text>
        <text x="60" y="134" textAnchor="middle" fill="#92400e" fontSize="8" fontFamily="Inter, sans-serif">keyword scores</text>

        {/* HNSW */}
        <rect x="188" y="94" width="104" height="46" rx="6" fill="#0d0d2e" stroke="#6366f1" strokeWidth="1.5" />
        <text x="240" y="112" textAnchor="middle" fill="#818cf8" fontSize="9" fontFamily="Inter, sans-serif" fontWeight="600">HNSW</text>
        <text x="240" y="124" textAnchor="middle" fill="#3730a3" fontSize="8" fontFamily="Inter, sans-serif">Vector graph</text>
        <text x="240" y="134" textAnchor="middle" fill="#3730a3" fontSize="8" fontFamily="Inter, sans-serif">semantic scores</text>

        {/* Converge */}
        <line x1="60" y1="140" x2="128" y2="164" stroke="#475569" strokeWidth="1" />
        <line x1="240" y1="140" x2="172" y2="164" stroke="#475569" strokeWidth="1" />

        {/* Filter */}
        <rect x="78" y="164" width="144" height="30" rx="6" fill="#150b2e" stroke="#a78bfa" strokeWidth="1.5" />
        <text x="150" y="177" textAnchor="middle" fill="#a78bfa" fontSize="9" fontFamily="Inter, sans-serif" fontWeight="600">Filter</text>
        <text x="150" y="189" textAnchor="middle" fill="#6d28d9" fontSize="8" fontFamily="Inter, sans-serif">
          price &lt; 500 — bitmap
        </text>

        {/* ↓ */}
        <line x1="150" y1="194" x2="150" y2="206" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arr)" />

        {/* RRF Merge */}
        <rect x="78" y="208" width="144" height="30" rx="6" fill="#052e16" stroke="#10B981" strokeWidth="1.5" />
        <text x="150" y="221" textAnchor="middle" fill="#10B981" fontSize="9" fontFamily="Inter, sans-serif" fontWeight="600">RRF Merge</text>
        <text x="150" y="233" textAnchor="middle" fill="#065f46" fontSize="8" fontFamily="Inter, sans-serif">
          Σ 1/(k + rank_i)
        </text>

        {/* ↓ */}
        <line x1="150" y1="238" x2="150" y2="250" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arr)" />

        {/* Results */}
        <rect x="105" y="252" width="90" height="22" rx="6" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />
        <text x="150" y="267" textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="Inter, sans-serif">
          Ranked Results
        </text>
      </svg>
    </div>
  );
}

// ─── Right sidebar ────────────────────────────────────────────────────────────
function RightSidebar() {
  const { scenarioData, currentStep, setCurrentStep, params, updateParam } = useApp();

  return (
    <div className="h-full overflow-y-auto flex flex-col">

      {/* ── Hybrid pipeline ── */}
      <div className="p-4 border-b border-slate-800 shrink-0">
        <HybridPipelineDiagram />
      </div>

      {/* ── Scenario comparison ── */}
      {scenarioData.length > 0 && (
        <div className="p-4 border-b border-slate-800">
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Query Scenario Comparison
          </p>
          <div className="space-y-3">
            {scenarioData.map((d, i) => {
              const shorts = ['Broken', 'Fixed', 'Optimal'];
              const maxP99 = Math.max(...scenarioData.map((s) => s.p99));
              return (
                <div key={d.scenario} className={`rounded-lg border p-2.5 transition-all ${
                  i === 0 ? 'border-rose-800/40 bg-rose-950/10' :
                  i === 1 ? 'border-amber-800/40 bg-amber-950/10' :
                            'border-emerald-800/40 bg-emerald-950/10'
                }`}>
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-[10px] font-semibold flex items-center gap-1.5" style={{ color: d.color }}>
                      <span className="w-2 h-2 rounded-full" style={{ background: d.color }} />
                      {shorts[i]}
                    </span>
                    <div className="flex gap-2 text-[10px] font-mono">
                      <span className="text-slate-500">P99</span>
                      <span className="font-bold text-slate-200">{d.p99}ms</span>
                    </div>
                  </div>
                  <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden mb-1.5">
                    <div className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${(d.p99 / maxP99) * 100}%`, background: d.color }} />
                  </div>
                  <div className="flex justify-between text-[9px] text-slate-500">
                    <span>precision: <span className="font-mono" style={{ color: d.color }}>{Math.round(d.precision * 100)}%</span></span>
                    <span>recall: <span className="font-mono text-slate-400">{Math.round(d.recall * 100)}%</span></span>
                  </div>
                </div>
              );
            })}
          </div>
          {scenarioData[0] && scenarioData[2] && (
            <div className="mt-3 rounded-lg bg-emerald-950/30 border border-emerald-800/40 px-3 py-2 text-center">
              <p className="text-[10px] text-emerald-300/80">
                P99 improvement: <strong>{scenarioData[0].p99}ms → {scenarioData[2].p99}ms</strong>{' '}
                <span className="text-emerald-400 font-bold">
                  (−{Math.round((1 - scenarioData[2].p99 / scenarioData[0].p99) * 100)}%)
                </span>
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── Key levers ── */}
      <div className="p-4 flex flex-col gap-5">
        <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
          Key Levers
        </p>

        {/* efSearch */}
        <div className="flex flex-col gap-2">
          <div className="flex justify-between items-center">
            <span className="text-xs font-semibold text-white">efSearch</span>
            <span className="text-xs font-mono font-bold text-indigo-300">{params.efSearch}</span>
          </div>
          <input
            type="range" min="10" max="500" step="10"
            value={params.efSearch}
            onChange={(e) => updateParam('efSearch', Number(e.target.value))}
            className="w-full"
            style={{
              background: `linear-gradient(to right, #6366f1 0%, #6366f1 ${
                ((params.efSearch - 10) / 490) * 100
              }%, #334155 ${((params.efSearch - 10) / 490) * 100}%, #334155 100%)`,
            }}
          />
          <div className="flex justify-between text-[9px] text-slate-600">
            <span>10 — fast, lower recall</span>
            <span>500 — slow, higher recall</span>
          </div>
          <p className="text-[10px] text-slate-500 leading-relaxed">
            Controls HNSW graph traversal depth — the primary latency lever.
            Weaviate default: <code className="text-slate-400">ef = -1</code> → resolves to <code className="text-slate-400">max(limit × 2, 100)</code> at query time.
            Reducing to 128 gives ~40–60% P99 reduction with minimal recall loss.
          </p>
        </div>

        {/* filterStrictness */}
        <div className="flex flex-col gap-2">
          <div className="flex justify-between items-center">
            <span className="text-xs font-semibold text-white">Filter Strictness</span>
            <span className={`text-xs font-mono font-bold ${
              params.filterStrictness > 0.6 ? 'text-amber-400' : 'text-indigo-300'
            }`}>
              {Math.round(params.filterStrictness * 100)}%
            </span>
          </div>
          <input
            type="range" min="0" max="1" step="0.05"
            value={params.filterStrictness}
            onChange={(e) => updateParam('filterStrictness', Number(e.target.value))}
            className="w-full"
            style={{
              background: `linear-gradient(to right, #6366f1 0%, #6366f1 ${
                params.filterStrictness * 100
              }%, #334155 ${params.filterStrictness * 100}%, #334155 100%)`,
            }}
          />
          <div className="flex justify-between text-[9px] text-slate-600">
            <span>0% — no filter</span>
            <span>100% — very strict</span>
          </div>
          <p className="text-[10px] text-slate-500 leading-relaxed">
            {params.filterStrictness > 0.6
              ? '⚠ Very strict filter — few products match. Below ~20% selectivity, Weaviate may fall back to brute-force scan instead of HNSW traversal.'
              : 'How restrictive the price filter is. 0% = no filter applied. Higher values mean fewer products match, reducing the HNSW subgraph.'}
          </p>
        </div>

      </div>
    </div>
  );
}

// ─── Layout ───────────────────────────────────────────────────────────────────
function AppLayout() {
  const { currentStep } = useApp();

  const panels = [
    <IntroPanel             key="intro"      />,
    <Observation1Panel      key="obs1"       />,
    <SolutionAPanel         key="sol-a"      />,
    <Observation2Panel      key="obs2"       />,
    <SolutionBPanel         key="sol-b"      />,
  ];

  return (
    <div className="min-h-screen h-full bg-slate-950 text-slate-100 flex flex-col font-sans">

      {/* ── Header ── */}
      <header className="border-b border-slate-800 px-6 py-3 flex items-center
        bg-slate-900/90 backdrop-blur-sm z-50 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600
            flex items-center justify-center shadow-lg shadow-indigo-900/30">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="none"
              stroke="currentColor" strokeWidth={2.5}>
              <path d="M12 2L2 7l10 5 10-5-10-5z" />
              <path d="M2 17l10 5 10-5" />
              <path d="M2 12l10 5 10-5" />
            </svg>
          </div>
          <div>
            <h1 className="text-sm font-bold text-white leading-tight">
              Weaviate · Hybrid Query Troubleshooting
            </h1>
            <p className="text-[10px] text-slate-500">
              <code className="font-mono">Product.query.hybrid(query="Blue iPhone below $500")</code>
            </p>
          </div>
        </div>
      </header>

      {/* ── Stepper ── */}
      <StepByStepNarrative />

      {/* ── Main two-column content ── */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <div className="w-[44%] border-r border-slate-800 overflow-y-auto">
          {panels[currentStep]}
        </div>
        <div className="flex-1 overflow-y-auto bg-slate-900/20">
          <RightSidebar />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppLayout />
    </AppProvider>
  );
}
