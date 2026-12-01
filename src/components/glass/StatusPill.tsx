import type { MonitorStatus } from '@/lib/types';

interface StatusPillProps {
  status: MonitorStatus;
  isPaused?: boolean;
  compact?: boolean;
}

export function StatusPill({ status, isPaused = false, compact = false }: StatusPillProps) {
  if (isPaused) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 font-medium text-ink-2 ${
          compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
        }`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
        Paused
      </span>
    );
  }

  const styles: Record<MonitorStatus, { wrap: string; dot: string; label: string }> = {
    UP: {
      wrap: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-400',
      dot: 'bg-emerald-400',
      label: 'Operational',
    },
    DEGRADED: {
      wrap: 'border-amber-400/35 bg-amber-500/15 text-amber-400',
      dot: 'bg-amber-400',
      label: 'Degraded',
    },
    DOWN: {
      wrap: 'border-rose-400/35 bg-rose-500/15 text-rose-400',
      dot: 'bg-rose-400',
      label: 'Down',
    },
    PENDING: {
      wrap: 'border-white/15 bg-white/10 text-ink-2',
      dot: 'bg-slate-400',
      label: 'Pending',
    },
  };

  const s = styles[status] ?? styles.PENDING;
  const shouldPulse = status === 'UP' || status === 'DOWN';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${s.wrap} ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <span className="relative flex h-1.5 w-1.5">
        {shouldPulse && (
          <span
            className={`status-pulse absolute inline-flex h-full w-full rounded-full ${s.dot}`}
          />
        )}
        <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${s.dot}`} />
      </span>
      {s.label}
    </span>
  );
}
