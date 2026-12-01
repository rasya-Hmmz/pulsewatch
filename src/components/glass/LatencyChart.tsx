'use client';

import { useState } from 'react';
import type { CheckResult } from '@/lib/types';

interface LatencyChartProps {
  checks: CheckResult[];
  degradedMs: number;
}

export function LatencyChart({ checks, degradedMs }: LatencyChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const points = [...checks].reverse().slice(-40);

  if (points.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center rounded-2xl border border-dashed border-slate-200/80 bg-white/40 text-xs text-slate-500">
        No check telemetry recorded yet. Run a check to plot response latency.
      </div>
    );
  }

  const width = 760;
  const height = 210;
  const padLeft = 46;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 28;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxRaw = Math.max(...points.map((p) => p.latencyMs), 100);
  const maxY = Math.ceil((maxRaw * 1.15) / 50) * 50;

  const coords = points.map((p, i) => {
    const x =
      points.length === 1 ? padLeft + chartW / 2 : padLeft + (i / (points.length - 1)) * chartW;
    const y = padTop + chartH - (p.latencyMs / maxY) * chartH;
    return { x, y, check: p };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`;

  const yTicks = [0, Math.round(maxY / 2), maxY];
  const degradedY =
    degradedMs <= maxY ? padTop + chartH - (degradedMs / maxY) * chartH : null;

  const active = hoverIdx !== null ? coords[hoverIdx] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-56 w-full overflow-visible"
        role="img"
        aria-label="Response latency chart"
      >
        <defs>
          <linearGradient id="pwLatencyFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0284c7" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => {
          const y = padTop + chartH - (tick / maxY) * chartH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="var(--divider)"
                strokeDasharray="3 4"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[var(--fg-muted)] font-mono text-[10px]"
              >
                {tick}ms
              </text>
            </g>
          );
        })}

        {degradedY !== null && (
          <g>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={degradedY}
              y2={degradedY}
              stroke="rgba(245, 158, 11, 0.55)"
              strokeDasharray="4 4"
            />
            <text
              x={width - padRight}
              y={degradedY - 4}
              textAnchor="end"
              className="fill-amber-600 font-mono text-[10px]"
            >
              degraded ({degradedMs}ms)
            </text>
          </g>
        )}

        <path d={areaPath} fill="url(#pwLatencyFill)" />
        <path
          d={linePath}
          fill="none"
          stroke="#0284c7"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="chart-line-draw"
        />

        {coords.map((c, idx) => {
          const dotColor =
            c.check.status === 'DOWN'
              ? '#e11d48'
              : c.check.status === 'DEGRADED'
                ? '#d97706'
                : '#0284c7';
          return (
            <g key={c.check.id}>
              <circle
                cx={c.x}
                cy={c.y}
                r={hoverIdx === idx ? 5 : 2.6}
                fill={dotColor}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              <rect
                x={c.x - 10}
                y={padTop}
                width={20}
                height={chartH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            </g>
          );
        })}

        <text
          x={padLeft}
          y={height - 6}
          className="fill-slate-400 font-mono text-[10px]"
        >
          {new Date(points[0].checkedAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </text>
        <text
          x={width - padRight}
          y={height - 6}
          textAnchor="end"
          className="fill-slate-400 font-mono text-[10px]"
        >
          {new Date(points[points.length - 1].checkedAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </text>
      </svg>

      {active && (
        <div className="pointer-events-none absolute right-2 top-2 rounded-xl border border-white/90 bg-slate-900/90 px-3 py-1.5 text-[11px] text-white shadow-lg backdrop-blur-md">
          <span className="font-semibold">{active.check.status}</span>
          <span className="mx-1.5 text-slate-400">·</span>
          <span className="font-mono tabular-nums">{active.check.latencyMs}ms</span>
          {active.check.statusCode !== null && (
            <>
              <span className="mx-1.5 text-slate-400">·</span>
              <span className="font-mono tabular-nums">HTTP {active.check.statusCode}</span>
            </>
          )}
          <span className="mx-1.5 text-slate-400">·</span>
          <span className="font-mono text-slate-300">
            {new Date(active.check.checkedAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}
          </span>
        </div>
      )}
    </div>
  );
}
