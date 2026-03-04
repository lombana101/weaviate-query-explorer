/**
 * HypothesisOutcomePanel – Step 6: Trade-off Analysis
 *
 * Shows scenario comparison charts (broken vs fixed vs optimised) plus
 * the P99-vs-efSearch tuning curve so the audience can see the impact
 * of the recommended fixes quantitatively.
 */
import React, { useRef, useState, useEffect } from 'react';
import { Group }                  from '@visx/group';
import { Bar, LinePath }          from '@visx/shape';
import { GridRows, GridColumns }  from '@visx/grid';
import { AxisBottom, AxisLeft }   from '@visx/axis';
import { scaleBand, scaleLinear } from '@visx/scale';
import { curveMonotoneX }         from '@visx/curve';
import { useTooltip, TooltipWithBounds, defaultStyles } from '@visx/tooltip';

import { useApp }                  from '../context/AppContext';
import { SCENARIO_COLORS, SCENARIO_LABELS, generateEfSearchCurve } from '../simulation/engine';

const AXIS_COLOR   = '#475569';
const TICK_COLOR   = '#94a3b8';
const GRID_COLOR   = '#1e293b';
const LABEL_SIZE   = 10;
const MARGIN       = { top: 16, right: 18, bottom: 44, left: 56 };

const tooltipStyles = {
  ...defaultStyles,
  background: '#1e293b',
  border: '1px solid #334155',
  borderRadius: '8px',
  color: '#e2e8f0',
  fontSize: 11,
  padding: '8px 12px',
  boxShadow: '0 10px 25px rgba(0,0,0,0.4)',
};

// ─── useParentSize ────────────────────────────────────────────────────────────
function useParentSize(ref) {
  const [size, setSize] = useState({ width: 320, height: 180 });
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) =>
      setSize({ width: e.contentRect.width, height: e.contentRect.height })
    );
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

// ─── Grouped bar chart (3 scenarios, 1 metric) ───────────────────────────────
function ScenarioBarChart({ data, title, unit, height = 180, yMax: yMaxOverride, format }) {
  const containerRef = useRef(null);
  const { width }    = useParentSize(containerRef);
  const { showTooltip, hideTooltip, tooltipData, tooltipLeft, tooltipTop, tooltipOpen } = useTooltip();

  if (width < 10) return <div ref={containerRef} style={{ height }} />;

  const iW = width - MARGIN.left - MARGIN.right;
  const iH = height - MARGIN.top - MARGIN.bottom;
  const maxVal = yMaxOverride ?? Math.max(...data.map((d) => d.value)) * 1.18;

  const xScale = scaleBand({ domain: data.map((d) => d.shortLabel), range: [0, iW], padding: 0.35 });
  const yScale = scaleLinear({ domain: [0, maxVal], range: [iH, 0], nice: true });

  return (
    <div ref={containerRef} className="w-full" style={{ height: height + 24 }}>
      <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1 px-1">{title}</p>
      <svg width={width} height={height}>
        <rect width={width} height={height} fill="#0f172a" rx="8" />
        <Group left={MARGIN.left} top={MARGIN.top}>
          <GridRows scale={yScale} width={iW} stroke={GRID_COLOR} strokeOpacity={0.9} numTicks={5} />
          {data.map((d) => {
            const bx = xScale(d.shortLabel);
            const bh = Math.max(2, iH - yScale(d.value));
            const by = yScale(d.value);
            return (
              <g key={d.shortLabel}>
                <Bar x={bx + 2} y={by + 2} width={xScale.bandwidth()} height={bh} fill={d.color} opacity={0.12} rx={4} />
                <Bar x={bx} y={by} width={xScale.bandwidth()} height={bh} fill={d.color} rx={4}
                  onMouseEnter={() => showTooltip({ tooltipData: d, tooltipLeft: bx + MARGIN.left + xScale.bandwidth() / 2, tooltipTop: by + MARGIN.top - 8 })}
                  onMouseLeave={hideTooltip}
                  className="cursor-pointer hover:opacity-80 transition-opacity"
                />
                <text x={bx + xScale.bandwidth() / 2} y={by - 4} textAnchor="middle" fill={d.color}
                  fontSize={LABEL_SIZE} fontFamily="JetBrains Mono, monospace" fontWeight="600">
                  {format ? format(d.value) : Math.round(d.value)}
                </text>
              </g>
            );
          })}
          <AxisBottom scale={xScale} top={iH} stroke={AXIS_COLOR} tickStroke="transparent"
            tickLabelProps={{ fill: TICK_COLOR, fontSize: 9, fontFamily: 'Inter, sans-serif', textAnchor: 'middle' }} />
          <AxisLeft scale={yScale} stroke={AXIS_COLOR} tickStroke={AXIS_COLOR} numTicks={5}
            tickLabelProps={{ fill: TICK_COLOR, fontSize: 9, fontFamily: 'Inter, sans-serif', textAnchor: 'end', dx: '-0.4em', dy: '0.3em' }}
            tickFormat={(v) => unit === '%' ? `${Math.round(v * 100)}%` : `${Math.round(v)}${unit || ''}`} />
        </Group>
      </svg>
      {tooltipOpen && tooltipData && (
        <TooltipWithBounds top={tooltipTop} left={tooltipLeft} style={tooltipStyles}>
          <strong style={{ color: tooltipData.color }}>{tooltipData.label}</strong><br />
          {format ? format(tooltipData.value) : `${Math.round(tooltipData.value)} ${unit || 'ms'}`}
        </TooltipWithBounds>
      )}
    </div>
  );
}

