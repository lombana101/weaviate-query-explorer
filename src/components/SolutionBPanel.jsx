/**
 * SolutionBPanel – Step 5: Fix B – Structured Investigation Plan
 *
 * Provides a concrete, actionable, step-by-step playbook for diagnosing
 * and resolving the P99 latency issue. Each step maps to one hypothesis
 * from Observation2Panel with:
 *   • How to diagnose it
 *   • Weaviate-specific commands / configs
 *   • Expected improvement
 *   • When to move on if not the culprit
 */
import React, { useState } from 'react';
import { useApp } from '../context/AppContext';

function CodeBlock({ children, label }) {
  return (
    <div className="rounded-xl border border-slate-700 overflow-hidden mt-2">
      {label && (
        <div className="px-3 py-1.5 bg-slate-800 border-b border-slate-700">
          <span className="text-[10px] font-mono text-slate-400">{label}</span>
        </div>
      )}
      <pre className="bg-slate-950 px-4 py-3 text-[11px] font-mono text-slate-300 overflow-x-auto leading-relaxed">
        {children}
      </pre>
    </div>
  );
}

const STEPS = [
  {
    id:           'baseline',
    num:          1,
    title:        'Establish Baseline & Gather Telemetry',
    hypothesis:   null,
    timeEstimate: '15 min',
    color:        'bg-slate-700 text-slate-200',
    accent:       'border-slate-600',
    tagColor:     'text-slate-400',
    goal:         'Before changing anything, measure precisely. Separate P99 from average. Identify which shard or node is the bottleneck.',
    steps: [
      'Run the query 100× and collect latency distribution (p50, p95, p99)',
      'Enable Weaviate metrics endpoint and check weaviate_query_durations_ms',
      'Inspect GET /v1/nodes to see per-node shard distribution',
      'Check Weaviate logs for any "flat search" or timeout warnings',
    ],
    code: `# 1a. Measure latency distribution
import time, statistics

latencies = []
for _ in range(100):
    start = time.perf_counter()
    client.collections.get("Product").query.hybrid(
        query="Blue iPhone",
        filters=Filter.by_property("price").less_than(500),
        limit=10,
    )
    latencies.append((time.perf_counter() - start) * 1000)

latencies.sort()
print(f"p50: {latencies[50]:.0f}ms")
print(f"p95: {latencies[95]:.0f}ms")
print(f"p99: {latencies[99]:.0f}ms")

# 1b. Check cluster topology
import requests
nodes = requests.get("http://localhost:8080/v1/nodes").json()
for node in nodes["nodes"]:
    print(node["name"], "shards:", len(node["shards"]))

# 1c. Check Prometheus metrics (if enabled)
# GET http://localhost:2112/metrics | grep weaviate_query`,
    expectedGain: 'No latency change yet — this step establishes your baseline.',
  },
  {
    id:           'ef',
    num:          2,
    title:        'H1: Reduce HNSW efSearch',
    hypothesis:   'H1',
    timeEstimate: '10 min',
    color:        'bg-rose-900/60 text-rose-300',
    accent:       'border-rose-800/50',
    tagColor:     'text-rose-400',
    goal:         'ef is the single biggest latency lever. Reduce it until the quality/latency trade-off is acceptable. Start here — highest expected impact.',
    steps: [
      'Check current ef value via schema — default is -1 (dynamic: max(limit × 2, 100)). If explicitly set, note the value.',
      'Test queries with ef = 64, 128, 200 and measure recall vs latency — find the lowest ef with acceptable recall',
      'Set ef at collection level; or consider dynamic ef at query time',
      'For hybrid: also check if BM25 index scoring is bypassed at low ef',
    ],
    code: `# 2a. Check current HNSW config
schema = client.collections.get("Product").config.get()
vi = schema.vector_index_config
print("ef:              ", vi.ef)          # -1 = dynamic: max(limit × 2, 100)
print("ef_construction: ", vi.ef_construction)
print("max_connections: ", vi.max_connections)

# 2b. Update ef at collection level (online, no rebuild required)
from weaviate.classes.config import Reconfigure

client.collections.get("Product").config.update(
    vector_index_config=Reconfigure.VectorIndex.hnsw(
        ef=128,  # pins ef; overrides dynamic -1 — start here, tune up if recall drops
    )
)

# 2c. Validate: re-run 100 queries and check new p99
# Expected: 40-60% latency reduction with minimal recall loss
# Recall impact: ef=128 ≈ 97-98% recall vs ef=400 ≈ 99.5%`,
    expectedGain: '40–60% P99 reduction (e.g. 800ms → 300–400ms). High confidence.',
  },
  {
    id:           'filter',
    num:          3,
    title:        'H2: Restrict BM25 queryProperties',
    hypothesis:   'H2',
    timeEstimate: '20 min',
    color:        'bg-amber-900/60 text-amber-300',
    accent:       'border-amber-800/50',
    tagColor:     'text-amber-400',
    goal:         'Determine if the BM25 phase is scanning all indexed text properties instead of only the relevant ones. Measure how many text properties exist and compare hybrid vs vector-only latency.',
    steps: [
      'Inspect the collection schema: count how many text properties are indexed',
      'Check the hybrid() call — is queryProperties explicitly set?',
      'Compare latency: hybrid() without queryProperties vs with queryProperties=["name"]',
      'If the gap is large (>30%), BM25 fan-out across properties is the bottleneck',
    ],
    code: `# 3a. Inspect indexed text properties
schema = client.collections.get("Product").config.get()
text_props = [p.name for p in schema.properties
              if str(p.data_type) in ("DataType.TEXT", "DataType.TEXT_ARRAY")]
print(f"Indexed text properties ({len(text_props)}): {text_props}")
# Many properties = BM25 scans all of them by default

# 3b. Compare hybrid latency with vs without queryProperties
t1 = time_query(query="Blue iPhone", alpha=0.5)
# ^ BM25 scans ALL text properties

t2 = time_query(query="Blue iPhone", alpha=0.5,
    query_properties=["name"])
# ^ BM25 scans only 'name'

print(f"All properties:  {t1:.0f}ms")
print(f"name only:       {t2:.0f}ms")
# A large gap confirms BM25 multi-property scan is the bottleneck

# 3c. Compare hybrid vs pure vector at same ef
t3 = time_query_vector(query="Blue iPhone")
print(f"Vector only:     {t3:.0f}ms")
# hybrid >> vector → BM25 overhead confirmed`,
    expectedGain: '20–40% additional P99 reduction by limiting BM25 to the most relevant text property.',
  },
  {
    id:           'shards',
    num:          4,
    title:        'H3: Right-size Shard Count',
    hypothesis:   'H3',
    timeEstimate: '30 min',
    color:        'bg-violet-900/60 text-violet-300',
    accent:       'border-violet-800/50',
    tagColor:     'text-violet-400',
    goal:         'Verify shard count is appropriate for data size. Excess shards increase fan-out overhead and P99 tail exposure without performance benefit.',
    steps: [
      'Check current shard count vs dataset size (rule: 1 shard per ~10–25M vectors or ~10GB shard)',
      'Measure per-shard latency vs aggregate — is one shard consistently slow?',
      'If over-sharded: re-index with fewer shards (requires data migration)',
      'If replication=1: a single slow node drives P99 — consider replication=2 for read balancing',
    ],
    code: `# 4a. Check shard count and size
nodes = requests.get("http://localhost:8080/v1/nodes?output=verbose").json()
for node in nodes["nodes"]:
    for shard in node.get("shards", []):
        print(f"  shard: {shard['name']}  "
              f"objects: {shard['objectCount']}  "
              f"node: {node['name']}")

# 4b. Optimal shard count guideline:
# - < 1M objects   → 1–2 shards
# - 1–10M objects  → 2–4 shards
# - 10–100M objects→ 4–8 shards
# Avoid > 12 shards without profiling first.

# 4c. If re-sharding: backup → delete → recreate with shards=N → reimport
# client.collections.delete("Product")
# client.collections.create(
#     name="Product",
#     sharding_config=Configure.sharding(desired_count=3),
#     ...
# )`,
    expectedGain: '10–25% P99 reduction by eliminating merge overhead and tail-latency exposure.',
  },
  {
    id:           'resources',
    num:          5,
    title:        'H4 + H5: Resource & Index Health Check',
    hypothesis:   'H4/H5',
    timeEstimate: '30 min',
    color:        'bg-blue-900/60 text-blue-300',
    accent:       'border-blue-800/50',
    tagColor:     'text-blue-400',
    goal:         'Ensure HNSW graphs are fully memory-resident, CPUs are not saturated, and the index was built with appropriate construction parameters.',
    steps: [
      'Check if HNSW index fits in RAM: weaviate heap size vs index size',
      'Monitor CPU during load test — should be < 70% for headroom',
      'Check ef_construction and max_connections — too high = larger index = more memory required',
      'Warm up the index: run 50 queries after restart to pull index into memory/cache',
    ],
    code: `# 5a. Check memory
import requests
metrics_raw = requests.get("http://localhost:2112/metrics").text
for line in metrics_raw.split("\\n"):
    if "heap_inuse" in line or "heap_alloc" in line:
        print(line)

# 5b. Set GOMEMLIMIT to keep HNSW graph in memory
# In docker-compose or k8s env:
# env:
#   GOMEMLIMIT: "8GiB"   # set to 80% of node RAM
#   GOGC: "100"          # default GC target

# 5c. Tune construction params (requires full re-index):
client.collections.create(
    name="Product",
    vector_index_config=Configure.VectorIndex.hnsw(
        ef_construction=128,  # was maybe 512 — lower = faster build + less memory
        max_connections=64,   # default; lower = smaller graph, slightly lower recall
        ef=128,               # search-time ef
    ),
    ...
)

# 5d. Warm up after restart
for _ in range(50):
    client.collections.get("Product").query.hybrid(
        query="iPhone", limit=1)`,
    expectedGain: 'Eliminates P99 spikes from cache misses. Can reduce tail by 50–80% if index was not memory-resident.',
  },
  {
    id:           'validate',
    num:          6,
    title:        'Validate & Set Up Monitoring',
    hypothesis:   null,
    timeEstimate: '20 min',
    color:        'bg-emerald-900/60 text-emerald-300',
    accent:       'border-emerald-800/50',
    tagColor:     'text-emerald-400',
    goal:         'After each fix, re-run the latency test and track improvement. Set up continuous monitoring so regressions are caught automatically.',
    steps: [
      'Re-run baseline test after each change and record p50/p99',
      'Set up Prometheus + Grafana dashboard for weaviate_query_durations_ms',
      'Define SLO: e.g. p99 < 200ms over 30-minute windows',
      'Load test with realistic concurrency (not just sequential single queries)',
    ],
    code: `# 6a. After-fix validation
new_latencies = []
for _ in range(200):  # more samples for stable p99
    start = time.perf_counter()
    client.collections.get("Product").query.hybrid(
        query="Blue iPhone",
        filters=Filter.by_property("price").less_than(500),
        alpha=0.5,
        limit=10,
    )
    new_latencies.append((time.perf_counter() - start) * 1000)

new_latencies.sort()
print(f"NEW p50: {new_latencies[100]:.0f}ms")
print(f"NEW p95: {new_latencies[190]:.0f}ms")
print(f"NEW p99: {new_latencies[198]:.0f}ms")

# 6b. Prometheus alert (example rule)
# - alert: WeaviateHighP99
#   expr: histogram_quantile(0.99,
#           rate(weaviate_query_durations_ms_bucket[5m])) > 200
#   for: 2m
#   labels:
#     severity: warning`,
    expectedGain: 'Establishes ongoing visibility. Prevents regression after deployments.',
  },
];

