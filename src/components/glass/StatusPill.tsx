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
        className={`inline-flex items-center gap-1.5 rounded-full border border-slate-300/70 bg-slate-100/80 font-medium text-slate-600 ${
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
      wrap: 'border-emerald-200/90 bg-emerald-50/85 text-emerald-700',
      dot: 'bg-emerald-500',
      label: 'Operational',
    },
    DEGRADED: {
      wrap: 'border-amber-200/90 bg-amber-50/90 text-amber-700',
      dot: 'bg-amber-500',
      label: 'Degraded',
    },
    DOWN: {
      wrap: 'border-rose-200/90 bg-rose-50/90 text-rose-700',
      dot: 'bg-rose-500',
      label: 'Down',
    },
    PENDING: {
      wrap: 'border-slate-200/90 bg-slate-100/80 text-slate-600',
      dot: 'bg-slate-400',
      label: 'Pending',
    },
  };

  const s = styles[status] ?? styles.PENDING;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${s.wrap} ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}
