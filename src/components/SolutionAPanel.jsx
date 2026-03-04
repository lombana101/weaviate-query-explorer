/**
 * SolutionAPanel – Step 3: Fix A – How to Improve Result Quality
 *
 * Covers:
 *  1. Use Filter.by_property("price").less_than(500) — enforce the price constraint
 *  2. Remove price from the text query — keep it semantically clean
 *  3. Tune alpha — balance BM25 and vector for product search
 *  4. Use queryProperties — restrict BM25 to relevant fields (name, description)
 *  5. Optional: explain_score for debugging relevance
 */
import React, { useState } from 'react';
import { useApp } from '../context/AppContext';

function CodeBlock({ children, label, variant = 'default' }) {
  const border = variant === 'bad'  ? 'border-rose-800'    :
                 variant === 'good' ? 'border-emerald-800' : 'border-slate-700';
  const badge  = variant === 'bad'  ? '❌ Before (broken)'  :
                 variant === 'good' ? '✅ After (fixed)'    : label;
  return (
    <div className={`rounded-xl border ${border} overflow-hidden`}>
      <div className="px-4 py-2 bg-slate-800 border-b border-slate-700 flex items-center gap-2">
        <span className="text-xs text-slate-400 font-mono">{badge}</span>
      </div>
      <pre className="bg-slate-950 px-4 py-4 text-xs font-mono text-slate-200 overflow-x-auto leading-relaxed">
        {children}
      </pre>
    </div>
  );
}

function Tip({ title, body, accent = 'border-slate-700' }) {
  return (
    <div className={`rounded-xl border ${accent} bg-slate-800/30 p-4`}>
      <p className="text-xs font-semibold text-white mb-1">{title}</p>
      <p className="text-xs text-slate-400 leading-relaxed">{body}</p>
    </div>
  );
}