function StepCard({ step, active, onClick }) {
  return (
    <div
      onClick={onClick}
      className={`rounded-xl border cursor-pointer transition-all duration-200
        ${step.accent} ${active ? 'bg-slate-800/60' : 'bg-slate-800/20 hover:bg-slate-800/40'}`}
    >
      {/* Header */}
      <div className="flex items-start gap-3 p-4">
        <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${step.color}`}>
          {step.num}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-white">{step.title}</span>
            {step.hypothesis && (
              <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-700 ${step.tagColor}`}>
                {step.hypothesis}
              </span>
            )}
            <span className="text-[10px] text-slate-600 ml-auto">{step.timeEstimate}</span>
          </div>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">{step.goal}</p>
        </div>
        <span className="text-slate-600 text-sm shrink-0">{active ? '▲' : '▼'}</span>
      </div>

      {/* Expanded content */}
      {active && (
        <div className="px-4 pb-4 border-t border-slate-700/50 pt-3 flex flex-col gap-3 animate-fade-in">
          <div>
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Action steps
            </p>
            <ul className="space-y-1">
              {step.steps.map((s, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-slate-400">
                  <span className="text-slate-600 shrink-0 mt-0.5">{i + 1}.</span>
                  {s}
                </li>
              ))}
            </ul>
          </div>
          <CodeBlock label={`Step ${step.num} — Commands & Config`}>{step.code}</CodeBlock>
          <div className="flex items-start gap-2 rounded-lg bg-emerald-900/20 border border-emerald-800/40 px-3 py-2">
            <span className="text-emerald-400 shrink-0 text-xs">✓</span>
            <p className="text-xs text-emerald-300/80">
              <strong>Expected gain:</strong> {step.expectedGain}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SolutionBPanel() {
  const { setCurrentStep } = useApp();
  const [activeStep, setActiveStep] = useState(0);

  return (
    <div className="h-full overflow-y-auto p-5 flex flex-col gap-4 animate-fade-in">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-900/40
          border border-violet-800/60 text-violet-300 text-xs font-medium mb-2">
          <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
          Fix B — P99 Latency Investigation Plan
        </div>
        <h2 className="text-xl font-bold text-white">Structured Action Plan</h2>
        <p className="text-slate-400 text-xs mt-1 leading-relaxed">
          Execute steps in order. Each step builds on the previous. Stop when P99 meets SLA.
          Expected total improvement: <span className="text-emerald-400 font-semibold">800ms → &lt;150ms P99</span>.
        </p>
      </div>

      {/* ── Expandable steps ── */}
      <div className="flex flex-col gap-2">
        {STEPS.map((step, i) => (
          <StepCard
            key={step.id}
            step={step}
            active={activeStep === i}
            onClick={() => setActiveStep(activeStep === i ? null : i)}
          />
        ))}
      </div>

    </div>
  );
}
