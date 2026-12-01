'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Pause,
  Play,
  RefreshCw,
} from 'lucide-react';
import type { CheckResult, Incident, MonitorWithChecks } from '@/lib/types';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { StatusPill } from '@/components/glass/StatusPill';
import { SslBadge } from '@/components/glass/SslBadge';
import { UptimeStrip } from '@/components/glass/UptimeStrip';
import { LatencyChart } from '@/components/glass/LatencyChart';

interface MonitorDetailClientProps {
  initialData: {
    monitor: MonitorWithChecks;
    checks: CheckResult[];
    incidents: Incident[];
    stats: {
      avgLatencyMs: number | null;
      minLatencyMs: number | null;
      maxLatencyMs: number | null;
      totalChecks: number;
    };
  };
}

function formatDuration(seconds: number | null): string {
  if (seconds === null) return 'Ongoing';
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

export function MonitorDetailClient({ initialData }: MonitorDetailClientProps) {
  const [data, setData] = useState(initialData);
  const [checking, setChecking] = useState(false);

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/monitors/${data.monitor.id}`, { cache: 'no-store' });
    if (res.ok) {
      setData(await res.json());
    }
  }, [data.monitor.id]);

  async function handleCheckNow() {
    setChecking(true);
    try {
      await fetch(`/api/monitors/${data.monitor.id}/check`, { method: 'POST' });
      await refresh();
    } finally {
      setChecking(false);
    }
  }

  async function handleTogglePause() {
    await fetch(`/api/monitors/${data.monitor.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPaused: !data.monitor.isPaused }),
    });
    await refresh();
  }

  const { monitor, checks, incidents, stats } = data;

  return (
    <div>
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-3 transition hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Dashboard
      </Link>

      {/* Header */}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-ink">{monitor.name}</h1>
            <StatusPill status={monitor.lastStatus} isPaused={monitor.isPaused} />
            <SslBadge daysRemaining={monitor.sslDaysRemaining} issuer={monitor.sslIssuer} />
          </div>
          <a
            href={monitor.url}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-flex items-center gap-1 font-mono text-xs text-ink-3 hover:text-ink"
          >
            <span>{monitor.url}</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleTogglePause}
            className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium"
          >
            {monitor.isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {monitor.isPaused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={handleCheckNow}
            disabled={checking}
            className="ios-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
            Check Now
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <GlassPanel className="rounded-2xl p-4">
          <p className="text-[11px] font-medium text-ink-3">Uptime (Recent)</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
            {monitor.uptimePercentage.toFixed(2)}%
          </p>
        </GlassPanel>

        <GlassPanel className="rounded-2xl p-4">
          <p className="text-[11px] font-medium text-ink-3">Avg Latency</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
            {stats.avgLatencyMs !== null ? `${stats.avgLatencyMs}ms` : '—'}
          </p>
        </GlassPanel>

        <GlassPanel className="rounded-2xl p-4">
          <p className="text-[11px] font-medium text-ink-3">Min / Max</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
            {stats.minLatencyMs !== null && stats.maxLatencyMs !== null
              ? `${stats.minLatencyMs} / ${stats.maxLatencyMs}ms`
              : '—'}
          </p>
        </GlassPanel>

        <GlassPanel className="rounded-2xl p-4">
          <p className="text-[11px] font-medium text-ink-3">SSL Certificate</p>
          <p
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              monitor.sslDaysRemaining === null
                ? 'text-ink-3'
                : monitor.sslDaysRemaining <= 0
                  ? 'text-rose-400'
                  : monitor.sslDaysRemaining <= 14
                    ? 'text-amber-400'
                    : 'text-ink'
            }`}
          >
            {monitor.sslDaysRemaining !== null
              ? monitor.sslDaysRemaining <= 0
                ? 'Expired'
                : `${monitor.sslDaysRemaining}d left`
              : 'No HTTPS'}
          </p>
          {monitor.sslIssuer && (
            <p className="mt-0.5 truncate text-[10px] text-ink-3">{monitor.sslIssuer}</p>
          )}
        </GlassPanel>
      </div>

      {/* Latency Chart */}
      <GlassPanel className="mt-6 rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-ink">Response Latency</h2>
            <p className="text-xs text-ink-3">
              Latest {Math.min(checks.length, 40)} probes · Expected HTTP {monitor.expectedStatus}
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-ink-3">
            Degraded &gt; {monitor.degradedMs}ms
          </span>
        </div>
        <LatencyChart checks={checks} degradedMs={monitor.degradedMs} />

        <div className="mt-5 border-t border-glass-div pt-4">
          <p className="mb-2 text-[11px] font-medium text-ink-3">Last 30 Checks</p>
          <UptimeStrip checks={monitor.recentChecks} slots={30} heightClass="h-7" />
        </div>
      </GlassPanel>

      {/* Incidents & Recent Checks */}
      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <GlassPanel className="rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-ink">Incident History</h2>
          {incidents.length === 0 ? (
            <div className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-3 text-xs text-emerald-400">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>No incidents recorded for this monitor.</span>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-white/10">
              {incidents.map((inc) => (
                <div key={inc.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        inc.resolvedAt ? 'text-ink' : 'text-rose-400'
                      }`}
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {inc.resolvedAt ? 'Resolved Incident' : 'Active Outage'}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-ink-3">
                      {formatDuration(inc.durationSeconds)}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-ink-2">{inc.cause}</p>
                  <p className="mt-1 font-mono text-[11px] text-ink-3">
                    Started {new Date(inc.startedAt).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </GlassPanel>

        <GlassPanel className="rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-ink">Recent Probes</h2>
          <div className="mt-3 max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-glass-div text-[11px] font-medium text-ink-3">
                <tr>
                  <th className="pb-2">Status</th>
                  <th className="pb-2">Code</th>
                  <th className="pb-2">Latency</th>
                  <th className="pb-2 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 font-mono tabular-nums">
                {checks.slice(0, 20).map((c) => (
                  <tr key={c.id}>
                    <td className="py-2 font-sans">
                      <StatusPill status={c.status} compact />
                    </td>
                    <td className="py-2 text-ink-2">{c.statusCode ?? 'ERR'}</td>
                    <td className="py-2 text-ink">{c.latencyMs}ms</td>
                    <td className="py-2 text-right text-ink-3">
                      {new Date(c.checkedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassPanel>
      </div>
    </div>
  );
}
