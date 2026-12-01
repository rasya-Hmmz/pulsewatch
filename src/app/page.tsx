import Link from 'next/link';
import { Activity, Clock, Globe, ShieldCheck } from 'lucide-react';
import { ensureSeeded } from '@/lib/seed';
import { getCurrentUser } from '@/lib/auth';
import { getPublicStatusBySlug } from '@/lib/monitors';
import { Navbar } from '@/components/glass/Navbar';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { StatusPill } from '@/components/glass/StatusPill';
import { SslBadge } from '@/components/glass/SslBadge';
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
        <section className="spatial-enter mx-auto max-w-3xl text-center">
          <div className="glass-pill mb-6 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium text-ink-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>Automated HTTP &amp; SSL Monitoring · Public Status Pages</span>
          </div>

          <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-5xl sm:leading-[1.12]">
            Know the moment your
            <br className="hidden sm:inline" /> endpoints slow down or go dark.
          </h1>

          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-ink-2 sm:mt-5 sm:text-base">
            PulseWatch probes your websites and APIs on schedule, inspects HTTPS certificates,
            logs incidents automatically, and publishes a live spatial status page.
          </p>

          <div className="mt-7 flex flex-col items-stretch justify-center gap-2.5 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            {user ? (
              <Link
                href="/dashboard"
                className="ios-btn-primary inline-flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-medium"
              >
                Open Dashboard
              </Link>
            ) : (
              <DemoLoginButton label="Try Instant Demo" className="w-full sm:w-auto" />
            )}
            <Link
              href="/status/demo"
              className="glass-pill inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium"
            >
              View Public Status Page
            </Link>
          </div>
        </section>

        {/* Floating VisionOS Preview Window */}
        <section className="spatial-enter stagger-2 mx-auto mt-12 max-w-4xl">
          <div className="spatial-window overflow-hidden rounded-[32px] p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-glass-div pb-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-3">
                  Live Spatial Preview
                </p>
                <h2 className="mt-0.5 text-base font-semibold text-ink">
                  PulseWatch Demo · {demoStatus?.summary.total ?? 0} Endpoints
                </h2>
              </div>
              <div className="flex items-center gap-4 font-mono text-xs tabular-nums text-ink-2">
                <span>
                  Uptime{' '}
                  <strong className="font-semibold text-ink">
                    {demoStatus?.summary.overallUptime.toFixed(2) ?? '100.00'}%
                  </strong>
                </span>
                <span>
                  Avg{' '}
                  <strong className="font-semibold text-ink">
                    {demoStatus?.summary.avgLatencyMs ?? 0}ms
                  </strong>
                </span>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {previewMonitors.map((m) => (
                <div
                  key={m.id}
                  className="glass-panel grid grid-cols-1 items-center gap-3 rounded-2xl px-4 py-3.5 sm:grid-cols-[1.25fr_1.35fr_auto]"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-ink">{m.name}</span>
                      <StatusPill status={m.lastStatus} isPaused={m.isPaused} compact />
                      <SslBadge daysRemaining={m.sslDaysRemaining} issuer={m.sslIssuer} />
                    </div>
                    <p className="mt-0.5 truncate font-mono text-xs text-ink-3">{m.url}</p>
                  </div>

                  <UptimeStrip checks={m.recentChecks} slots={30} heightClass="h-6" />

                  <div className="flex items-center justify-between gap-4 font-mono text-xs tabular-nums sm:justify-end">
                    <span className="text-ink-3">
                      {m.lastLatencyMs ? `${m.lastLatencyMs}ms` : '—'}
                    </span>
                    <span className="w-16 text-right font-semibold text-ink">
                      {m.uptimePercentage.toFixed(1)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Three Capabilities */}
        <section className="spatial-enter stagger-3 mx-auto mt-10 grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-3">
          <GlassPanel className="glass-hover-lift p-5">
            <div className="glass-pill flex h-9 w-9 items-center justify-center rounded-xl text-ink">
              <Clock className="h-4 w-4" />
            </div>
            <h3 className="mt-3.5 text-sm font-semibold text-ink">Scheduled &amp; On-Demand</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-2">
              Background checks run automatically on each endpoint&apos;s interval, with instant
              one-click manual probes whenever you deploy.
            </p>
          </GlassPanel>

          <GlassPanel className="p-5">
            <div className="glass-pill flex h-9 w-9 items-center justify-center rounded-xl text-emerald-400">
              <Activity className="h-4 w-4" />
            </div>
            <h3 className="mt-3.5 text-sm font-semibold text-ink">Incidents &amp; Webhooks</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-2">
              Downtime transitions open incidents automatically and alert your Discord or Slack
              channel with exact recovery duration.
            </p>
          </GlassPanel>

          <GlassPanel className="p-5">
            <div className="glass-pill flex h-9 w-9 items-center justify-center rounded-xl text-ink">
              <Globe className="h-4 w-4" />
            </div>
            <h3 className="mt-3.5 text-sm font-semibold text-ink">SSL &amp; Public Status</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-2">
              Track HTTPS certificate expiration days and share a clean read-only status page for
              your public services.
            </p>
          </GlassPanel>
        </section>

        <footer className="mx-auto mt-16 flex max-w-4xl flex-wrap items-center justify-between gap-3 border-t border-glass-div pt-6 text-xs text-ink-3">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>
              Crafted by <strong className="font-semibold text-ink">Rasya</strong> · SSRF-guarded
              probes
            </span>
          </span>
          <Link href="/status/demo" className="font-medium text-ink-2 hover:text-ink">
            /status/demo
          </Link>
        </footer>
      </main>
    </div>
  );
}
