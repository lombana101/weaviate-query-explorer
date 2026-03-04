/**
 * MetricCard – small KPI tile used throughout the app.
 *
 * Props:
 *   label       – metric name (string)
 *   value       – formatted value (string | number)
 *   unit        – optional unit suffix (string)
 *   color       – Tailwind text colour class  e.g. "text-blue-400"
 *   trend       – optional: 'up' | 'down' | 'neutral'
 *   description – optional tooltip / subtitle text
 *   small       – render compact variant
 */

import React from 'react';

export default function MetricCard({
  label,
  value,
  unit = '',
  color = 'text-white',
  trend,
  description,
  small = false,
}) {
  const trendIcon =
    trend === 'up'      ? '↑' :
    trend === 'down'    ? '↓' :
    trend === 'neutral' ? '→' : null;

  const trendColor =
    trend === 'up'   ? 'text-rose-400' :
    trend === 'down' ? 'text-emerald-400' : 'text-slate-400';

  return (
    <div
      className={`rounded-xl border border-slate-700/60 bg-slate-800/50 backdrop-blur-sm
        ${small ? 'px-3 py-2' : 'px-4 py-3'} flex flex-col gap-0.5 transition-all duration-300`}
    >
      <span className={`text-slate-400 font-medium uppercase tracking-wider ${small ? 'text-[10px]' : 'text-xs'}`}>
        {label}
      </span>
      <div className="flex items-baseline gap-1">
        <span className={`font-bold tabular-nums ${color} ${small ? 'text-lg' : 'text-2xl'}`}>
          {value ?? '—'}
        </span>
        {unit && (
          <span className={`text-slate-500 ${small ? 'text-[10px]' : 'text-xs'}`}>{unit}</span>
        )}
        {trendIcon && (
          <span className={`text-xs font-semibold ml-1 ${trendColor}`}>{trendIcon}</span>
        )}
      </div>
      {description && (
        <span className="text-slate-500 text-[10px] leading-tight mt-0.5">{description}</span>
      )}
    </div>
  );
}
