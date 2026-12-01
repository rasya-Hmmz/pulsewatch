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
    <div className="sticky top-4 z-30 mx-auto max-w-6xl px-4 sm:px-6">
      <header className="glass-nav flex h-14 items-center justify-between rounded-full px-3.5 sm:px-5">
        <Link href={user ? '/dashboard' : '/'} className="flex items-center gap-2.5">
          <span className="ios-btn-primary flex h-8 w-8 items-center justify-center rounded-full">
            <Activity className="h-4 w-4" strokeWidth={2.3} />
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-ink">PulseWatch</span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-2.5">
          <ThemeToggle />
          {user ? (
            <>
              <Link
                href={`/status/${user.statusSlug}`}
                target="_blank"
                className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium"
              >
                <span>Status Page</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-70" />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium hover:text-rose-400"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/status/demo"
                className="hidden rounded-full px-3.5 py-1.5 text-xs font-medium text-ink-2 transition hover:bg-white/10 hover:text-ink sm:inline-flex"
              >
                Live Status
              </Link>
              <Link
                href="/login"
                className="glass-pill rounded-full px-4 py-1.5 text-xs font-medium"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="ios-btn-primary rounded-full px-4 py-1.5 text-xs font-medium"
              >
                Get Started
              </Link>
            </>
          )}
        </nav>
      </header>
    </div>
  );
}
