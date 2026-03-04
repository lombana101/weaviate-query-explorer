/**
 * Observation1Panel – Step 2: Why results are wrong
 *
 * Explains why `hybrid(query="Blue iPhone below $500")` returns
 * products above $500 and irrelevant items.
 *
 * Root causes:
 *  A) "$500" & "below" are treated as BM25 tokens / vector context,
 *     NOT as a numeric predicate – Weaviate has no NL price parser.
 *  B) alpha defaults to 0.75 (vector-dominant), so BM25 signal for
 *     "Blue iPhone" may be weak if fields aren't BM25-tokenised well.
 *  C) Without a Filter object, all documents are candidates regardless of price.
 */
import React, { useState } from 'react';
import { useApp } from '../context/AppContext';

function CodeBlock({ children, label, highlight }) {
  return (
    <div className="rounded-xl border border-slate-700 overflow-hidden text-xs">
      {label && (
        <div className="px-4 py-2 bg-slate-800 border-b border-slate-700">
          <span className="font-mono text-slate-400">{label}</span>
        </div>
      )}
      <pre className="bg-slate-950 px-4 py-3 font-mono text-slate-300 overflow-x-auto leading-relaxed">
        {children}
      </pre>
    </div>
  );
}

// ─── BM25 Tokenisation Visualiser ────────────────────────────────────────────
function TokenViz({ tokens }) {
  return (
    <div className="flex flex-wrap gap-2">
      {tokens.map(({ text, type }) => (
        <span
          key={text}
          className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border ${
            type === 'good'     ? 'bg-emerald-900/40 border-emerald-700 text-emerald-300' :
            type === 'bad'      ? 'bg-rose-900/40 border-rose-700 text-rose-300' :
            type === 'neutral'  ? 'bg-slate-800 border-slate-600 text-slate-400' :
                                  'bg-amber-900/40 border-amber-700 text-amber-300'
          }`}
        >
          {text}
        </span>
      ))}
    </div>
  );
}

// ─── Score simulation for a fake result ──────────────────────────────────────
const FAKE_RESULTS = [
  { name: 'iPhone 15 Blue 256GB',  price: 899, bm25: 0.82, vector: 0.94, inFilter: false },
  { name: 'Blue iPhone Case Slim', price: 29,  bm25: 0.78, vector: 0.61, inFilter: true  },
  { name: 'Samsung Galaxy Blue',   price: 649, bm25: 0.45, vector: 0.79, inFilter: false },
  { name: 'iPhone SE Blue 64GB',   price: 429, bm25: 0.71, vector: 0.88, inFilter: true  },
  { name: 'Apple AirPods Blue',    price: 179, bm25: 0.55, vector: 0.72, inFilter: true  },
];

function ResultTable() {
  return (
    <div className="rounded-xl border border-slate-700 overflow-hidden text-xs">
      <table className="w-full">
        <thead>
          <tr className="bg-slate-800">
            <th className="text-left py-2 px-3 text-slate-400 font-semibold">Product</th>
            <th className="text-right py-2 px-3 text-slate-400 font-semibold">Price</th>
            <th className="text-right py-2 px-3 text-slate-400 font-semibold">BM25</th>
            <th className="text-right py-2 px-3 text-slate-400 font-semibold">Vector</th>
            <th className="text-center py-2 px-3 text-slate-400 font-semibold">Correct?</th>
          </tr>
        </thead>
        <tbody>
          {FAKE_RESULTS.map((r) => (
            <tr key={r.name} className={`border-t border-slate-700/60 ${r.inFilter ? '' : 'bg-rose-950/20'}`}>
              <td className="py-2 px-3 text-slate-300">{r.name}</td>
              <td className={`py-2 px-3 text-right font-mono font-semibold ${r.inFilter ? 'text-emerald-400' : 'text-rose-400'}`}>
                ${r.price}
              </td>
              <td className="py-2 px-3 text-right text-slate-400 font-mono">{r.bm25.toFixed(2)}</td>
              <td className="py-2 px-3 text-right text-slate-400 font-mono">{r.vector.toFixed(2)}</td>
              <td className="py-2 px-3 text-center">
                {r.inFilter
                  ? <span className="text-emerald-400">✓</span>
                  : <span className="text-rose-400">✗ over $500</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="bg-slate-800/50 px-3 py-2 border-t border-slate-700">
        <p className="text-[10px] text-slate-500">
          Ranked by hybrid score (BM25 × 0.25 + Vector × 0.75). Without a Filter, all 5 products are candidates — 3 exceed $500.
        </p>
      </div>
    </div>
  );
}

// ─── Root cause diagram ───────────────────────────────────────────────────────
function RootCauseDiagram() {
  return (
    <svg viewBox="0 0 480 130" className="w-full">
      <defs>
        <marker id="arr" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <polygon points="0 0, 6 3, 0 6" fill="#475569" />
        </marker>
      </defs>
      {/* Input */}
      <rect x="4" y="40" width="120" height="50" rx="8" fill="#1e293b" stroke="#334155" />
      <text x="64" y="62" textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="Inter">Query string</text>
      <text x="64" y="76" textAnchor="middle" fill="#e2e8f0" fontSize="8" fontFamily="JetBrains Mono">"Blue iPhone</text>
      <text x="64" y="88" textAnchor="middle" fill="#e2e8f0" fontSize="8" fontFamily="JetBrains Mono"> below $500"</text>

      <line x1="124" y1="65" x2="154" y2="65" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arr)" />

      {/* Split */}
      <line x1="174" y1="65" x2="174" y2="30" stroke="#475569" strokeWidth="1" />
      <line x1="174" y1="65" x2="174" y2="100" stroke="#475569" strokeWidth="1" />
      <line x1="174" y1="30" x2="194" y2="30" stroke="#475569" strokeWidth="1" markerEnd="url(#arr)" />
      <line x1="174" y1="100" x2="194" y2="100" stroke="#475569" strokeWidth="1" markerEnd="url(#arr)" />

      {/* BM25 path */}
      <rect x="196" y="8" width="118" height="44" rx="8" fill="#1e1b4b" stroke="#4338ca" />
      <text x="255" y="26" textAnchor="middle" fill="#818cf8" fontSize="9" fontFamily="Inter" fontWeight="600">BM25 Tokeniser</text>
      <text x="255" y="38" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="JetBrains Mono">"blue","iphone",</text>
      <text x="255" y="49" textAnchor="middle" fill="#EF4444" fontSize="8" fontFamily="JetBrains Mono">"below","500" ← not numeric!</text>

      {/* Vector path */}
      <rect x="196" y="78" width="118" height="44" rx="8" fill="#1e1b4b" stroke="#7c3aed" />
      <text x="255" y="96" textAnchor="middle" fill="#a78bfa" fontSize="9" fontFamily="Inter" fontWeight="600">Vector Embedding</text>
      <text x="255" y="108" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="Inter">Semantic direction:</text>
      <text x="255" y="118" textAnchor="middle" fill="#EF4444" fontSize="8" fontFamily="Inter">"below $500" ≈ no price filter</text>

      <line x1="314" y1="30" x2="340" y2="65" stroke="#475569" strokeWidth="1" markerEnd="url(#arr)" />
      <line x1="314" y1="100" x2="340" y2="65" stroke="#475569" strokeWidth="1" markerEnd="url(#arr)" />

      {/* RRF merge */}
      <rect x="342" y="44" width="130" height="42" rx="8" fill="#1e293b" stroke="#EF4444" strokeWidth="1.5" />
      <text x="407" y="62" textAnchor="middle" fill="#EF4444" fontSize="9" fontFamily="Inter" fontWeight="600">RRF Merge</text>
      <text x="407" y="76" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="Inter">No price predicate applied</text>
    </svg>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function Observation1Panel() {
  const { setCurrentStep } = useApp();
  const [tab, setTab] = useState('why');

  return (
    <div className="h-full overflow-y-auto p-5 flex flex-col gap-5 animate-fade-in">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-900/40
          border border-rose-800/60 text-rose-300 text-xs font-medium mb-2">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
          Observation 1 — Result Quality
        </div>
        <h2 className="text-xl font-bold text-white">
          Why Products Above $500 Are Returned
        </h2>
        <p className="text-slate-400 text-xs mt-1 leading-relaxed">
          The core issue: Weaviate's hybrid search has no natural language price parser.
          The string <code className="font-mono text-rose-300 bg-slate-800 px-1 rounded">"below $500"</code> is treated as BM25 tokens and a vector context signal — not a numeric predicate.
        </p>
      </div>

      {/* ── Tabs ── */}
      <div className="flex gap-1 bg-slate-800/60 rounded-xl p-1">
        {[['why', 'Root Cause'], ['results', 'Simulated Results'], ['diagram', 'Query Flow']].map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${
              tab === id ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── Root Cause tab ── */}
      {tab === 'why' && (
        <div className="flex flex-col gap-4 animate-fade-in">
          <div className="rounded-xl border border-rose-800/50 bg-rose-950/20 p-4">
            <p className="text-xs font-semibold text-rose-300 uppercase tracking-wider mb-2">
              Root Cause A — No Numeric Filter
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              <code className="font-mono text-rose-300">hybrid()</code> passes the entire string to both the BM25 inverted index and the vector encoder.
              Neither component can interpret <code className="font-mono text-amber-300">"below $500"</code> as a numeric constraint.
              Without an explicit <code className="font-mono text-emerald-300">filters=</code> argument, <strong className="text-white">all documents in the collection are valid candidates</strong>, including those costing $999 or more.
            </p>
          </div>

          <div className="rounded-xl border border-rose-800/50 bg-rose-950/20 p-4">
            <p className="text-xs font-semibold text-rose-300 uppercase tracking-wider mb-2">
              Root Cause B — BM25 Tokenisation Mismatch
            </p>
            <p className="text-xs text-slate-400 leading-relaxed mb-3">
              BM25 tokenises the query into individual terms. Here's what the inverted index actually sees:
            </p>
            <TokenViz tokens={[
              { text: 'blue',   type: 'good'    },
              { text: 'iphone', type: 'good'    },
              { text: 'below',  type: 'bad'     },
              { text: '500',    type: 'bad'     },
              { text: '$',      type: 'neutral' },
            ]} />
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              <span className="text-emerald-400">■</span> Useful BM25 tokens &nbsp;
              <span className="text-rose-400">■</span> Meaningless tokens that pollute ranking &nbsp;
              <span className="text-slate-400">■</span> Stripped by tokeniser
            </p>
          </div>

          <div className="rounded-xl border border-amber-800/50 bg-amber-950/20 p-4">
            <p className="text-xs font-semibold text-amber-300 uppercase tracking-wider mb-2">
              Root Cause C — Alpha Default (0.75 vector-dominant)
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              Without specifying <code className="font-mono text-amber-300">alpha=</code>, Weaviate defaults to <strong className="text-white">alpha=0.75</strong> (75% vector, 25% BM25).
              This means the BM25 "iPhone" keyword signal is under-weighted. Products that are <em>semantically similar</em> to "Blue iPhone" but don't contain the exact words — or worse, expensive products with similar embeddings — can outscore exact keyword matches.
            </p>
          </div>
        </div>
      )}

      {/* ── Simulated Results tab ── */}
      {tab === 'results' && (
        <div className="flex flex-col gap-3 animate-fade-in">
          <p className="text-xs text-slate-400">
            Simulated result set for <code className="font-mono text-slate-300">hybrid(query="Blue iPhone below $500")</code> — ranked by default RRF score, no price filter applied:
          </p>
          <ResultTable />
          <div className="flex items-start gap-2 rounded-lg bg-rose-900/20 border border-rose-800/40 px-3 py-2">
            <span className="text-rose-400 shrink-0">⚠</span>
            <p className="text-xs text-rose-300/90">
              3 of 5 results are above $500. The iPhone 15 at $899 ranks #1 because it has the highest hybrid score — BM25 and vector agree it's the most "Blue iPhone"-like item, but the $500 constraint is completely ignored.
            </p>
          </div>
        </div>
      )}

      {/* ── Diagram tab ── */}
      {tab === 'diagram' && (
        <div className="flex flex-col gap-3 animate-fade-in">
          <p className="text-xs text-slate-400">
            How the query flows through Weaviate's hybrid pipeline — and where the price constraint disappears:
          </p>
          <div className="rounded-xl border border-slate-700 bg-slate-900 p-3">
            <RootCauseDiagram />
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            The string is split into BM25 tokens and a vector embedding. Both pipelines run in parallel.
            At no point is <code className="font-mono text-rose-300">"below $500"</code> parsed as a numeric predicate — that requires a <code className="font-mono text-emerald-300">Filter</code> object passed separately.
          </p>
        </div>
      )}

      <button
        onClick={() => setCurrentStep(2)}
        className="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-600
          text-white text-sm font-bold transition-all mt-auto"
      >
        Fix A: How to Improve Result Quality →
      </button>
    </div>
  );
}
