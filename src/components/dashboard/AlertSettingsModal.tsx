'use client';

import { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Loader2, Send, X } from 'lucide-react';

interface AlertSettingsModalProps {
  onClose: () => void;
}

export function AlertSettingsModal({ onClose }: AlertSettingsModalProps) {
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookEnabled, setWebhookEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/settings/webhook', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setWebhookUrl(data.webhookUrl || '');
          setWebhookEnabled(Boolean(data.webhookEnabled));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSaving(true);
    try {
      const res = await fetch('/api/settings/webhook', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webhookUrl, webhookEnabled }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to save webhook settings');
        return;
      }
      setSuccessMsg('Alert settings saved.');
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    setError('');
    setSuccessMsg('');
    if (!webhookUrl.trim()) {
      setError('Enter a Discord, Slack, or custom webhook URL first.');
      return;
    }
    setTesting(true);
    try {
      const res = await fetch('/api/settings/webhook/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webhookUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to send test alert');
        return;
      }
      setSuccessMsg(`Test alert delivered (HTTP ${data.statusCode}).`);
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 backdrop-blur-md sm:p-4">
      <div className="glass-panel-strong modal-enter max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[24px] p-5 sm:rounded-[28px] sm:p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="glass-pill flex h-9 w-9 items-center justify-center rounded-xl">
              <Bell className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-ink">Webhook Alerts</h2>
              <p className="text-xs text-ink-3">
                Receive instant notifications on Discord, Slack, or any JSON webhook.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close alert settings"
            className="glass-pill flex h-8 w-8 items-center justify-center rounded-full"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10 text-xs text-ink-3">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading alert settings...
          </div>
        ) : (
          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <div>
              <label
                className="mb-1.5 block text-xs font-medium text-ink-2"
                htmlFor="webhook-url"
              >
                Webhook URL
              </label>
              <input
                id="webhook-url"
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://discord.com/api/webhooks/..."
                className="glass-input w-full rounded-xl px-3.5 py-2.5 font-mono text-xs"
              />
              <p className="mt-1.5 text-[11px] text-ink-3">
                Auto-formats rich embeds for Discord, text blocks for Slack, and JSON for custom
                endpoints.
              </p>
            </div>

            <label className="glass-panel flex cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5">
              <div>
                <span className="block text-xs font-medium text-ink">Enable Incident Alerts</span>
                <span className="block text-[11px] text-ink-3">
                  Notify automatically when a monitor goes DOWN or recovers to UP.
                </span>
              </div>
              <input
                type="checkbox"
                checked={webhookEnabled}
                onChange={(e) => setWebhookEnabled(e.target.checked)}
                className="h-4 w-4 accent-emerald-400"
              />
            </label>

            {error && (
              <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-400">
                {error}
              </div>
            )}

            {successMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={handleTest}
                disabled={testing || saving}
                className="glass-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium disabled:opacity-60"
              >
                {testing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                Send Test Alert
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="glass-pill rounded-full px-4 py-2 text-xs font-medium"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="ios-btn-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-medium disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Settings
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
