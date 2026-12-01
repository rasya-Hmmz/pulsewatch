import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Activity, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { ensureSeeded } from '@/lib/seed';
import { getPublicStatusBySlug } from '@/lib/monitors';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { StatusPill } from '@/components/glass/StatusPill';
import { UptimeStrip } from '@/components/glass/UptimeStrip';

export const dynamic = 'force-dynamic';

export default async function PublicStatusPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  ensureSeeded();
  const { slug } = await params;
  const data = getPublicStatusBySlug(slug);
  if (!data) {
    notFound();
  }

  const bannerConfig = {
    OPERATIONAL: {
      bg: 'border-emerald-200/90 bg-emerald-50/75 text-emerald-900',
      icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
      title: 'All Systems Operational',
      sub: 'All monitored public services are responding normally.',
    },
    DEGRADED: {
      bg: 'border-amber-200/90 bg-amber-50/80 text-amber-900',
      icon: <AlertTriangle className="h-5 w-5 text-amber-600" />,
      title: 'Degraded Performance',
      sub: 'One or more services are experiencing elevated response times.',
    },
    OUTAGE: {
      bg: 'border-rose-200/90 bg-rose-50/80 text-rose-900',
      icon: <AlertTriangle className="h-5 w-5 text-rose-600" />,
      title: 'Partial System Outage',
      sub: 'One or more public endpoints are currently unreachable.',
    },
  }[data.overallState];

  return (
    <div className="min-h-screen px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-3xl">
        {/* Header */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
              <Activity className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-slate-900">
                {data.workspaceName}
              </h1>
              <p className="font-mono text-[11px] text-slate-500">Status Page · /status/{data.slug}</p>
            </div>
          </div>

          <Link
            href="/"
            className="glass-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-white"
          >
            Powered by PulseWatch
          </Link>
        </header>

        {/* Overall Banner */}
        <div
          className={`mt-6 flex items-center justify-between gap-4 rounded-[22px] border p-5 backdrop-blur-xl ${bannerConfig.bg}`}
        >
          <div className="flex items-center gap-3.5">
            {bannerConfig.icon}
            <div>
              <h2 className="text-base font-semibold">{bannerConfig.title}</h2>
              <p className="text-xs opacity-80">{bannerConfig.sub}</p>
            </div>
          </div>
          <div className="hidden text-right font-mono text-xs tabular-nums sm:block">
            <div className="font-semibold">{data.summary.overallUptime.toFixed(2)}%</div>
            <div className="text-[11px] opacity-75">Overall uptime</div>
          </div>
        </div>

        {/* Public Monitors */}
        <GlassPanel strong className="mt-6 overflow-hidden">
          <div className="border-b border-slate-200/70 px-5 py-3.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Services ({data.monitors.length})
            </h3>
          </div>

          {data.monitors.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-slate-500">
              No public services have been published yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200/60">
              {data.monitors.map((m) => (
                <div key={m.id} className="px-5 py-4">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{m.name}</span>
                      <StatusPill status={m.lastStatus} isPaused={m.isPaused} compact />
                    </div>
                    <div className="flex items-center gap-3 font-mono text-xs tabular-nums text-slate-600">
                      <span>{m.lastLatencyMs !== null ? `${m.lastLatencyMs}ms` : '—'}</span>
                      <span className="font-semibold text-slate-900">
                        {m.uptimePercentage.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                  <UptimeStrip checks={m.recentChecks} slots={30} heightClass="h-6" />
                </div>
              ))}
            </div>
          )}
        </GlassPanel>

        {/* Recent Incidents */}
        <GlassPanel className="mt-6 p-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Recent Incidents
          </h3>
          {data.incidents.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">No recent incidents reported.</p>
          ) : (
            <div className="mt-3 divide-y divide-slate-200/60">
              {data.incidents.map((inc) => (
                <div key={inc.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      {inc.monitorName || 'Endpoint'} —{' '}
                      <span className={inc.resolvedAt ? 'text-emerald-700' : 'text-rose-600'}>
                        {inc.resolvedAt ? 'Resolved' : 'Investigating'}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {new Date(inc.startedAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-600">{inc.cause}</p>
                </div>
              ))}
            </div>
          )}
        </GlassPanel>
      </div>
    </div>
  );
}
