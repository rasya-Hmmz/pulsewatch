'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Activity, ArrowLeft, ExternalLink, Globe, Home, LayoutDashboard, LogOut } from 'lucide-react';
import type { User } from '@/lib/types';
import { ThemeToggle } from './ThemeToggle';

interface SpatialShellProps {
  user: User;
  children: ReactNode;
}

export function SpatialShell({ user, children }: SpatialShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  }

  const isMonitorDetail = pathname.startsWith('/monitors/');
  const isDashboard = pathname === '/dashboard';
  const backHref = isMonitorDetail ? '/dashboard' : '/';
  const backLabel = isMonitorDetail ? 'Back to Dashboard' : 'Home';

  return (
    <div className="min-h-screen px-3 py-4 sm:px-6 sm:py-6 lg:py-8">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-3.5 sm:gap-4 lg:flex-row lg:items-start lg:gap-5">
        {/* VisionOS Floating Left Vertical Icon Rail */}
        <aside className="glass-nav flex items-center justify-between gap-2 rounded-full px-2.5 py-2 lg:sticky lg:top-8 lg:flex-col lg:px-2 lg:py-3">
          <div className="flex items-center gap-1.5 lg:flex-col">
            <Link
              href="/dashboard"
              title="PulseWatch"
              className="ios-btn-primary flex h-10 w-10 items-center justify-center rounded-full"
            >
              <Activity className="h-4 w-4" strokeWidth={2.3} />
            </Link>

            <div className="hidden h-px w-6 bg-white/15 lg:my-1 lg:block" />

            <Link
              href="/"
              title="Landing Page"
              className="flex h-10 w-10 items-center justify-center rounded-full text-ink-3 transition hover:bg-white/10 hover:text-ink"
            >
              <Home className="h-4 w-4" />
            </Link>

            <Link
              href="/dashboard"
              title="Dashboard"
              className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
                isDashboard || isMonitorDetail
                  ? 'glass-pill'
                  : 'text-ink-3 hover:bg-white/10 hover:text-ink'
              }`}
            >
              <LayoutDashboard className="h-4 w-4" />
            </Link>

            <Link
              href={`/status/${user.statusSlug}`}
              target="_blank"
              title="Public Status Page"
              className="flex h-10 w-10 items-center justify-center rounded-full text-ink-3 transition hover:bg-white/10 hover:text-ink"
            >
              <Globe className="h-4 w-4" />
            </Link>
          </div>

          <div className="flex items-center gap-1.5 lg:mt-4 lg:flex-col">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink-3 transition hover:bg-rose-500/20 hover:text-rose-400"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </aside>

        {/* Main Floating VisionOS Frosted Glass Window */}
        <div className="spatial-window spatial-enter min-w-0 flex-1 rounded-[26px] p-4 sm:rounded-[32px] sm:p-6 lg:p-7">
          {/* Window Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-glass-div pb-4">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                href={backHref}
                className="glass-pill inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{backLabel}</span>
              </Link>

              <div className="hidden h-4 w-px bg-white/15 sm:block" />

              <div className="hidden min-w-0 sm:block">
                <p className="truncate text-xs font-semibold text-ink">{user.name}</p>
                <p className="text-[11px] text-ink-3">
                  {isMonitorDetail ? 'Monitor Telemetry' : 'Workspace Overview'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href={`/status/${user.statusSlug}`}
                target="_blank"
                className="glass-pill inline-flex max-w-[160px] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium sm:max-w-none sm:px-3.5"
              >
                <span className="truncate">/status/{user.statusSlug}</span>
                <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
              </Link>
            </div>
          </div>

          <div className="pt-6">{children}</div>

          <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-glass-div pt-4 text-[11px] text-ink-3">
            <span>PulseWatch Spatial</span>
            <span>
              Built by <strong className="font-semibold text-ink-2">Rasya</strong>
            </span>
          </footer>
        </div>
      </div>
    </div>
  );
}
