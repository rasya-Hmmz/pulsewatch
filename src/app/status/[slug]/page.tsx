import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Activity, AlertTriangle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { ensureSeeded } from '@/lib/seed';
import { getPublicStatusBySlug } from '@/lib/monitors';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { StatusPill } from '@/components/glass/StatusPill';
import { SslBadge } from '@/components/glass/SslBadge';
import { UptimeStrip } from '@/components/glass/UptimeStrip';
import { ThemeToggle } from '@/components/glass/ThemeToggle';

export const dynamic = 'force-dynamic';

export default async function PublicStatusPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await ensureSeeded();
  const { slug } = await params;
  const data = await getPublicStatusBySlug(slug);
  if (!data) {
    notFound();
  }

  const bannerConfig = {
    OPERATIONAL: {
      bg: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300',
      icon: <CheckCircle2 className="h-5 w-5 text-emerald-400" />,
      title: 'All Systems Operational',
      sub: 'All monitored public services are responding normally.',
    },
    DEGRADED: {
      bg: 'border-amber-400/35 bg-amber-500/15 text-amber-300',
      icon: <AlertTriangle className="h-5 w-5 text-amber-400" />,
      title: 'Degraded Performance',
      sub: 'One or more services are experiencing elevated response times.',
    },
    OUTAGE: {
      bg: 'border-rose-400/35 bg-rose-500/15 text-rose-300',
      icon: <AlertTriangle className="h-5 w-5 text-rose-400" />,
      title: 'Partial System Outage',
      sub: 'One or more public endpoints are currently unreachable.',
    },
  }[data.overallState];

  return (
    <div className="min-h-screen px-4 py-10 sm:px-6">
      <div className="spatial-window mx-auto max-w-3xl rounded-[32px] p-5 sm:p-7">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-glass-div pb-5">
          <div className="flex items-center gap-2.5">
            <span className="ios-btn-primary flex h-9 w-9 items-center justify-center rounded-full">
              <Activity className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-ink">
                {data.workspaceName}
              </h1>
              <p className="font-mono text-[11px] text-ink-3">Status Page · /status/{data.slug}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <Link
              href="/"
              className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to PulseWatch</span>
            </Link>
          </div>
        </header>

        {/* Overall Banner */}
        <div
          className={`mt-6 flex items-center justify-between gap-4 rounded-2xl border p-4 backdrop-blur-xl ${bannerConfig.bg}`}
        >
          <div className="flex items-center gap-3.5">
            {bannerConfig.icon}
            <div>
              <h2 className="text-sm font-semibold text-ink">{bannerConfig.title}</h2>
              <p className="text-xs text-ink-2">{bannerConfig.sub}</p>
            </div>
          </div>
          <div className="hidden text-right font-mono text-xs tabular-nums sm:block">
            <div className="font-semibold text-ink">{data.summary.overallUptime.toFixed(2)}%</div>
            <div className="text-[11px] text-ink-3">Overall uptime</div>
          </div>
        </div>

        {/* Public Monitors */}
        <div className="mt-6">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-3">
            Services ({data.monitors.length})
          </h3>

          {data.monitors.length === 0 ? (
            <GlassPanel className="px-5 py-10 text-center text-xs text-ink-3">
              No public services have been published yet.
            </GlassPanel>
          ) : (
            <div className="space-y-3">
              {data.monitors.map((m) => (
                <GlassPanel key={m.id} className="rounded-2xl px-4 py-4">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">{m.name}</span>
                      <StatusPill status={m.lastStatus} isPaused={m.isPaused} compact />
                      <SslBadge daysRemaining={m.sslDaysRemaining} issuer={m.sslIssuer} />
                    </div>
                    <div className="flex items-center gap-3 font-mono text-xs tabular-nums text-ink-2">
                      <span>{m.lastLatencyMs !== null ? `${m.lastLatencyMs}ms` : '—'}</span>
                      <span className="font-semibold text-ink">
                        {m.uptimePercentage.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                  <UptimeStrip checks={m.recentChecks} slots={30} heightClass="h-6" />
                </GlassPanel>
              ))}
            </div>
          )}
        </div>

        {/* Recent Incidents */}
        <GlassPanel className="mt-6 rounded-2xl p-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3">
            Recent Incidents
          </h3>
          {data.incidents.length === 0 ? (
            <p className="mt-3 text-xs text-ink-3">No recent incidents reported.</p>
          ) : (
            <div className="mt-3 divide-y divide-white/10">
              {data.incidents.map((inc) => (
                <div key={inc.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">
                      {inc.monitorName || 'Endpoint'} —{' '}
                      <span className={inc.resolvedAt ? 'text-emerald-400' : 'text-rose-400'}>
                        {inc.resolvedAt ? 'Resolved' : 'Investigating'}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-ink-3">
                      {new Date(inc.startedAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-ink-2">{inc.cause}</p>
                </div>
              ))}
            </div>
          )}
        </GlassPanel>

        <footer className="mt-6 flex items-center justify-between border-t border-glass-div pt-4 text-[11px] text-ink-3">
          <span>PulseWatch Status</span>
          <span>
            Crafted by <strong className="font-semibold text-ink-2">Rasya</strong>
          </span>
        </footer>
      </div>
    </div>
  );
}
