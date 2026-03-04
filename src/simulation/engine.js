/**
 * Weaviate Hybrid Query Simulation Engine
 *
 * Models distributed query behaviour for the interview scenario:
 *   Customer query: client.collections.get("Product").query.hybrid(query="Blue iPhone below $500")
 *
 * Three scenarios compared:
 *   broken    – price constraint buried in text, no Weaviate Filter
 *   filtered  – proper Filter.by_property("price").less_than(500) applied
 *   optimised – filter + reduced efSearch (128) + alpha tuning
 */

// ─── Timing constants (ms) ────────────────────────────────────────────────────
const BASE_MS     = 8;
const NET_MS      = 5;
const HNSW_FACTOR = 0.14;
const FILTER_MS   = 28;
const BM25_MS     = 18;
const MERGE_MS    = 2;

// ─── Visual identity for query TYPES ─────────────────────────────────────────
export const QUERY_COLORS = {
  vector:     '#3B82F6',
  preFilter:  '#F59E0B',
  postFilter: '#EF4444',
  hybrid:     '#10B981',
};

export const QUERY_LABELS = {
  vector:     'Vector-Only',
  preFilter:  'Pre-Filter',
  postFilter: 'Post-Filter',
  hybrid:     'Hybrid (BM25 + Vector)',
};

// ─── Scenario identity (for comparison charts) ────────────────────────────────
export const SCENARIO_COLORS = {
  broken:    '#EF4444',
  filtered:  '#F59E0B',
  optimised: '#10B981',
};

export const SCENARIO_LABELS = {
  broken:    'Broken (Price in Text)',
  filtered:  'Fixed (Proper Filter)',
  optimised: 'Optimised (Filter + ef=128)',
};

// ─── Latency model ────────────────────────────────────────────────────────────
function shardLatency(type, efSearch, filterStrictness, noiseSeed = 0.5) {
  const hnsw = efSearch * HNSW_FACTOR;
  const filt = filterStrictness * FILTER_MS;
  let lat;
  switch (type) {
    case 'vector':
      lat = BASE_MS + hnsw;
      break;
    case 'preFilter': {
      const frac    = Math.max(0.08, 1 - filterStrictness * 0.88);
      const penalty = hnsw * (1 / frac) * 0.6;
      lat = BASE_MS + filt + penalty;
      break;
    }
    case 'postFilter': {
      const over = 1 + filterStrictness * 0.55;
      lat = BASE_MS + hnsw * over + filt * 0.35;
      break;
    }
    case 'hybrid':
      lat = BASE_MS + Math.max(hnsw * 0.88, BM25_MS) + BM25_MS * 0.5 + filt * 0.28;
      break;
    default:
      lat = BASE_MS + hnsw;
  }
  const noise = (noiseSeed - 0.5) * 0.3 * lat;
  return Math.max(6, Math.round(lat + noise + NET_MS));
}

function shardRecall(type, efSearch, filterStrictness) {
  const base = Math.min(0.995, 1 - Math.exp(-efSearch / 62));
  switch (type) {
    case 'vector':     return base;
    case 'preFilter':  return base * Math.pow(Math.max(0.01, 1 - filterStrictness * 0.92), 1.8);
    case 'postFilter': return base * (1 - filterStrictness * 0.42);
    case 'hybrid':     return Math.min(0.995, base * (1 + filterStrictness * 0.18) * (1 - filterStrictness * 0.04));
    default:           return base;
  }
}

function seededRand(seed) {
  const s = Math.sin(seed * 9301 + 49297) * 233280;
  return s - Math.floor(s);
}

