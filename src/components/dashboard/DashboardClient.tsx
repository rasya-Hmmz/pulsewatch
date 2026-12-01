'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  Check,
  ChevronRight,
  Copy,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type { DashboardSummary, Monitor, MonitorWithChecks, User } from '@/lib/types';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { StatusPill } from '@/components/glass/StatusPill';
import { SslBadge } from '@/components/glass/SslBadge';
import { UptimeStrip } from '@/components/glass/UptimeStrip';
import { DemoBanner } from './DemoBanner';
import { MonitorFormModal } from './MonitorFormModal';
import { AlertSettingsModal } from './AlertSettingsModal';

interface DashboardClientProps {
  user: User;
  isDemo: boolean;
  initialMonitors: MonitorWithChecks[];
  initialSummary: DashboardSummary;
}

export function DashboardClient({
  user,
  isDemo,
  initialMonitors,
  initialSummary,
}: DashboardClientProps) {
  const [monitors, setMonitors] = useState<MonitorWithChecks[]>(initialMonitors);
  const [summary, setSummary] = useState<DashboardSummary>(initialSummary);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'UP' | 'DEGRADED' | 'DOWN' | 'PAUSED'>(
    'ALL'
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [editing, setEditing] = useState<Monitor | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const refreshData = useCallback(async () => {
    const res = await fetch('/api/monitors', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setMonitors(data.monitors);
      setSummary(data.summary);
    }
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshData();
      }
    }, 15_000);
    return () => clearInterval(id);
  }, [refreshData]);

  async function handleCheckNow(monitorId: string) {
    setCheckingId(monitorId);
    try {
      await fetch(`/api/monitors/${monitorId}/check`, { method: 'POST' });
      await refreshData();
    } finally {
      setCheckingId(null);
    }
  }

  async function handleTogglePause(monitor: Monitor) {
    await fetch(`/api/monitors/${monitor.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPaused: !monitor.isPaused }),
    });
    await refreshData();
  }

  async function handleDelete(monitor: Monitor) {
    if (!window.confirm(`Delete monitor "${monitor.name}" and its check history?`)) return;
    await fetch(`/api/monitors/${monitor.id}`, { method: 'DELETE' });
    await refreshData();
  }

  function handleCopyStatusUrl() {
    const url = `${window.location.origin}/status/${user.statusSlug}`;
    void navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const filtered = monitors.filter((m) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q || m.name.toLowerCase().includes(q) || m.url.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'PAUSED') return m.isPaused;
    return !m.isPaused && m.lastStatus === statusFilter;
  });

  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6">
      {isDemo && <DemoBanner onReset={refreshData} />}

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Workspace</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Endpoint Monitors
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAlertsOpen(true)}
            className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-white/95"
          >
            <Bell className="h-3.5 w-3.5 text-slate-400" />
            Alerts
          </button>

          <button
            type="button"
            onClick={handleCopyStatusUrl}
            className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-white/95"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Copied Status URL
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-slate-400" />
                Copy /status/{user.statusSlug}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Add Monitor
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="mt-6 grid grid-cols-2 gap-3.5 lg:grid-cols-5">
        <GlassPanel className="p-4">
          <p className="text-[11px] font-medium text-slate-500">Total Monitors</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {summary.total}
          </p>
        </GlassPanel>

        <GlassPanel className="p-4">
          <p className="text-[11px] font-medium text-slate-500">Operational</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-600">
            {summary.up}
          </p>
        </GlassPanel>

        <GlassPanel className="p-4">
          <p className="text-[11px] font-medium text-slate-500">Down</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
              summary.down > 0 ? 'text-rose-600' : 'text-slate-900'
            }`}
          >
            {summary.down}
          </p>
        </GlassPanel>

        <GlassPanel className="p-4">
          <p className="text-[11px] font-medium text-slate-500">Avg Response</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {summary.avgLatencyMs !== null ? `${summary.avgLatencyMs}ms` : '—'}
          </p>
        </GlassPanel>

        <GlassPanel className="col-span-2 p-4 lg:col-span-1">
          <p className="text-[11px] font-medium text-slate-500">Overall Uptime</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {summary.overallUptime.toFixed(2)}%
          </p>
        </GlassPanel>
      </div>

      {/* Filter Bar */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by name or URL..."
            className="glass-input w-full rounded-full py-2 pl-9 pr-4 text-xs text-slate-800 placeholder:text-slate-400"
          />
        </div>

        <div className="glass-pill inline-flex items-center gap-1 rounded-full p-1">
          {(['ALL', 'UP', 'DEGRADED', 'DOWN', 'PAUSED'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                statusFilter === tab
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'ALL'
                ? 'All'
                : tab === 'UP'
                  ? 'Operational'
                  : tab === 'DEGRADED'
                    ? 'Degraded'
                    : tab === 'DOWN'
                      ? 'Down'
                      : 'Paused'}
            </button>
          ))}
        </div>
      </div>

      {/* Monitor List */}
      <GlassPanel strong className="mt-4 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-800">No monitors match this view</p>
            <p className="mt-1 text-xs text-slate-500">
              Add a new HTTP/HTTPS endpoint or clear your active filter.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200/65">
            {filtered.map((m) => (
              <div
                key={m.id}
                className="grid grid-cols-1 items-center gap-4 px-5 py-4 transition hover:bg-white/45 lg:grid-cols-[1.3fr_1.4fr_auto]"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/monitors/${m.id}`}
                      className="truncate text-sm font-semibold text-slate-900 hover:text-sky-700"
                    >
                      {m.name}
                    </Link>
                    <StatusPill status={m.lastStatus} isPaused={m.isPaused} compact />
                    <SslBadge daysRemaining={m.sslDaysRemaining} issuer={m.sslIssuer} />
                    {!m.isPublic && (
                      <span className="rounded-full border border-slate-200 bg-slate-100/80 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                        Private
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate font-mono text-xs text-slate-500">{m.url}</p>
                </div>

                <div>
                  <UptimeStrip checks={m.recentChecks} slots={30} heightClass="h-6" />
                  <div className="mt-1 flex items-center justify-between font-mono text-[10px] tabular-nums text-slate-400">
                    <span>Every {m.intervalSeconds}s</span>
                    <span>
                      {m.lastCheckedAt
                        ? `Last checked ${new Date(m.lastCheckedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}`
                        : 'Not checked yet'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 lg:justify-end">
                  <div className="text-right font-mono text-xs tabular-nums">
                    <div className="font-semibold text-slate-900">
                      {m.uptimePercentage.toFixed(1)}%
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {m.lastLatencyMs !== null ? `${m.lastLatencyMs}ms` : '—'}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Check now"
                      onClick={() => handleCheckNow(m.id)}
                      disabled={checkingId === m.id}
                      className="glass-pill flex h-8 w-8 items-center justify-center rounded-full text-slate-600 transition hover:bg-white hover:text-sky-600 disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${checkingId === m.id ? 'animate-spin' : ''}`}
                      />
                    </button>
                    <button
                      type="button"
                      title={m.isPaused ? 'Resume' : 'Pause'}
                      onClick={() => handleTogglePause(m)}
                      className="glass-pill flex h-8 w-8 items-center justify-center rounded-full text-slate-600 transition hover:bg-white hover:text-slate-900"
                    >
                      {m.isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      title="Edit"
                      onClick={() => {
                        setEditing(m);
                        setModalOpen(true);
                      }}
                      className="glass-pill flex h-8 w-8 items-center justify-center rounded-full text-slate-600 transition hover:bg-white hover:text-slate-900"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Delete"
                      onClick={() => handleDelete(m)}
                      className="glass-pill flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-white hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <Link
                      href={`/monitors/${m.id}`}
                      title="View details"
                      className="glass-pill flex h-8 w-8 items-center justify-center rounded-full text-slate-600 transition hover:bg-white hover:text-slate-900"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassPanel>

      {modalOpen && (
        <MonitorFormModal
          monitor={editing}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
          onSaved={refreshData}
        />
      )}

      {alertsOpen && <AlertSettingsModal onClose={() => setAlertsOpen(false)} />}
    </main>
  );
}