// ─── P99 vs efSearch line chart ───────────────────────────────────────────────
function EfCurveChart({ data, height = 200 }) {
  const containerRef = useRef(null);
  const { width }    = useParentSize(containerRef);
  const { showTooltip, hideTooltip, tooltipData, tooltipLeft, tooltipTop, tooltipOpen } = useTooltip();

  if (width < 10) return <div ref={containerRef} style={{ height }} />;

  const iW = width - MARGIN.left - MARGIN.right;
  const iH = height - MARGIN.top - MARGIN.bottom;

  const xScale = scaleLinear({ domain: [10, 500], range: [0, iW] });
  const yScale = scaleLinear({ domain: [0, Math.max(...data.map((d) => d.p99)) * 1.1], range: [iH, 0], nice: true });

  const TARGET_P99 = 200;

  return (
    <div ref={containerRef} className="w-full" style={{ height: height + 24 }}>
      <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1 px-1">
        P99 Latency vs efSearch — "Turn this dial first"
      </p>
      <svg width={width} height={height}>
        <rect width={width} height={height} fill="#0f172a" rx="8" />
        <Group left={MARGIN.left} top={MARGIN.top}>
          <GridRows scale={yScale} width={iW} stroke={GRID_COLOR} strokeOpacity={0.8} numTicks={6} />
          <GridColumns scale={xScale} height={iH} stroke={GRID_COLOR} strokeOpacity={0.3} numTicks={8} />

          {/* SLA line */}
          {yScale(TARGET_P99) > 0 && yScale(TARGET_P99) < iH && (
            <>
              <line x1={0} y1={yScale(TARGET_P99)} x2={iW} y2={yScale(TARGET_P99)}
                stroke="#10B981" strokeWidth={1.5} strokeDasharray="5 3" />
              <text x={iW - 4} y={yScale(TARGET_P99) - 4} textAnchor="end" fill="#10B981" fontSize={8} fontFamily="Inter">
                SLA target 200ms
              </text>
            </>
          )}

          {/* Current customer zone */}
          <rect x={xScale(300)} y={0} width={xScale(500) - xScale(300)} height={iH}
            fill="#EF444410" />
          <text x={xScale(400)} y={12} textAnchor="middle" fill="#EF4444" fontSize={8} fontFamily="Inter">
            Customer's zone
          </text>

          {/* P99 line */}
          <LinePath data={data} x={(d) => xScale(d.ef)} y={(d) => yScale(d.p99)}
            stroke="#EF4444" strokeWidth={2.5} curve={curveMonotoneX} />

          {/* Avg line */}
          <LinePath data={data} x={(d) => xScale(d.ef)} y={(d) => yScale(d.avgLatency)}
            stroke="#6366f1" strokeWidth={1.5} strokeDasharray="5 3" curve={curveMonotoneX} />

          {/* Dots */}
          {data.map((d) => (
            <circle key={d.ef} cx={xScale(d.ef)} cy={yScale(d.p99)} r={4}
              fill={d.p99 <= TARGET_P99 ? '#10B981' : '#EF4444'}
              stroke="#0f172a" strokeWidth={1.5}
              onMouseEnter={() => showTooltip({ tooltipData: d, tooltipLeft: xScale(d.ef) + MARGIN.left, tooltipTop: yScale(d.p99) + MARGIN.top })}
              onMouseLeave={hideTooltip}
              className="cursor-pointer"
            />
          ))}

          <AxisBottom scale={xScale} top={iH} stroke={AXIS_COLOR} tickStroke={AXIS_COLOR}
            label="efSearch value" numTicks={8}
            labelProps={{ fill: TICK_COLOR, fontSize: LABEL_SIZE, textAnchor: 'middle' }}
            tickLabelProps={{ fill: TICK_COLOR, fontSize: 9, fontFamily: 'JetBrains Mono, monospace', textAnchor: 'middle' }} />
          <AxisLeft scale={yScale} stroke={AXIS_COLOR} tickStroke={AXIS_COLOR} numTicks={6}
            tickLabelProps={{ fill: TICK_COLOR, fontSize: 9, fontFamily: 'JetBrains Mono, monospace', textAnchor: 'end', dx: '-0.4em', dy: '0.3em' }}
            tickFormat={(v) => `${Math.round(v)}ms`} />
        </Group>
        {/* Legend */}
        <g transform={`translate(${MARGIN.left + 8}, ${MARGIN.top + 4})`}>
          <line x1={0} y1={6} x2={18} y2={6} stroke="#EF4444" strokeWidth={2} />
          <text x={22} y={9} fill="#94a3b8" fontSize={8} fontFamily="Inter">P99</text>
          <line x1={50} y1={6} x2={68} y2={6} stroke="#6366f1" strokeWidth={1.5} strokeDasharray="4 2" />
          <text x={72} y={9} fill="#94a3b8" fontSize={8} fontFamily="Inter">avg</text>
        </g>
      </svg>
      {tooltipOpen && tooltipData && (
        <TooltipWithBounds top={tooltipTop} left={tooltipLeft} style={tooltipStyles}>
          <strong>ef = {tooltipData.ef}</strong><br />
          P99: <strong style={{ color: tooltipData.p99 > TARGET_P99 ? '#EF4444' : '#10B981' }}>{tooltipData.p99}ms</strong><br />
          avg: <strong>{tooltipData.avgLatency}ms</strong>
        </TooltipWithBounds>
      )}
    </div>
  );
}