// ─── Main simulation runner ───────────────────────────────────────────────────
export function runSimulation(params, queryType) {
  const { shardCount, nodeCount, efSearch, filterStrictness } = params;
  const shards = Array.from({ length: shardCount }, (_, i) => ({
    id: i, nodeId: i % nodeCount, label: `S${i}`,
    vectorCount: 8000 + Math.round(seededRand(i * 43) * 6000),
  }));
  const shardResults = shards.map((shard) => {
    const seed = seededRand(shard.id * 17 + queryType.charCodeAt(0));
    return {
      shardId:     shard.id,
      nodeId:      shard.nodeId,
      label:       shard.label,
      latency:     shardLatency(queryType, efSearch, filterStrictness, seed),
      recall:      parseFloat(shardRecall(queryType, efSearch, filterStrictness).toFixed(3)),
      resultCount: Math.max(1, Math.round(shardRecall(queryType, efSearch, filterStrictness) * 10)),
      vectorCount: shard.vectorCount,
    };
  });
  const maxShard    = Math.max(...shardResults.map((r) => r.latency));
  const totalLatency = Math.round(maxShard + shardCount * MERGE_MS);
  const avgRecall    = shardResults.reduce((s, r) => s + r.recall, 0) / shardCount;
  const mergedRecall = parseFloat(Math.min(0.995, avgRecall * (1 + (shardCount - 1) * 0.008)).toFixed(3));
  return { shards: shardResults, totalLatency, mergedRecall, fanOutDegree: shardCount, queryType, params, timestamp: Date.now() };
}

export function generateComparisonData(params) {
  return ['vector', 'preFilter', 'postFilter', 'hybrid'].map((qt) => {
    const r = runSimulation(params, qt);
    return { queryType: qt, label: QUERY_LABELS[qt], color: QUERY_COLORS[qt], latency: r.totalLatency, recall: r.mergedRecall };
  });
}

export function generateScalingData(queryType, fixedParams, maxShards = 16) {
  return [1, 2, 4, 6, 8, 10, 12, 16].filter((n) => n <= maxShards).map((shardCount) => {
    const r = runSimulation({ ...fixedParams, shardCount }, queryType);
    return { shardCount, latency: r.totalLatency, recall: r.mergedRecall };
  });
}

// ─── Scenario comparison (interview-specific) ─────────────────────────────────
/**
 * Models the customer's three states:
 *   broken    → price in text query, no Weaviate Filter, high ef (customer's current state)
 *   filtered  → proper Filter.by_property("price").less_than(500) applied
 *   optimised → filter + ef=128 + alpha=0.5 tuning
 *
 * Adds a `precision` metric: fraction of returned results that actually satisfy
 * the price < $500 constraint AND are semantically relevant.
 */
export function runScenarioComparison(params) {
  const ef   = params.efSearch;
  const seed = seededRand(ef * 7);

  // Broken: full HNSW (no filter), price in natural language → high ef → slow
  const brokenLatency  = Math.round(BASE_MS + ef * HNSW_FACTOR * 1.1 + BM25_MS + NET_MS + params.shardCount * MERGE_MS + seed * 20);
  const brokenP99Raw   = Math.round(brokenLatency * (3.5 + seed));
  const brokenP99      = 800; // anchored to customer-reported observed value
  const p99Scale       = brokenP99 / (brokenP99Raw || 1);
  const brokenRecall   = parseFloat((Math.min(0.995, 1 - Math.exp(-ef / 62))).toFixed(3));
  const brokenPrec     = 0.32; // Many results violate price < $500

  // Fixed: proper filter applied, same ef
  const filtLatency    = Math.round(BASE_MS + ef * HNSW_FACTOR * 0.9 + BM25_MS + FILTER_MS * params.filterStrictness + NET_MS + params.shardCount * MERGE_MS);
  const filtP99        = Math.round(Math.round(filtLatency * (2.2 + seed * 0.5)) * p99Scale);
  const filtRecall     = parseFloat((Math.min(0.995, 1 - Math.exp(-ef / 62)) * (1 - params.filterStrictness * 0.08)).toFixed(3));
  const filtPrec       = 0.93;

  // Optimised: filter + ef=128 + tuning
  const optEf          = Math.min(ef, 128);
  const optLatency     = Math.round(BASE_MS + optEf * HNSW_FACTOR * 0.88 + BM25_MS + FILTER_MS * params.filterStrictness * 0.9 + NET_MS + params.shardCount * MERGE_MS);
  const optP99         = Math.round(Math.round(optLatency * (1.8 + seed * 0.3)) * p99Scale);
  const optRecall      = parseFloat((Math.min(0.99, 1 - Math.exp(-optEf / 62)) * (1 - params.filterStrictness * 0.06)).toFixed(3));
  const optPrec        = 0.97;

  return [
    { scenario: 'broken',    label: SCENARIO_LABELS.broken,    color: SCENARIO_COLORS.broken,    latency: brokenLatency, p99: brokenP99, recall: brokenRecall, precision: brokenPrec },
    { scenario: 'filtered',  label: SCENARIO_LABELS.filtered,  color: SCENARIO_COLORS.filtered,  latency: filtLatency,   p99: filtP99,   recall: filtRecall,   precision: filtPrec   },
    { scenario: 'optimised', label: SCENARIO_LABELS.optimised, color: SCENARIO_COLORS.optimised, latency: optLatency,    p99: optP99,    recall: optRecall,    precision: optPrec    },
  ];
}

