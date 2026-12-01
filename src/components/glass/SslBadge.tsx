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
    ? 'border-rose-200/90 bg-rose-50/90 text-rose-700'
    : isWarning
      ? 'border-amber-200/90 bg-amber-50/90 text-amber-700'
      : 'border-slate-200/80 bg-white/75 text-slate-600';

  const label = isExpired ? 'SSL Expired' : `SSL ${daysRemaining}d`;

  return (
    <span
      title={issuer ? `SSL issued by ${issuer} (${daysRemaining} days left)` : `${daysRemaining} days remaining`}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums ${style}`}
    >
      {isExpired || isWarning ? (
        <ShieldAlert className="h-3 w-3 shrink-0" />
      ) : (
        <Lock className="h-2.5 w-2.5 shrink-0 text-emerald-600" />
      )}
      <span>{label}</span>
    </span>
  );
}
