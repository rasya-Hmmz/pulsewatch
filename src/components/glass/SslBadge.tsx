import { Lock, ShieldAlert } from 'lucide-react';

interface SslBadgeProps {
  daysRemaining: number | null;
  issuer?: string | null;
}

export function SslBadge({ daysRemaining, issuer }: SslBadgeProps) {
  if (daysRemaining === null) return null;

  const isExpired = daysRemaining <= 0;
  const isWarning = !isExpired && daysRemaining <= 14;

  const style = isExpired
    ? 'border-rose-400/35 bg-rose-500/15 text-rose-400'
    : isWarning
      ? 'border-amber-400/35 bg-amber-500/15 text-amber-400'
      : 'border-white/15 bg-white/10 text-ink-2';

  const label = isExpired ? 'SSL Expired' : `SSL ${daysRemaining}d`;

  return (
    <span
      title={issuer ? `SSL issued by ${issuer} (${daysRemaining} days left)` : `${daysRemaining} days remaining`}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums ${style}`}
    >
      {isExpired || isWarning ? (
        <ShieldAlert className="h-3 w-3 shrink-0" />
      ) : (
        <Lock className="h-2.5 w-2.5 shrink-0 text-emerald-400" />
      )}
      <span>{label}</span>
    </span>
  );
}
