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
import { GlassToastStack, type ToastItem } from '@/components/glass/GlassToast';
import { DemoBanner } from './DemoBanner';
import { MonitorFormModal } from './MonitorFormModal';
import { AlertSettingsModal } from './AlertSettingsModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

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
  const [deletingTarget, setDeletingTarget] = useState<Monitor | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((type: ToastItem['type'], message: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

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

  async function handleCheckNow(monitor: Monitor) {
    setCheckingId(monitor.id);
    try {
      const res = await fetch(`/api/monitors/${monitor.id}/check`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        pushToast('error', data.error || 'Failed to check monitor');
        return;
      }
      await refreshData();
      pushToast(
        data.check.status === 'DOWN' ? 'error' : 'success',
        `${monitor.name}: ${data.check.status} (${data.check.latencyMs}ms)`
      );
    } catch {
      pushToast('error', 'Network error while running check');
    } finally {
      setCheckingId(null);
    }
  }

  async function handleTogglePause(monitor: Monitor) {
    try {
      const res = await fetch(`/api/monitors/${monitor.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPaused: !monitor.isPaused }),
      });
      if (!res.ok) {
        pushToast('error', 'Failed to update monitor state');
        return;
      }
      await refreshData();
      pushToast('info', monitor.isPaused ? `Resumed ${monitor.name}` : `Paused ${monitor.name}`);
    } catch {
      pushToast('error', 'Network error while updating monitor');
    }
  }

  async function handleConfirmDelete() {
    if (!deletingTarget) return;
    setDeletingBusy(true);
    try {
      const res = await fetch(`/api/monitors/${deletingTarget.id}`, { method: 'DELETE' });
      if (!res.ok) {
        pushToast('error', 'Failed to delete monitor');
        return;
      }
      const deletedName = deletingTarget.name;
      setDeletingTarget(null);
      await refreshData();
      pushToast('info', `Deleted ${deletedName}`);
    } catch {
      pushToast('error', 'Network error while deleting monitor');
    } finally {
      setDeletingBusy(false);
    }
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
    <div>
      {isDemo && <DemoBanner onReset={refreshData} />}

      {/* Header */}
      <div className="flex flex-col justify-between gap-3.5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            Endpoint Monitors
          </h1>
          <p className="mt-0.5 text-xs text-ink-3">
            Real-time HTTP uptime, SSL expiry, and automatic incident telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAlertsOpen(true)}
            className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium"
          >
            <Bell className="h-3.5 w-3.5 opacity-75" />
            Alerts
          </button>

          <button
            type="button"
            onClick={handleCopyStatusUrl}
            className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Copied URL
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 opacity-75" />
                <span className="hidden sm:inline">Copy Status Link</span>
                <span className="sm:hidden">Copy Link</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="ios-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium sm:flex-initial"
          >
            <Plus className="h-4 w-4" />
            Add Monitor
          </button>
        </div>
      </div>

      {/* Nested VisionOS KPI Row */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-5">
        <GlassPanel className="spatial-enter stagger-1 glass-hover-lift rounded-2xl p-3.5 sm:p-4">
          <p className="text-[11px] font-medium text-ink-3">Total Monitors</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink sm:mt-1.5 sm:text-2xl">
            {summary.total}
          </p>
        </GlassPanel>

        <GlassPanel className="spatial-enter stagger-2 glass-hover-lift rounded-2xl p-3.5 sm:p-4">
          <p className="text-[11px] font-medium text-ink-3">Operational</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-400 sm:mt-1.5 sm:text-2xl">
            {summary.up}
          </p>
        </GlassPanel>

        <GlassPanel className="spatial-enter stagger-3 glass-hover-lift rounded-2xl p-3.5 sm:p-4">
          <p className="text-[11px] font-medium text-ink-3">Down</p>
          <p
            className={`mt-1 font-mono text-xl font-semibold tabular-nums sm:mt-1.5 sm:text-2xl ${
              summary.down > 0 ? 'text-rose-400' : 'text-ink'
            }`}
          >
            {summary.down}
          </p>
        </GlassPanel>

        <GlassPanel className="spatial-enter stagger-4 glass-hover-lift rounded-2xl p-3.5 sm:p-4">
          <p className="text-[11px] font-medium text-ink-3">Avg Response</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink sm:mt-1.5 sm:text-2xl">
            {summary.avgLatencyMs !== null ? `${summary.avgLatencyMs}ms` : '—'}
          </p>
        </GlassPanel>

        <GlassPanel className="spatial-enter stagger-5 glass-hover-lift col-span-2 rounded-2xl p-3.5 sm:col-span-2 sm:p-4 lg:col-span-1">
          <p className="text-[11px] font-medium text-ink-3">Overall Uptime</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink sm:mt-1.5 sm:text-2xl">
            {summary.overallUptime.toFixed(2)}%
          </p>
        </GlassPanel>
      </div>

      {/* Filter Bar */}
      <div className="mt-5 flex flex-col gap-3 sm:mt-6 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by name or URL..."
            className="glass-input w-full rounded-full py-2 pl-9 pr-4 text-xs"
          />
        </div>

        <div className="glass-pill flex w-full items-center gap-1 overflow-x-auto rounded-full p-1 md:w-auto">
          {(['ALL', 'UP', 'DEGRADED', 'DOWN', 'PAUSED'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-medium transition sm:py-1 ${
                statusFilter === tab
                  ? 'ios-btn-primary'
                  : 'text-ink-2 hover:text-ink'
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
      <div className="mt-5 space-y-3">
        {filtered.length === 0 ? (
          <GlassPanel className="rounded-2xl px-6 py-14 text-center">
            <p className="text-sm font-medium text-ink">No monitors match this view</p>
            <p className="mt-1 text-xs text-ink-3">
              Add a new HTTP/HTTPS endpoint or clear your active filter.
            </p>
          </GlassPanel>
        ) : (
          filtered.map((m) => (
            <GlassPanel
              key={m.id}
              className="glass-hover-lift grid grid-cols-1 items-center gap-4 rounded-2xl px-5 py-4 lg:grid-cols-[1.3fr_1.35fr_auto]"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/monitors/${m.id}`}
                    className="truncate text-sm font-semibold text-ink hover:underline"
                  >
                    {m.name}
                  </Link>
                  <StatusPill status={m.lastStatus} isPaused={m.isPaused} compact />
                  <SslBadge daysRemaining={m.sslDaysRemaining} issuer={m.sslIssuer} />
                  {!m.isPublic && (
                    <span className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-medium text-ink-3">
                      Private
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate font-mono text-xs text-ink-3">{m.url}</p>
              </div>

              <div>
                <UptimeStrip checks={m.recentChecks} slots={30} heightClass="h-6" />
                <div className="mt-1 flex items-center justify-between font-mono text-[10px] tabular-nums text-ink-3">
                  <span>Every {m.intervalSeconds}s</span>
                  <span>
                    {m.lastCheckedAt
                      ? `Checked ${new Date(m.lastCheckedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}`
                      : 'Pending'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-glass-div pt-3 lg:justify-end lg:border-t-0 lg:pt-0">
                <div className="text-left font-mono text-xs tabular-nums lg:text-right">
                  <div className="font-semibold text-ink">{m.uptimePercentage.toFixed(1)}%</div>
                  <div className="text-[11px] text-ink-3">
                    {m.lastLatencyMs !== null ? `${m.lastLatencyMs}ms` : '—'}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    title="Check now"
                    onClick={() => handleCheckNow(m)}
                    disabled={checkingId === m.id}
                    className="glass-pill flex h-9 w-9 items-center justify-center rounded-full disabled:opacity-50 sm:h-8 sm:w-8"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${checkingId === m.id ? 'animate-spin' : ''}`}
                    />
                  </button>
                  <button
                    type="button"
                    title={m.isPaused ? 'Resume' : 'Pause'}
                    onClick={() => handleTogglePause(m)}
                    className="glass-pill flex h-9 w-9 items-center justify-center rounded-full sm:h-8 sm:w-8"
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
                    className="glass-pill flex h-9 w-9 items-center justify-center rounded-full sm:h-8 sm:w-8"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Delete"
                    onClick={() => setDeletingTarget(m)}
                    className="glass-pill flex h-9 w-9 items-center justify-center rounded-full hover:text-rose-400 sm:h-8 sm:w-8"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <Link
                    href={`/monitors/${m.id}`}
                    title="View details"
                    className="glass-pill flex h-9 w-9 items-center justify-center rounded-full sm:h-8 sm:w-8"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </GlassPanel>
          ))
        )}
      </div>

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

      {deletingTarget && (
        <ConfirmDeleteModal
          monitorName={deletingTarget.name}
          deleting={deletingBusy}
          onCancel={() => setDeletingTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      )}

      <GlassToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
