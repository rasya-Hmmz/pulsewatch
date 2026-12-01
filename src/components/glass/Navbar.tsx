'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Activity, ExternalLink, LogOut } from 'lucide-react';
import type { User } from '@/lib/types';

interface NavbarProps {
  user?: User | null;
}

export function Navbar({ user }: NavbarProps) {
  const router = useRouter();

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 border-b border-white/75 bg-white/60 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href={user ? '/dashboard' : '/'} className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
            <Activity className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-slate-900">
            PulseWatch
          </span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          {user ? (
            <>
              <Link
                href={`/status/${user.statusSlug}`}
                target="_blank"
                className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-white/95 hover:text-slate-900"
              >
                <span>Status Page</span>
                <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
              </Link>
              <span className="hidden text-xs font-medium text-slate-500 sm:inline">
                {user.name}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-white/95 hover:text-rose-600"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/status/demo"
                className="hidden rounded-full px-3.5 py-1.5 text-xs font-medium text-slate-600 transition hover:text-slate-900 sm:inline-flex"
              >
                Live Status
              </Link>
              <Link
                href="/login"
                className="glass-pill rounded-full px-4 py-1.5 text-xs font-medium text-slate-800 transition hover:bg-white/95"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="rounded-full bg-slate-900 px-4 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-slate-800"
              >
                Get Started
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
