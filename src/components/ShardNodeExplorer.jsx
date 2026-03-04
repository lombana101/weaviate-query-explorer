/**
 * ShardNodeExplorer
 *
 * SVG network diagram showing:
 *  • Coordinator node (top centre)
 *  • N nodes in a horizontal row
 *  • M shards distributed round-robin across nodes
 *  • Animated fan-out arrows during query simulation
 *  • Active-shard highlight with query-type colour
 *  • Node→node lines representing the cluster mesh
 *
 * Layout is calculated geometrically (no D3-force needed for this topology).
 *
 * Props:
 *   compact (bool) – render smaller version for sidebar
 */

import React, { useMemo, useRef, useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { QUERY_COLORS, QUERY_LABELS } from '../simulation/engine';

// ─── Layout calculator ────────────────────────────────────────────────────────
/**
 * Returns pixel positions for coordinator, nodes, and shards
 * given the SVG dimensions and cluster parameters.
 */
function calculateLayout(W, H, nodeCount, shardCount) {
  const PAD = 30;
  const coordY = 50;
  const nodeY  = H * 0.42;
  const shardY = H * 0.78;

  // Coordinator (always centred)
  const coordinator = { x: W / 2, y: coordY };

  // Nodes evenly spaced across width
  const nodeSpacing = (W - PAD * 2) / (nodeCount + 1);
  const nodes = Array.from({ length: nodeCount }, (_, i) => ({
    id: i,
    x:  PAD + nodeSpacing * (i + 1),
    y:  nodeY,
    label: `N${i}`,
  }));

  // Shards assigned round-robin; spread horizontally around parent node
  const shardGroups = Array.from({ length: nodeCount }, () => []);
  for (let s = 0; s < shardCount; s++) shardGroups[s % nodeCount].push(s);

  const shards = [];
  shardGroups.forEach((group, nodeIdx) => {
    const node  = nodes[nodeIdx];
    const total = group.length;
    group.forEach((shardId, pos) => {
      const spread   = Math.min(80, total * 30);
      const offset   = total > 1 ? (pos / (total - 1) - 0.5) * spread : 0;
      shards.push({
        id:     shardId,
        nodeId: nodeIdx,
        x:      node.x + offset,
        y:      shardY,
        label:  `S${shardId}`,
      });
    });
  });

  return { coordinator, nodes, shards };
}

// ─── Arrow path helper ────────────────────────────────────────────────────────
function curvePath(x1, y1, x2, y2) {
  const midY = (y1 + y2) / 2;
  return `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
}

// ─── Animated Arrow ───────────────────────────────────────────────────────────
function Arrow({ path, color, delay = 0, phase }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // SVG elements expose className as a read-only SVGAnimatedString,
    // so we must use setAttribute('class', ...) instead of .className = ...
    el.setAttribute('class', '');
    el.style.animation = 'none';
    void el.offsetWidth; // force reflow to restart animation
    if (phase === 'fanout') {
      el.style.animationDelay = `${delay}ms`;
      el.setAttribute('class', 'arrow-forward');
    } else if (phase === 'returning') {
      el.style.animationDelay = `${delay}ms`;
      el.setAttribute('class', 'arrow-return');
    } else {
      el.setAttribute('class', '');
    }
  }, [phase, delay]);

  return (
    <path
      ref={ref}
      d={path}
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      opacity={phase === 'idle' ? 0.12 : 0.85}
    />
  );
}

// ─── Defs: markers + gradients ────────────────────────────────────────────────
function SvgDefs({ activeColor }) {
  return (
    <defs>
      {/* Arrow markers for each query type */}
      {Object.entries(QUERY_COLORS).map(([qt, col]) => (
        <marker
          key={qt}
          id={`arrow-${qt}`}
          markerWidth="7" markerHeight="7"
          refX="6" refY="3.5" orient="auto"
        >
          <polygon points="0 0, 7 3.5, 0 7" fill={col} />
        </marker>
      ))}
      <marker id="arrow-idle" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
        <polygon points="0 0, 7 3.5, 0 7" fill="#475569" />
      </marker>
      {/* Active shard glow */}
      <filter id="glow">
        <feGaussianBlur stdDeviation="3" result="coloredBlur" />
        <feMerge><feMergeNode in="coloredBlur" /><feMergeNode in="SourceGraphic" /></feMerge>
      </filter>
      {/* Background gradient */}
      <linearGradient id="bgGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#1e293b" />
        <stop offset="100%" stopColor="#0f172a" />
      </linearGradient>
    </defs>
  );
}

// ─── Node shape ───────────────────────────────────────────────────────────────
function NodeCircle({ node, active, compact }) {
  const r = compact ? 18 : 26;
  return (
    <g>
      {active && (
        <circle cx={node.x} cy={node.y} r={r + 8} fill="#6366f120" />
      )}
      <circle
        cx={node.x} cy={node.y} r={r}
        fill={active ? '#1e1b4b' : '#1e293b'}
        stroke={active ? '#6366f1' : '#334155'}
        strokeWidth={active ? 2 : 1.5}
      />
      <text
        x={node.x} y={node.y - (compact ? 4 : 6)}
        textAnchor="middle"
        fill={active ? '#a5b4fc' : '#94a3b8'}
        fontSize={compact ? 8 : 10}
        fontFamily="JetBrains Mono, monospace"
        fontWeight="600"
      >
        {node.label}
      </text>
      <text
        x={node.x} y={node.y + (compact ? 6 : 9)}
        textAnchor="middle"
        fill="#64748b"
        fontSize={compact ? 6 : 8}
        fontFamily="Inter, sans-serif"
      >
        node
      </text>
    </g>
  );
}

// ─── Shard shape ──────────────────────────────────────────────────────────────
function ShardRect({ shard, active, color, compact }) {
  const w = compact ? 28 : 38;
  const h = compact ? 22 : 30;
  return (
    <g filter={active ? 'url(#glow)' : undefined}>
      {/* Stack effect */}
      <rect
        x={shard.x - w / 2 + 3} y={shard.y - h / 2 + 3}
        width={w} height={h} rx="5"
        fill="#1e293b" stroke="#334155" strokeWidth="1"
      />
      <rect
        x={shard.x - w / 2} y={shard.y - h / 2}
        width={w} height={h} rx="5"
        fill={active ? `${color}20` : '#1e293b'}
        stroke={active ? color : '#334155'}
        strokeWidth={active ? 2 : 1.5}
        className={active ? 'shard-pulse' : ''}
        style={{ '--shard-color': color }}
      />
      <text
        x={shard.x} y={shard.y + (compact ? 3 : 4)}
        textAnchor="middle"
        fill={active ? color : '#94a3b8'}
        fontSize={compact ? 7 : 9}
        fontFamily="JetBrains Mono, monospace"
        fontWeight="600"
      >
        {shard.label}
      </text>
    </g>
  );
}

// ─── Coordinator node ─────────────────────────────────────────────────────────
function CoordinatorNode({ pos, isSimulating, compact }) {
  const r = compact ? 20 : 28;
  return (
    <g>
      {isSimulating && (
        <circle cx={pos.x} cy={pos.y} r={r + 10} fill="#6366f115" className="animate-pulse-slow" />
      )}
      <circle
        cx={pos.x} cy={pos.y} r={r}
        fill="#1e1b4b"
        stroke={isSimulating ? '#818cf8' : '#6366f1'}
        strokeWidth="2"
      />
      <text x={pos.x} y={pos.y - (compact ? 5 : 7)}
        textAnchor="middle" fill="#a5b4fc"
        fontSize={compact ? 7 : 9} fontFamily="JetBrains Mono, monospace" fontWeight="700"
      >
        COORD
      </text>
      <text x={pos.x} y={pos.y + (compact ? 6 : 8)}
        textAnchor="middle" fill="#818cf8"
        fontSize={compact ? 6 : 7} fontFamily="Inter, sans-serif"
      >
        {isSimulating ? '● querying…' : '○ ready'}
      </text>
    </g>
  );
}

// ─── Legend ───────────────────────────────────────────────────────────────────
function Legend({ queryType, compact }) {
  if (compact) return null;
  return (
    <g transform="translate(8, 8)">
      <rect width="110" height="22" rx="4" fill="#0f172a" opacity="0.85" />
      <circle cx="12" cy="11" r="4" fill={QUERY_COLORS[queryType] || '#6366f1'} />
      <text x="22" y="15" fill="#94a3b8" fontSize="9" fontFamily="Inter, sans-serif">
        {QUERY_LABELS[queryType] || 'Query'}
      </text>
    </g>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function ShardNodeExplorer({ compact = false }) {
  const { params, queryType, isSimulating, animPhase, activeShards, simulationResult } = useApp();
  const { shardCount, nodeCount } = params;

  const svgRef  = useRef(null);
  const [dims, setDims] = useState({ W: 500, H: compact ? 260 : 380 });

  // Responsive SVG sizing
  useEffect(() => {
    if (!svgRef.current) return;
    const ro = new ResizeObserver(([entry]) => {
      const W = entry.contentRect.width;
      setDims({ W, H: compact ? 240 : Math.max(320, W * 0.72) });
    });
    ro.observe(svgRef.current.parentElement);
    return () => ro.disconnect();
  }, [compact]);

  const { W, H } = dims;
  const layout = useMemo(
    () => calculateLayout(W, H, nodeCount, shardCount),
    [W, H, nodeCount, shardCount]
  );
  const { coordinator, nodes, shards } = layout;
  const qColor = QUERY_COLORS[queryType] || '#6366f1';

  // Decide which arrows to draw
  // coord → node → shard paths
  const coordToNode = nodes.map((n) => ({
    nodeId: n.id,
    path:   curvePath(coordinator.x, coordinator.y, n.x, n.y),
    delay:  0,
  }));

  const nodeToShard = shards.map((s) => ({
    shardId: s.id,
    nodeId:  s.nodeId,
    path:    curvePath(nodes[s.nodeId].x, nodes[s.nodeId].y, s.x, s.y),
    delay:   s.id * 90,
  }));

  // Nodes that have ≥1 active shard
  const activeNodeIds = new Set([...activeShards].map((sid) => shards.find((s) => s.id === sid)?.nodeId).filter((n) => n !== undefined));

  return (
    <div ref={svgRef} className="w-full h-full flex flex-col gap-2">
      {!compact && (
        <div className="flex items-center justify-between px-1">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Cluster Topology
          </p>
          <div className="flex items-center gap-2 text-[10px] text-slate-500">
            <span>{nodeCount} node{nodeCount > 1 ? 's' : ''}</span>
            <span>·</span>
            <span>{shardCount} shard{shardCount > 1 ? 's' : ''}</span>
            {isSimulating && (
              <>
                <span>·</span>
                <span className="text-indigo-400 animate-pulse">● simulating</span>
              </>
            )}
          </div>
        </div>
      )}

      <svg
        width="100%"
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        className="overflow-visible"
      >
        <SvgDefs activeColor={qColor} />

        {/* Background */}
        <rect width={W} height={H} fill="url(#bgGrad)" rx="12" />

        {/* Node–node mesh lines (cluster interconnect) */}
        {nodes.map((na) =>
          nodes
            .filter((nb) => nb.id > na.id)
            .map((nb) => (
              <line
                key={`${na.id}-${nb.id}`}
                x1={na.x} y1={na.y} x2={nb.x} y2={nb.y}
                stroke="#1e293b" strokeWidth="1" strokeDasharray="4 4"
              />
            ))
        )}

        {/* ── Coordinator → Node arrows ── */}
        {coordToNode.map(({ nodeId, path, delay }) => (
          <Arrow
            key={`cn-${nodeId}`}
            path={path}
            color={qColor}
            delay={delay}
            phase={animPhase}
          />
        ))}

        {/* ── Node → Shard arrows ── */}
        {nodeToShard.map(({ shardId, path, delay }) => (
          <Arrow
            key={`ns-${shardId}`}
            path={path}
            color={qColor}
            delay={delay}
            phase={animPhase}
          />
        ))}

        {/* ── Shard nodes ── */}
        {shards.map((shard) => {
          const active = activeShards.has(shard.id);
          const result = simulationResult?.shards.find((r) => r.shardId === shard.id);
          return (
            <g key={`shard-${shard.id}`}>
              <ShardRect shard={shard} active={active} color={qColor} compact={compact} />
              {/* Show latency label after simulation */}
              {result && !isSimulating && (
                <text
                  x={shard.x}
                  y={shard.y + (compact ? 16 : 24)}
                  textAnchor="middle"
                  fill="#64748b"
                  fontSize={compact ? 7 : 8}
                  fontFamily="JetBrains Mono, monospace"
                >
                  {result.latency}ms
                </text>
              )}
            </g>
          );
        })}

        {/* ── Node circles ── */}
        {nodes.map((node) => (
          <NodeCircle
            key={`node-${node.id}`}
            node={node}
            active={activeNodeIds.has(node.id)}
            compact={compact}
          />
        ))}

        {/* ── Coordinator ── */}
        <CoordinatorNode pos={coordinator} isSimulating={isSimulating} compact={compact} />

        {/* Labels for sections */}
        {!compact && (
          <>
            <text x="8" y={coordinator.y + 40} fill="#334155" fontSize="8" fontFamily="Inter">
              ▲ coordinator
            </text>
            <text x="8" y={nodes[0]?.y + 40} fill="#334155" fontSize="8" fontFamily="Inter">
              ▲ nodes
            </text>
            <text x="8" y={shards[0]?.y + 22} fill="#334155" fontSize="8" fontFamily="Inter">
              ▲ shards
            </text>
          </>
        )}

        {/* Legend */}
        <Legend queryType={queryType} compact={compact} />
      </svg>

      {/* ── Per-shard result strip (only after simulation) ── */}
      {simulationResult && !isSimulating && !compact && (
        <div className="grid grid-cols-4 gap-1.5 px-1 animate-fade-in">
          {simulationResult.shards.slice(0, 8).map((s) => (
            <div
              key={s.shardId}
              className="rounded-lg bg-slate-800/60 border border-slate-700 px-2 py-1.5 text-center"
            >
              <p className="text-[10px] font-mono font-bold text-slate-400">{s.label}</p>
              <p style={{ color: qColor }} className="text-xs font-bold tabular-nums">
                {s.latency}ms
              </p>
              <p className="text-[10px] text-slate-500 tabular-nums">
                {(s.recall * 100).toFixed(0)}% recall
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