// ─── Summary verdict card ─────────────────────────────────────────────────────
function VerdictCard({ icon, title, body, accent }) {
  return (
    <div className={`rounded-xl border ${accent} bg-slate-800/30 p-4 flex items-start gap-3`}>
      <span className="text-lg shrink-0">{icon}</span>
      <div>
        <p className="text-sm font-semibold text-white mb-1">{title}</p>
        <p className="text-xs text-slate-400 leading-relaxed">{body}</p>
      </div>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function HypothesisOutcomePanel({ showConclusions = true }) {
  const { scenarioData, params } = useApp();
  const efCurveData = generateEfSearchCurve(params);

  const latData = scenarioData.map((d) => ({ shortLabel: ['Broken', 'Fixed', 'Optimal'][['broken','filtered','optimised'].indexOf(d.scenario)], label: d.label, value: d.latency, color: d.color }));
  const p99Data  = scenarioData.map((d) => ({ shortLabel: ['Broken', 'Fixed', 'Optimal'][['broken','filtered','optimised'].indexOf(d.scenario)], label: d.label, value: d.p99, color: d.color }));
  const recData  = scenarioData.map((d) => ({ shortLabel: ['Broken', 'Fixed', 'Optimal'][['broken','filtered','optimised'].indexOf(d.scenario)], label: d.label, value: d.recall, color: d.color }));
  const precData = scenarioData.map((d) => ({ shortLabel: ['Broken', 'Fixed', 'Optimal'][['broken','filtered','optimised'].indexOf(d.scenario)], label: d.label, value: d.precision, color: d.color }));

  const [s0, s1, s2] = scenarioData;
  const latImprove   = s0 && s2 ? Math.round((1 - s2.latency / s0.latency) * 100) : 0;
  const p99Improve   = s0 && s2 ? Math.round((1 - s2.p99    / s0.p99)    * 100) : 0;
  const precImprove  = s0 && s2 ? Math.round((s2.precision - s0.precision) * 100) : 0;

  return (
    <div className="h-full overflow-y-auto p-5 flex flex-col gap-5 animate-fade-in">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-900/40
          border border-emerald-800/60 text-emerald-300 text-xs font-medium mb-2">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Step 6 — Trade-off Analysis
        </div>
        <h2 className="text-xl font-bold text-white">Impact of Fixes</h2>
        <p className="text-slate-400 text-xs mt-1 leading-relaxed">
          Comparing three states: the customer's broken query, the filter fix, and the fully optimised configuration.
        </p>
      </div>

      {/* ── Legend ── */}
      <div className="flex flex-wrap gap-3">
        {scenarioData.map((d) => (
          <div key={d.scenario} className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full" style={{ background: d.color }} />
            <span className="text-xs text-slate-400">{d.label}</span>
          </div>
        ))}
      </div>

      {/* ── Improvement callouts ── */}
      {s0 && s2 && (
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-emerald-800/50 bg-emerald-950/20 p-3 text-center">
            <p className="text-xl font-bold text-emerald-400">−{p99Improve}%</p>
            <p className="text-[10px] text-emerald-300/70 mt-0.5">P99 reduction</p>
            <p className="text-[9px] text-slate-600">{s0.p99}ms → {s2.p99}ms</p>
          </div>
          <div className="rounded-xl border border-blue-800/50 bg-blue-950/20 p-3 text-center">
            <p className="text-xl font-bold text-blue-400">+{precImprove}pp</p>
            <p className="text-[10px] text-blue-300/70 mt-0.5">Precision gain</p>
            <p className="text-[9px] text-slate-600">{Math.round(s0.precision*100)}% → {Math.round(s2.precision*100)}%</p>
          </div>
          <div className="rounded-xl border border-amber-800/50 bg-amber-950/20 p-3 text-center">
            <p className="text-xl font-bold text-amber-400">~same</p>
            <p className="text-[10px] text-amber-300/70 mt-0.5">Recall impact</p>
            <p className="text-[9px] text-slate-600">±2% recall delta</p>
          </div>
        </div>
      )}

      {/* ── Charts row 1 ── */}
      <div className="grid grid-cols-2 gap-4">
        <ScenarioBarChart data={p99Data}  title="P99 Latency (ms)"     unit="ms"  height={170} />
        <ScenarioBarChart data={precData} title="Result Precision"      unit="%"   height={170} yMax={1}
          format={(v) => `${Math.round(v * 100)}%`} />
      </div>

      {/* ── Charts row 2 ── */}
      <div className="grid grid-cols-2 gap-4">
        <ScenarioBarChart data={latData} title="Avg Latency (ms)"   unit="ms"  height={170} />
        <ScenarioBarChart data={recData} title="Recall"             unit="%"   height={170} yMax={1}
          format={(v) => `${Math.round(v * 100)}%`} />
      </div>

      {/* ── P99 vs efSearch curve ── */}
      <EfCurveChart data={efCurveData} height={210} />

      {/* ── Verdict cards ── */}
      <div className="flex flex-col gap-3">
        <p className="text-sm font-bold text-white">Summary & Recommendations</p>
        <VerdictCard
          icon="✅"
          accent="border-emerald-800/50"
          title="Fix quality first: separate filter from query text"
          body={`Adding Filter.by_property("price").less_than(500) eliminates 100% of out-of-range results. Precision jumps from ~${Math.round(s0?.precision*100 ?? 32)}% to ~${Math.round(s2?.precision*100 ?? 97)}% with no meaningful recall penalty. Cost: ~+${s1 && s0 ? s1.latency - s0.latency : '~30'}ms avg latency — negligible.`}
        />
        <VerdictCard
          icon="⚡"
          accent="border-amber-800/50"
          title="Reduce efSearch to the lowest value that meets your recall SLA"
          body={`ef=${params.efSearch} is likely the primary P99 culprit. Reduce to 128 first. At ef=128, recall ≈ 97–98%. If recall SLA is 95%, ef=64 may suffice. Savings: −40–60% latency from this single change.`}
        />
        <VerdictCard
          icon="🔧"
          accent="border-blue-800/50"
          title="Set alpha=0.5 for product name + description search"
          body="The default alpha=0.75 under-weights BM25. For a Product catalogue where 'iPhone' and 'Blue' are exact keywords, alpha=0.5 improves keyword-match recall and reduces reliance on vector similarity alone."
        />
      </div>
    </div>
  );
}
