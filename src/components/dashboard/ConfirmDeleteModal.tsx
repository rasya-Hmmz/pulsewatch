'use client';

import { AlertTriangle, Loader2 } from 'lucide-react';

interface ConfirmDeleteModalProps {
  monitorName: string;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteModal({
  monitorName,
  deleting,
  onCancel,
  onConfirm,
}: ConfirmDeleteModalProps) {
  return (
    <div className="backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-md">
      <div className="glass-panel-strong modal-enter w-full max-w-sm rounded-[26px] p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-rose-400/30 bg-rose-500/15 text-rose-400">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-ink">Delete Monitor</h2>
            <p className="text-xs text-ink-3">This action cannot be undone.</p>
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-ink-2">
          Are you sure you want to remove{' '}
          <strong className="font-semibold text-ink">{monitorName}</strong> along with all of its
          recorded checks and incident history?
        </p>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="glass-pill rounded-full px-4 py-2 text-xs font-medium disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-500 px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-rose-600 disabled:opacity-60"
          >
            {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
