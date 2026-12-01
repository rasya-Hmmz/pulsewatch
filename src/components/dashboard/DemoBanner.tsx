'use client';

import { useState } from 'react';
import { Loader2, RotateCcw } from 'lucide-react';

interface DemoBannerProps {
  onReset: () => Promise<void> | void;
}

export function DemoBanner({ onReset }: DemoBannerProps) {
  const [resetting, setResetting] = useState(false);

  async function handleReset() {
    setResetting(true);
    try {
      const res = await fetch('/api/auth/reset-demo', { method: 'POST' });
      if (res.ok) {
        await onReset();
      }
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="glass-panel mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs">
      <div className="flex items-center gap-2.5 text-slate-700">
        <span className="inline-flex h-2 w-2 rounded-full bg-sky-500" />
        <span>
          <strong className="font-semibold text-slate-900">Demo Workspace</strong> — Feel free to
          add, edit, pause, or ping any monitor.
        </span>
      </div>
      <button
        type="button"
        onClick={handleReset}
        disabled={resetting}
        className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-white/95 hover:text-slate-900 disabled:opacity-60"
      >
        {resetting ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <RotateCcw className="h-3.5 w-3.5" />
        )}
        Reset Demo
      </button>
    </div>
  );
}
