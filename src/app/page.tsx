import Link from 'next/link';
import { Activity, Clock, Globe, ShieldCheck } from 'lucide-react';
import { ensureSeeded } from '@/lib/seed';
import { getCurrentUser } from '@/lib/auth';
import { getPublicStatusBySlug } from '@/lib/monitors';
import { Navbar } from '@/components/glass/Navbar';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { StatusPill } from '@/components/glass/StatusPill';
import { UptimeStrip } from '@/components/glass/UptimeStrip';
import { DemoLoginButton } from '@/components/glass/DemoLoginButton';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  ensureSeeded();
  const [user, demoStatus] = await Promise.all([
    getCurrentUser(),
    Promise.resolve(getPublicStatusBySlug('demo')),
  ]);

  const previewMonitors = demoStatus?.monitors.slice(0, 4) ?? [];

  return (
    <div className="min-h-screen">
      <Navbar user={user} />

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-12 sm:px-6 sm:pt-16">
        {/* Hero */}
        <section className="mx-auto max-w-3xl text-center">
          <div className="glass-pill mb-6 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-slate-600">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>Automated HTTP Monitoring &amp; Public Status Pages</span>
          </div>

          <h1 className="text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
            Know the moment your
            <br />
            endpoints slow down or go dark.
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-[15px] leading-relaxed text-slate-600 sm:text-base">
            PulseWatch checks your websites and APIs on schedule, tracks response latency,
            logs incidents automatically, and publishes a clean status page for your users.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {user ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-slate-800"
              >
                Open Dashboard
              </Link>
            ) : (
              <DemoLoginButton label="Try Instant Demo" />
            )}
            <Link
              href="/status/demo"
              className="glass-pill inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-white/95 hover:text-slate-900"
            >
              View Public Status Page
            </Link>
          </div>
        </section>

        {/* Live Frosted Preview Card */}
        <section className="mx-auto mt-12 max-w-4xl">
          <GlassPanel strong className="overflow-hidden p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Live Workspace Preview
                </p>
                <h2 className="mt-0.5 text-base font-semibold text-slate-900">
                  PulseWatch Demo · {demoStatus?.summary.total ?? 0} Endpoints
                </h2>
              </div>
              <div className="flex items-center gap-4 font-mono text-xs tabular-nums text-slate-600">
                <span>
                  Uptime{' '}
                  <strong className="font-semibold text-slate-900">
                    {demoStatus?.summary.overallUptime.toFixed(2) ?? '100.00'}%
                  </strong>
                </span>
                <span>
                  Avg{' '}
                  <strong className="font-semibold text-slate-900">
                    {demoStatus?.summary.avgLatencyMs ?? 0}ms
                  </strong>
                </span>
              </div>
            </div>

            <div className="mt-4 divide-y divide-slate-200/60">
              {previewMonitors.map((m) => (
                <div
                  key={m.id}
                  className="grid grid-cols-1 items-center gap-3 py-3.5 sm:grid-cols-[1.2fr_1.4fr_auto]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-slate-900">{m.name}</span>
                      <StatusPill status={m.lastStatus} isPaused={m.isPaused} compact />
                    </div>
                    <p className="truncate font-mono text-xs text-slate-500">{m.url}</p>
                  </div>

                  <UptimeStrip checks={m.recentChecks} slots={30} heightClass="h-6" />

                  <div className="flex items-center justify-between gap-4 font-mono text-xs tabular-nums sm:justify-end">
                    <span className="text-slate-500">
                      {m.lastLatencyMs ? `${m.lastLatencyMs}ms` : '—'}
                    </span>
                    <span className="w-16 text-right font-semibold text-slate-800">
                      {m.uptimePercentage.toFixed(1)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </GlassPanel>
        </section>

        {/* Three Focused Capabilities */}
        <section className="mx-auto mt-10 grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-3">
          <GlassPanel className="p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Clock className="h-4 w-4" />
            </div>
            <h3 className="mt-3.5 text-sm font-semibold text-slate-900">Scheduled &amp; On-Demand</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Background checks run automatically on each endpoint&apos;s interval, with instant
              one-click manual probes whenever you ship.
            </p>
          </GlassPanel>

          <GlassPanel className="p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Activity className="h-4 w-4" />
            </div>
            <h3 className="mt-3.5 text-sm font-semibold text-slate-900">Automatic Incidents</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Downtime transitions open a single incident automatically and resolve with exact
              duration once your service recovers.
            </p>
          </GlassPanel>

          <GlassPanel className="p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Globe className="h-4 w-4" />
            </div>
            <h3 className="mt-3.5 text-sm font-semibold text-slate-900">Shareable Status Page</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Toggle which monitors are public and share a clean read-only status URL with your
              users and stakeholders.
            </p>
          </GlassPanel>
        </section>

        <footer className="mx-auto mt-16 flex max-w-4xl items-center justify-between border-t border-slate-200/70 pt-6 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
            SSRF-guarded probes · Built with Next.js &amp; SQLite
          </span>
          <Link href="/status/demo" className="font-medium text-slate-700 hover:text-slate-900">
            /status/demo
          </Link>
        </footer>
      </main>
    </div>
  );
}
