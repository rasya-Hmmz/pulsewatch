'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Loader2 } from 'lucide-react';

interface DemoLoginButtonProps {
  label?: string;
  variant?: 'primary' | 'glass';
  className?: string;
}

export function DemoLoginButton({
  label = 'Try Instant Demo',
  variant = 'primary',
  className = '',
}: DemoLoginButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleDemo() {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/demo', { method: 'POST' });
      if (res.ok) {
        router.push('/dashboard');
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  const base =
    variant === 'primary'
      ? 'bg-slate-900 text-white hover:bg-slate-800 shadow-[0_8px_20px_-8px_rgba(15,23,42,0.45)]'
      : 'glass-pill text-slate-800 hover:bg-white/95';

  return (
    <button
      type="button"
      onClick={handleDemo}
      disabled={loading}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition active:scale-[0.98] disabled:opacity-70 ${base} ${className}`}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <>
          <span>{label}</span>
          <ArrowRight className="h-4 w-4" />
        </>
      )}
    </button>
  );
}
