'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

interface ThemeToggleProps {
  compact?: boolean;
}

export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const [theme, setTheme] = useState<'dark' | 'warm'>('dark');

  useEffect(() => {
    const saved = window.localStorage.getItem('pulsewatch-theme');
    const next = saved === 'warm' ? 'warm' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
  }, []);

  function toggle() {
    const next = theme === 'dark' ? 'warm' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    window.localStorage.setItem('pulsewatch-theme', next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      title={theme === 'dark' ? 'Switch to Warm Sand Glass' : 'Switch to Dark Smoke Glass'}
      className={`glass-pill inline-flex items-center justify-center gap-1.5 rounded-full text-xs font-medium ${
        compact ? 'h-9 w-9 p-0' : 'px-3 py-1.5'
      }`}
    >
      {theme === 'dark' ? (
        <>
          <Sun className="h-3.5 w-3.5" />
          {!compact && <span className="hidden sm:inline">Warm</span>}
        </>
      ) : (
        <>
          <Moon className="h-3.5 w-3.5" />
          {!compact && <span className="hidden sm:inline">Dark</span>}
        </>
      )}
    </button>
  );
}
