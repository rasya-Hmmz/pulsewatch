'use client';

import { useState } from 'react';
import type { CheckResult } from '@/lib/types';

interface UptimeStripProps {
  checks: CheckResult[];
  slots?: number;
  heightClass?: string;
}

export function UptimeStrip({ checks, slots = 30, heightClass = 'h-7' }: UptimeStripProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const padded: Array<CheckResult | null> = [];
  const slice = checks.slice(-slots);
  const emptyCount = Math.max(0, slots - slice.length);
  for (let i = 0; i < emptyCount; i += 1) {
    padded.push(null);
  }
  for (const c of slice) {
    padded.push(c);
  }

  const activeCheck = hoveredIdx !== null ? padded[hoveredIdx] : null;

  return (
    <div className="relative">
      <div className={`flex items-center gap-[2px] sm:gap-[3px] ${heightClass}`}>
        {padded.map((check, idx) => {
          const colorClass = !check
            ? 'bg-[var(--strip-empty)]'
            : check.status === 'UP'
              ? 'bg-emerald-400/85 hover:bg-emerald-400'
              : check.status === 'DEGRADED'
                ? 'bg-amber-400/90 hover:bg-amber-400'
                : 'bg-rose-500/90 hover:bg-rose-400';

          return (
            <button
              key={check?.id ?? `empty-${idx}`}
              type="button"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onFocus={() => setHoveredIdx(idx)}
              onBlur={() => setHoveredIdx(null)}
              aria-label={
                check
                  ? `${check.status} ${check.latencyMs}ms at ${new Date(check.checkedAt).toLocaleTimeString()}`
                  : 'No data'
              }
              className={`h-full flex-1 rounded-[3px] transition-transform duration-150 hover:scale-y-110 focus:outline-none ${colorClass}`}
            />
          );
        })}
      </div>

      {activeCheck && (
        <div className="pointer-events-none absolute -top-12 right-0 z-20 whitespace-nowrap rounded-xl border border-white/90 bg-slate-900/90 px-2.5 py-1.5 text-[11px] text-white shadow-lg backdrop-blur-md">
          <span className="font-semibold">{activeCheck.status}</span>
          <span className="mx-1.5 text-slate-400">·</span>
          <span className="font-mono tabular-nums">{activeCheck.latencyMs}ms</span>
          {activeCheck.statusCode !== null && (
            <>
              <span className="mx-1.5 text-slate-400">·</span>
              <span className="font-mono tabular-nums">HTTP {activeCheck.statusCode}</span>
            </>
          )}
          <span className="mx-1.5 text-slate-400">·</span>
          <span className="font-mono text-slate-300">
            {new Date(activeCheck.checkedAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>
      )}
    </div>
  );
}
