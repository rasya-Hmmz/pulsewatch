'use client';

import { useState } from 'react';
import { Loader2, X } from 'lucide-react';
import type { Monitor } from '@/lib/types';

interface MonitorFormModalProps {
  monitor?: Monitor | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

export function MonitorFormModal({ monitor, onClose, onSaved }: MonitorFormModalProps) {
  const isEdit = Boolean(monitor);
  const [name, setName] = useState(monitor?.name ?? '');
  const [url, setUrl] = useState(monitor?.url ?? '');
  const [intervalSeconds, setIntervalSeconds] = useState(monitor?.intervalSeconds ?? 60);
  const [expectedStatus, setExpectedStatus] = useState(monitor?.expectedStatus ?? 200);
  const [degradedMs, setDegradedMs] = useState(monitor?.degradedMs ?? 1500);
  const [isPublic, setIsPublic] = useState(monitor?.isPublic ?? true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const endpoint = isEdit ? `/api/monitors/${monitor!.id}` : '/api/monitors';
      const method = isEdit ? 'PATCH' : 'POST';
      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          url,
          intervalSeconds: Number(intervalSeconds),
          expectedStatus: Number(expectedStatus),
          degradedMs: Number(degradedMs),
          isPublic,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to save monitor');
        return;
      }
      await onSaved();
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-sm">
      <div className="glass-panel-strong w-full max-w-lg rounded-[26px] p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              {isEdit ? 'Edit Monitor' : 'Add Monitor'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Configure an HTTP or HTTPS endpoint to check automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="glass-pill flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700" htmlFor="m-name">
              Display Name
            </label>
            <input
              id="m-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Production API"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700" htmlFor="m-url">
              Endpoint URL
            </label>
            <input
              id="m-url"
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://api.example.com/health"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 font-mono text-xs text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700" htmlFor="m-int">
                Interval (sec)
              </label>
              <select
                id="m-int"
                value={intervalSeconds}
                onChange={(e) => setIntervalSeconds(Number(e.target.value))}
                className="glass-input w-full rounded-xl px-3 py-2.5 text-xs text-slate-900"
              >
                <option value={30}>30s</option>
                <option value={60}>60s</option>
                <option value={300}>5m</option>
                <option value={900}>15m</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700" htmlFor="m-code">
                Expected HTTP
              </label>
              <input
                id="m-code"
                type="number"
                min={100}
                max={599}
                value={expectedStatus}
                onChange={(e) => setExpectedStatus(Number(e.target.value))}
                className="glass-input w-full rounded-xl px-3 py-2.5 font-mono text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700" htmlFor="m-deg">
                Degraded (ms)
              </label>
              <input
                id="m-deg"
                type="number"
                min={100}
                max={15000}
                step={100}
                value={degradedMs}
                onChange={(e) => setDegradedMs(Number(e.target.value))}
                className="glass-input w-full rounded-xl px-3 py-2.5 font-mono text-xs text-slate-900"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200/70 bg-white/55 px-3.5 py-2.5">
            <div>
              <span className="block text-xs font-medium text-slate-800">
                Show on Public Status Page
              </span>
              <span className="block text-[11px] text-slate-500">
                Include this monitor&apos;s uptime bar on your public status link.
              </span>
            </div>
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="h-4 w-4 accent-slate-900"
            />
          </label>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="glass-pill rounded-full px-4 py-2 text-xs font-medium text-slate-700 hover:bg-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-5 py-2 text-xs font-medium text-white shadow-sm hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isEdit ? 'Save Changes' : 'Create Monitor'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
