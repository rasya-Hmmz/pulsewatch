'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Activity, ExternalLink, LogOut } from 'lucide-react';
import type { User } from '@/lib/types';
import { ThemeToggle } from './ThemeToggle';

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
    <div className="sticky top-3 z-30 mx-auto max-w-6xl px-3 sm:top-4 sm:px-6">
      <header className="glass-nav flex h-13 items-center justify-between gap-2 rounded-full px-3 sm:h-14 sm:px-5">
        <Link href={user ? '/dashboard' : '/'} className="flex shrink-0 items-center gap-2">
          <span className="ios-btn-primary flex h-8 w-8 items-center justify-center rounded-full">
            <Activity className="h-4 w-4" strokeWidth={2.3} />
          </span>
          <span className="text-sm font-semibold tracking-tight text-ink sm:text-[15px]">
            PulseWatch
          </span>
        </Link>

        <nav className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <ThemeToggle compact />
          {user ? (
            <>
              <Link
                href={`/status/${user.statusSlug}`}
                target="_blank"
                className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium sm:px-3.5"
              >
                <span className="hidden sm:inline">Status Page</span>
                <span className="sm:hidden">Status</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-70" />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="glass-pill inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium hover:text-rose-400 sm:px-3"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/status/demo"
                className="hidden rounded-full px-3.5 py-1.5 text-xs font-medium text-ink-2 transition hover:bg-white/10 hover:text-ink md:inline-flex"
              >
                Live Status
              </Link>
              <Link
                href="/login"
                className="glass-pill rounded-full px-3 py-1.5 text-xs font-medium sm:px-4"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="ios-btn-primary rounded-full px-3 py-1.5 text-xs font-medium sm:px-4"
              >
                <span className="hidden sm:inline">Get Started</span>
                <span className="sm:hidden">Start</span>
              </Link>
            </>
          )}
        </nav>
      </header>
    </div>
  );
}
