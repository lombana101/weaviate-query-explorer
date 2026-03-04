/**
 * IntroPanel – Step 1: Customer Scenario
 *
 * Presents the interview brief: the actual query, context, and two observations.
 * Acts as an executive summary / agenda slide for the presentation.
 */
import React from 'react';
import { useApp } from '../context/AppContext';

function CodeBlock({ children, label }) {
  return (
    <div className="rounded-xl border border-slate-700 overflow-hidden">
      {label && (
        <div className="px-4 py-2 bg-slate-800 border-b border-slate-700 flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          <span className="text-xs text-slate-400 ml-2 font-mono">{label}</span>
        </div>
      )}
      <pre className="bg-slate-950 px-5 py-4 text-xs font-mono text-slate-200 overflow-x-auto leading-relaxed">
        {children}
      </pre>
    </div>
  );
}

function ObservationCard({ num, color, borderColor, title, body, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left rounded-xl border ${borderColor} p-4 hover:bg-slate-800/60 transition-all`}
    >
      <div className="flex items-start gap-3">
        <span className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${color}`}>
          {num}
        </span>
        <div>
          <p className="text-sm font-semibold text-white mb-1">{title}</p>
          <p className="text-xs text-slate-400 leading-relaxed">{body}</p>
          <span className="inline-flex items-center gap-1 mt-2 text-xs text-slate-500 hover:text-slate-300">
            Explore →
          </span>
        </div>
      </div>
    </button>
  );
}

export default function IntroPanel() {
  const { setCurrentStep } = useApp();

  return (
    <div className="h-full overflow-y-auto p-6 flex flex-col gap-5 animate-fade-in">

      {/* ── Badge ── */}
      <div className="flex items-center gap-2">
        <span className="px-3 py-1 rounded-full bg-indigo-900/50 border border-indigo-700
          text-indigo-300 text-xs font-semibold">
          Weaviate · Query Troubleshooting
        </span>
        <span className="px-2 py-1 rounded bg-slate-800 text-slate-400 text-[10px]">
          20 min presentation
        </span>
      </div>

      {/* ── Title ── */}
      <div>
        <h2 className="text-2xl font-bold text-white leading-tight">
          Hybrid Query Troubleshooting
        </h2>
        <p className="text-slate-400 text-sm mt-1 leading-relaxed">
          A customer contacts support with two issues after running a hybrid search
          on their <code className="font-mono text-indigo-300 bg-slate-800 px-1 rounded">Product</code> collection.
          We'll diagnose both root causes and provide concrete, actionable solutions.
        </p>
      </div>

      {/* ── The query ── */}
      <div>
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
          Customer's Query
        </p>
        <CodeBlock label="Python · Weaviate Client v4">
{`results = client.collections.get("Product").query.hybrid(
    query="Blue iPhone below $500"
)`}
        </CodeBlock>
      </div>

      {/* ── Two observations ── */}
      <div>
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
          Customer Observations
        </p>
        <div className="flex flex-col gap-3">
          <ObservationCard
            num="1"
            color="bg-rose-900/60 text-rose-300"
            borderColor="border-rose-800/50"
            title="Irrelevant results & products above $500"
            body="The query returns products exceeding $500. Results are not consistently relevant to 'Blue iPhone'. The price constraint appears to be ignored."
            onClick={() => setCurrentStep(1)}
          />
          <ObservationCard
            num="2"
            color="bg-amber-900/60 text-amber-300"
            borderColor="border-amber-800/50"
            title="P99 latency consistently ~800ms"
            body="Query performance is unacceptably slow. P99 tail latency is around 800ms, which is far above the acceptable SLA for a product search API."
            onClick={() => setCurrentStep(3)}
          />
        </div>
      </div>

      <button
        onClick={() => setCurrentStep(1)}
        className="w-full py-3 rounded-xl bg-rose-700 hover:bg-rose-600
          text-white text-sm font-bold transition-all"
      >
        Start with Observation 1: Result Quality →
      </button>
    </div>
  );
}