// ─── P99 vs efSearch curve ────────────────────────────────────────────────────
/** For Solution B chart: shows how reducing efSearch crushes P99 */
export function generateEfSearchCurve(fixedParams) {
  return [10, 25, 50, 75, 100, 128, 150, 200, 300, 400, 500].map((ef) => {
    const avgLat = Math.round(BASE_MS + ef * HNSW_FACTOR * 1.05 + BM25_MS + NET_MS + fixedParams.shardCount * MERGE_MS);
    const p99    = Math.round(avgLat * (3.5 - ef / 300)); // P99 multiplier shrinks as ef decreases
    return { ef, avgLatency: avgLat, p99: Math.max(p99, avgLat * 1.5) };
  });
}

// ─── Educational descriptions ─────────────────────────────────────────────────
export function getQueryTypeInfo(type) {
  return {
    vector: {
      title:   'Vector-Only Search',
      tagline: 'Pure ANN via HNSW – no filtering applied',
      pros:    ['Lowest latency for similarity-only queries', 'Highest recall without filters', 'Predictable linear scaling'],
      cons:    ['No WHERE-clause support', 'Returns results regardless of price/metadata', 'Unusable for filtered use-cases'],
      algo:    'HNSW graph traversal from query vector entry point; explores efSearch candidate neighbours.',
    },
    preFilter: {
      title:   'Pre-Filter (Restricted HNSW)',
      tagline: 'Apply WHERE filter before entering the HNSW graph',
      pros:    ['All returned docs satisfy the filter', 'Good latency for loose filters', 'Well-supported in Weaviate v1.17+'],
      cons:    ['Strict filters disconnect HNSW graph → recall collapses', 'Graph traversal becomes expensive', 'May fall back to brute-force internally'],
      algo:    'Inverted-index lookup → restricted candidate BitSet → HNSW traversal limited to BitSet members.',
    },
    postFilter: {
      title:   'Post-Filter Search',
      tagline: 'Full HNSW, then discard non-matching results',
      pros:    ['Full HNSW quality maintained', 'Works well for loose filters (>20% selectivity)', 'Simple to implement'],
      cons:    ['Must over-fetch to compensate', 'Can return fewer than k results', 'Wasted computation on discarded vectors'],
      algo:    'Standard HNSW traversal with limit × (1/selectivity) → post-hoc filter → trim to k.',
    },
    hybrid: {
      title:   'Hybrid Search (BM25 + Vector)',
      tagline: 'Reciprocal Rank Fusion of keyword and vector scores',
      pros:    ['Best overall recall across filter strictness', 'BM25 navigates filters via inverted index efficiently', 'Captures both semantic and lexical relevance'],
      cons:    ['Highest base latency (two indexes queried)', 'Requires tuning the α (alpha) fusion weight', 'Both indexes must be maintained'],
      algo:    'BM25 over inverted index + HNSW in parallel → RRF merge: score = Σ 1/(k + rank_i).',
    },
  }[type];
}
