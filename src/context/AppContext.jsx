import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { runSimulation, generateComparisonData, generateScalingData, runScenarioComparison } from '../simulation/engine';

const AppContext = createContext(null);

export const DEFAULT_PARAMS = {
  shardCount:        4,
  nodeCount:         3,
  efSearch:          400,   // intentionally high – mimics customer's likely default
  filterStrictness:  0.55,  // price < $500 filters ~55% of catalog
  replicationFactor: 1,
};

// ─── 6 presentation steps ────────────────────────────────────────────────────
export const STEPS = [
  {
    id:    'scenario',
    title: 'Customer Scenario',
    short: 'Scenario',
    desc:  'A customer runs a hybrid query on their Product collection and reports two critical issues.',
  },
  {
    id:    'obs1',
    title: 'Obs 1 · Result Quality',
    short: 'Obs 1: Quality',
    desc:  'Products above $500 appear. Irrelevant results returned. Root cause: price constraint is text, not a filter.',
  },
  {
    id:    'sol-a',
    title: 'Fix A · Better Queries',
    short: 'Fix Quality',
    desc:  'Separate the WHERE clause from the semantic query. Tune alpha. Add queryProperties. Show before/after.',
  },
  {
    id:    'obs2',
    title: 'Obs 2 · P99 Latency 800ms',
    short: 'Obs 2: Latency',
    desc:  'P99 is consistently ~800ms. Anatomy of a hybrid query execution and five root-cause hypotheses.',
  },
  {
    id:    'sol-b',
    title: 'Fix B · Investigation Plan',
    short: 'Fix Latency',
    desc:  'Structured step-by-step action plan: diagnose, fix, validate each hypothesis with Weaviate-specific tooling.',
  },
];

export function AppProvider({ children }) {
  const [params,           setParams]           = useState(DEFAULT_PARAMS);
  const [queryType,        setQueryType]        = useState('hybrid');
  const [currentStep,      setCurrentStep]      = useState(0);
  const [isSimulating,     setIsSimulating]     = useState(false);
  const [animPhase,        setAnimPhase]        = useState('idle');
  const [activeShards,     setActiveShards]     = useState(new Set());
  const [simulationResult, setSimulationResult] = useState(null);
  const [comparisonData,   setComparisonData]   = useState([]);
  const [scalingData,      setScalingData]      = useState([]);
  const [scenarioData,     setScenarioData]     = useState([]);
  const cancelRef = useRef(false);

  useEffect(() => {
    setComparisonData(generateComparisonData(params));
    setScalingData(generateScalingData(queryType, params));
    setScenarioData(runScenarioComparison(params));
  }, [params, queryType]);

  const runQuery = useCallback(async () => {
    if (isSimulating) return;
    cancelRef.current = false;
    setIsSimulating(true);
    setSimulationResult(null);
    setActiveShards(new Set());
    const shardIds = Array.from({ length: params.shardCount }, (_, i) => i);

    setAnimPhase('fanout');
    for (let i = 0; i < shardIds.length; i++) {
      if (cancelRef.current) break;
      await sleep(120 * i + 80);
      setActiveShards((prev) => new Set([...prev, shardIds[i]]));
    }
    if (!cancelRef.current) { setAnimPhase('processing'); await sleep(700); }
    if (!cancelRef.current) {
      setAnimPhase('returning');
      setSimulationResult(runSimulation(params, queryType));
      await sleep(1200);
    }
    setAnimPhase('idle');
    setActiveShards(new Set());
    setIsSimulating(false);
  }, [params, queryType, isSimulating]);

  const updateParam = useCallback((key, value) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  }, []);

  return (
    <AppContext.Provider value={{
      params, queryType, currentStep, isSimulating, animPhase,
      activeShards, simulationResult, comparisonData, scalingData, scenarioData,
      setQueryType, setCurrentStep, updateParam, runQuery,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
