'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Activity, ExternalLink, Globe, LayoutDashboard, LogOut } from 'lucide-react';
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

  const isDashboard = pathname === '/dashboard' || pathname.startsWith('/monitors');

  return (
    <div className="min-h-screen px-3 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto flex max-w-[1260px] flex-col gap-4 lg:flex-row lg:items-start lg:gap-5">
        {/* VisionOS Floating Left Vertical Icon Rail */}
        <aside className="glass-nav flex items-center justify-between gap-2 rounded-full px-3 py-2 lg:sticky lg:top-8 lg:flex-col lg:px-2 lg:py-3">
          <div className="flex items-center gap-2 lg:flex-col">
            <Link
              href="/dashboard"
              title="PulseWatch Home"
              className="ios-btn-primary flex h-10 w-10 items-center justify-center rounded-full"
            >
              <Activity className="h-4 w-4" strokeWidth={2.3} />
            </Link>

            <div className="hidden h-px w-6 bg-white/15 lg:my-1 lg:block" />

            <Link
              href="/dashboard"
              title="Dashboard"
              className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
                isDashboard ? 'glass-pill' : 'text-ink-3 hover:bg-white/10 hover:text-ink'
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

          <div className="flex items-center gap-2 lg:mt-4 lg:flex-col">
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
        <div className="spatial-window min-w-0 flex-1 rounded-[32px] p-5 sm:p-7">
          {/* Window Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-glass-div pb-5">
            <div className="flex items-center gap-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-3">
                  PulseWatch Spatial
                </p>
                <p className="text-sm font-semibold text-ink">{user.name}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href={`/status/${user.statusSlug}`}
                target="_blank"
                className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium"
              >
                <span>/status/{user.statusSlug}</span>
                <ExternalLink className="h-3 w-3 opacity-70" />
              </Link>
            </div>
          </div>

          <div className="pt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
