import Link from 'next/link';
import { Activity, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="spatial-window spatial-enter w-full max-w-md rounded-[30px] p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-ink">
          <Activity className="h-5 w-5" />
        </div>
        <p className="mt-5 font-mono text-xs uppercase tracking-widest text-ink-3">Error 404</p>
        <h1 className="mt-1.5 text-xl font-semibold tracking-tight text-ink">
          Page not found
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-ink-2">
          The monitor, status page, or route you are looking for does not exist or may have been
          removed.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            href="/"
            className="ios-btn-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-medium"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>
          <Link
            href="/dashboard"
            className="glass-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium"
          >
            Open Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