// ─── Alpha slider visual ──────────────────────────────────────────────────────
function AlphaExplainer({ alpha, setAlpha }) {
  const bm25Pct   = Math.round((1 - alpha) * 100);
  const vectorPct = Math.round(alpha * 100);
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
      <div className="flex justify-between mb-2">
        <span className="text-xs font-semibold text-slate-300">alpha = {alpha.toFixed(2)}</span>
        <span className="text-[10px] text-slate-500">drag to explore</span>
      </div>

      {/* Visual weight bar */}
      <div className="flex rounded-lg overflow-hidden h-6 mb-3 text-[10px] font-bold">
        <div
          style={{ width: `${bm25Pct}%` }}
          className="bg-amber-600 flex items-center justify-center text-white transition-all duration-200"
        >
          {bm25Pct > 12 ? `BM25 ${bm25Pct}%` : ''}
        </div>
        <div
          style={{ width: `${vectorPct}%` }}
          className="bg-indigo-600 flex items-center justify-center text-white transition-all duration-200"
        >
          {vectorPct > 12 ? `Vector ${vectorPct}%` : ''}
        </div>
      </div>

      <input
        type="range" min="0" max="1" step="0.05" value={alpha}
        onChange={(e) => setAlpha(parseFloat(e.target.value))}
        className="w-full mb-3"
      />

      <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
        <button onClick={() => setAlpha(0)}    className={`py-1.5 rounded-lg border transition-all ${alpha === 0    ? 'border-amber-600 bg-amber-900/30 text-amber-300' : 'border-slate-700 text-slate-500 hover:border-slate-600'}`}>
          α=0<br /><span className="text-[9px]">Pure BM25</span>
        </button>
        <button onClick={() => setAlpha(0.5)}  className={`py-1.5 rounded-lg border transition-all ${alpha === 0.5  ? 'border-emerald-600 bg-emerald-900/30 text-emerald-300' : 'border-slate-700 text-slate-500 hover:border-slate-600'}`}>
          α=0.5<br /><span className="text-[9px]">Balanced ✓</span>
        </button>
        <button onClick={() => setAlpha(1)}    className={`py-1.5 rounded-lg border transition-all ${alpha === 1    ? 'border-indigo-600 bg-indigo-900/30 text-indigo-300' : 'border-slate-700 text-slate-500 hover:border-slate-600'}`}>
          α=1<br /><span className="text-[9px]">Pure Vector</span>
        </button>
      </div>

      <p className="text-[10px] text-slate-500 mt-2 leading-relaxed">
        {alpha < 0.3  && 'α < 0.3: Keyword-heavy. Good for exact product code / SKU search.'}
        {alpha >= 0.3 && alpha <= 0.7 && 'α ≈ 0.5: Balanced. Recommended for product name + description search.'}
        {alpha > 0.7  && 'α > 0.7: Vector-heavy (Weaviate default). Good for semantic queries but may miss exact keywords.'}
      </p>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function SolutionAPanel() {
  const { setCurrentStep } = useApp();
  const [alpha, setAlpha]   = useState(0.5);
  const [tab, setTab]       = useState('fix1');

  return (
    <div className="h-full overflow-y-auto p-5 flex flex-col gap-5 animate-fade-in">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-900/40
          border border-emerald-800/60 text-emerald-300 text-xs font-medium mb-2">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Fix A — Improving Result Quality
        </div>
        <h2 className="text-xl font-bold text-white">How to Fix Result Quality</h2>
        <p className="text-slate-400 text-xs mt-1 leading-relaxed">
          Three targeted changes: add a proper filter, clean the query text, and tune alpha.
          Each change is independent and additive.
        </p>
      </div>

      {/* ── Tabs ── */}
      <div className="flex gap-1 bg-slate-800/60 rounded-xl p-1">
        {[
          ['fix1', '1. Filter'],
          ['fix2', '2. Alpha'],
          ['fix3', '3. Fields'],
          ['debug', '4. Debug'],
        ].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${
              tab === id ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── Fix 1: Proper Filter ── */}
      {tab === 'fix1' && (
        <div className="flex flex-col gap-4 animate-fade-in">
          <p className="text-xs text-slate-400 leading-relaxed">
            The most impactful fix: separate the price constraint from the natural language query and enforce it as a Weaviate <code className="font-mono text-emerald-300">Filter</code> object.
          </p>

          <CodeBlock variant="bad">{`# ❌ Price buried in text — Weaviate ignores it as a predicate
results = client.collections.get("Product").query.hybrid(
    query="Blue iPhone below $500"
)`}
          </CodeBlock>

          <CodeBlock variant="good">{`# ✅ Fix: separate filter from semantic query
from weaviate.classes.query import Filter, MetadataQuery

results = client.collections.get("Product").query.hybrid(
    query="Blue iPhone",                               # clean semantic intent
    filters=Filter.by_property("price").less_than(500), # numeric predicate
    alpha=0.5,                                         # balanced BM25+vector
    limit=10,
    return_metadata=MetadataQuery(score=True, explain_score=True)
)

# ✅ All returned results are guaranteed price < $500`}
          </CodeBlock>

          <div className="grid grid-cols-2 gap-3">
            <Tip
              accent="border-emerald-800/40"
              title="Filter is applied server-side"
              body="Weaviate evaluates the Filter as a bitmap intersection before ranking. No result above $500 will ever reach the response — guaranteed."
            />
            <Tip
              accent="border-indigo-800/40"
              title="Compound filters"
              body={`Filter.by_property("price").less_than(500) & Filter.by_property("color").equal("blue") — chain multiple predicates with & or |`}
            />
          </div>

          <CodeBlock label="Compound filter example">{`from weaviate.classes.query import Filter

# Price < $500 AND color contains "blue"
results = client.collections.get("Product").query.hybrid(
    query="iPhone",
    filters=(
        Filter.by_property("price").less_than(500) &
        Filter.by_property("color").like("*blue*")
    ),
    alpha=0.5,
    limit=10,
)`}
          </CodeBlock>
        </div>
      )}

      {/* ── Fix 2: Alpha tuning ── */}
      {tab === 'fix2' && (
        <div className="flex flex-col gap-4 animate-fade-in">
          <p className="text-xs text-slate-400 leading-relaxed">
            <code className="font-mono text-amber-300">alpha</code> controls the weight split between BM25 keyword matching and vector similarity.
            The default (0.75) is vector-dominant — fine for open-domain semantic search, but not optimal for product catalogues where exact brand names and model numbers matter.
          </p>
          <AlphaExplainer alpha={alpha} setAlpha={setAlpha} />
          <CodeBlock label="Recommended for product search">{`results = client.collections.get("Product").query.hybrid(
    query="Blue iPhone",
    filters=Filter.by_property("price").less_than(500),
    alpha=0.5,   # ← balanced: BM25 and vector contribute equally
    limit=10,
)

# Rule of thumb:
# alpha=0.0  → pure BM25  (exact keyword match, SKU lookup)
# alpha=0.5  → balanced   (product name + description search)
# alpha=0.75 → vector     (open-domain / semantic search)
# alpha=1.0  → pure vector (concept search, no keyword signal)`}
          </CodeBlock>
        </div>
      )}

      {/* ── Fix 3: queryProperties ── */}
      {tab === 'fix3' && (
        <div className="flex flex-col gap-4 animate-fade-in">
          <p className="text-xs text-slate-400 leading-relaxed">
            By default, BM25 searches across <em>all</em> text properties. A product's <code className="font-mono text-slate-300">reviews</code> or <code className="font-mono text-slate-300">tags</code> field may contain "below" or "500" from customer reviews, polluting the BM25 signal. Use <code className="font-mono text-amber-300">query_properties</code> to constrain BM25 to relevant fields only.
          </p>
          <CodeBlock variant="good">{`results = client.collections.get("Product").query.hybrid(
    query="Blue iPhone",
    filters=Filter.by_property("price").less_than(500),
    alpha=0.5,
    query_properties=["name^2", "description"],  # BM25 on these fields only
    #                  ↑ weight name 2× more than description
    limit=10,
)

# Schema recommendation: ensure BM25 tokenisation is set correctly
# for the 'name' and 'description' properties:
#
# Configure.Property.text(
#     name="name",
#     tokenization=Tokenization.WORD,   # splits on whitespace/punctuation
# )`}
          </CodeBlock>
          <Tip
            accent="border-violet-800/40"
            title="Tokenisation matters"
            body="If the 'name' property uses FIELD tokenisation (treats entire value as one token), BM25 won't match partial words. Use WORD tokenisation for product name + description."
          />
          <CodeBlock label="Check tokenisation via schema">{`schema = client.collections.get("Product").config.get()
for prop in schema.properties:
    print(prop.name, prop.tokenization)`}
          </CodeBlock>
        </div>
      )}

      {/* ── Debug / explain_score ── */}
      {tab === 'debug' && (
        <div className="flex flex-col gap-4 animate-fade-in">
          <p className="text-xs text-slate-400 leading-relaxed">
            Use <code className="font-mono text-amber-300">explain_score=True</code> to see per-object BM25 and vector score breakdown. Essential for diagnosing why unexpected results appear.
          </p>
          <CodeBlock label="Debug relevance scores">{`from weaviate.classes.query import MetadataQuery

results = client.collections.get("Product").query.hybrid(
    query="Blue iPhone",
    filters=Filter.by_property("price").less_than(500),
    alpha=0.5,
    limit=5,
    return_metadata=MetadataQuery(
        score=True,          # final hybrid score
        explain_score=True,  # per-sub-search breakdown
    ),
)

for obj in results.objects:
    print(obj.properties["name"])
    print("  hybrid score:", obj.metadata.score)
    print("  explain:     ", obj.metadata.explain_score)

# explain_score output example:
# "vector search score: 0.94 | bm25 score: 0.71"
# "rank: 1 (vector) | rank: 3 (bm25) | rrf_score: 0.48"`}
          </CodeBlock>
          <Tip
            accent="border-amber-800/40"
            title="When explain_score shows vector=high, bm25=low"
            body="This means the result is semantically similar but not a keyword match. If you're seeing off-topic results, try lowering alpha (more BM25 weight) or adding query_properties."
          />
        </div>
      )}

      <button
        onClick={() => setCurrentStep(3)}
        className="w-full py-3 rounded-xl bg-amber-700 hover:bg-amber-600
          text-white text-sm font-bold transition-all mt-auto"
      >
        Observation 2: Investigate P99 Latency →
      </button>
    </div>
  );
}
