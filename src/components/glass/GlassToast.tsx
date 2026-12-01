'use client';

import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface GlassToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

export function GlassToastStack({ toasts, onDismiss }: GlassToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-5 right-5 z-50 flex max-w-sm flex-col gap-2"
    >
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : t.type === 'error' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-sky-400" />
          );

        return (
          <div
            key={t.id}
            className="glass-panel-strong modal-enter pointer-events-auto flex items-center gap-2.5 rounded-2xl px-4 py-3 text-xs font-medium text-ink shadow-xl"
          >
            {icon}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="rounded-full p-1 text-ink-3 transition hover:bg-white/10 hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
