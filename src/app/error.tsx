'use client';

import Link from 'next/link';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="spatial-window spatial-enter w-full max-w-md rounded-[30px] p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-400/30 bg-rose-500/15 text-rose-400">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-xl font-semibold tracking-tight text-ink">
          Something went wrong
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-ink-2">
          An unexpected error occurred while loading this view. Your data is safe — try refreshing
          or return to the home page.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={reset}
            className="ios-btn-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-medium"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Try Again
          </button>
          <Link
            href="/"
            className="glass-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
