import crypto from 'node:crypto';
import { getDb } from './db';
import { resolveAndValidateMonitorUrl, validateMonitorUrl } from './ssrf';
import { checkSslCertificate, type SslInfo } from './ssl';
import { sendWebhookAlert } from './alerts';
import type { CheckResult } from './types';

const MAX_CHECKS_PER_MONITOR = 500;
const MAX_REDIRECTS = 3;

interface MonitorRow {
  id: string;
  user_id: string;
  name: string;
  url: string;
  expected_status: number;
  interval_seconds: number;
  timeout_ms: number;
  degraded_ms: number;
  is_paused: number;
  last_checked_at: string | null;
}

export interface RunCheckOptions {
  fetchImpl?: typeof fetch;
  sslChecker?: (url: string) => Promise<SslInfo | null>;
  alertFetchImpl?: typeof fetch;
}

async function safeFetchWithRedirects(
  initialUrl: string,
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<Response> {
  let currentUrl = initialUrl;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    for (let hops = 0; hops <= MAX_REDIRECTS; hops += 1) {
      const check =
        fetchImpl === fetch
          ? await resolveAndValidateMonitorUrl(currentUrl)
          : validateMonitorUrl(currentUrl);
      if (!check.ok) {
        throw new Error(check.error);
      }

      const response = await fetchImpl(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'PulseWatch-Monitor/1.0',
          Accept: '*/*',
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location || hops === MAX_REDIRECTS) {
          return response;
        }
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }

      return response;
    }

    throw new Error('Too many redirects');
  } finally {
    clearTimeout(timer);
  }
}

export async function runMonitorCheck(
  monitorId: string,
  fetchOrOptions: typeof fetch | RunCheckOptions = fetch
): Promise<CheckResult> {
  const options: RunCheckOptions =
    typeof fetchOrOptions === 'function' ? { fetchImpl: fetchOrOptions } : fetchOrOptions;
  const fetchImpl = options.fetchImpl ?? fetch;
  const isCustomFetch = fetchImpl !== fetch;
  const sslChecker =
    options.sslChecker ?? (isCustomFetch ? async () => null : (u) => checkSslCertificate(u));

  const db = getDb();
  const monitor = db
    .prepare(
      `SELECT id, user_id, name, url, expected_status, interval_seconds, timeout_ms, degraded_ms,
              is_paused, last_checked_at
       FROM monitors WHERE id = ?`
    )
    .get(monitorId) as MonitorRow | undefined;

  if (!monitor) {
    throw new Error('Monitor not found');
  }

  const started = performance.now();
  let status: 'UP' | 'DEGRADED' | 'DOWN' = 'DOWN';
  let statusCode: number | null = null;
  let errorMessage: string | null = null;
  let latencyMs = 1;

  try {
    const response = await safeFetchWithRedirects(monitor.url, monitor.timeout_ms, fetchImpl);
    statusCode = response.status;
    latencyMs = Math.max(1, Math.round(performance.now() - started));

    const statusMatches =
      monitor.expected_status === 200
        ? response.status >= 200 && response.status < 300
        : response.status === monitor.expected_status;

    if (statusMatches) {
      status = latencyMs > monitor.degraded_ms ? 'DEGRADED' : 'UP';
    } else {
      status = 'DOWN';
      errorMessage = `HTTP ${response.status} (expected ${monitor.expected_status})`;
    }
  } catch (err) {
    latencyMs = Math.max(1, Math.round(performance.now() - started));
    const message =
      err instanceof Error
        ? err.name === 'AbortError'
          ? `Request timed out after ${monitor.timeout_ms}ms`
          : err.message
        : 'Network request failed';
    status = 'DOWN';
    statusCode = null;
    errorMessage = message.slice(0, 240);
  }

  let sslInfo: SslInfo | null = null;
  if (monitor.url.startsWith('https://')) {
    try {
      sslInfo = await sslChecker(monitor.url);
    } catch {
      sslInfo = null;
    }
  }

  const { checkResult, incidentTransition } = recordCheckAndUpdateIncidents(
    monitorId,
    { status, statusCode, latencyMs, errorMessage },
    sslInfo
  );

  // Dispatch webhook alert on incident open/resolve if workspace enabled webhooks
  if (incidentTransition) {
    const owner = db
      .prepare('SELECT webhook_url, webhook_enabled FROM users WHERE id = ?')
      .get(monitor.user_id) as
      | { webhook_url: string | null; webhook_enabled: number }
      | undefined;

    if (owner && owner.webhook_enabled === 1 && owner.webhook_url) {
      try {
        await sendWebhookAlert(
          owner.webhook_url,
          {
            event: incidentTransition.type === 'opened' ? 'monitor.down' : 'monitor.recovered',
            monitorName: monitor.name,
            monitorUrl: monitor.url,
            status: incidentTransition.type === 'opened' ? 'DOWN' : 'UP',
            reason: incidentTransition.reason,
            latencyMs: checkResult.latencyMs,
            durationSeconds: incidentTransition.durationSeconds ?? null,
            timestamp: checkResult.checkedAt,
          },
          options.alertFetchImpl ?? fetch
        );
      } catch {
        // Alert delivery failures must never break check recording
      }
    }
  }

  return checkResult;
}

function recordCheckAndUpdateIncidents(
  monitorId: string,
  outcome: {
    status: 'UP' | 'DEGRADED' | 'DOWN';
    statusCode: number | null;
    latencyMs: number;
    errorMessage: string | null;
  },
  sslInfo: SslInfo | null
): {
  checkResult: CheckResult;
  incidentTransition: {
    type: 'opened' | 'resolved';
    reason: string;
    durationSeconds?: number;
  } | null;
} {
  const db = getDb();
  const id = crypto.randomUUID();
  const checkedAt = new Date().toISOString();
  let incidentTransition: {
    type: 'opened' | 'resolved';
    reason: string;
    durationSeconds?: number;
  } | null = null;

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO check_results (id, monitor_id, status, status_code, latency_ms, error_message, checked_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      monitorId,
      outcome.status,
      outcome.statusCode,
      outcome.latencyMs,
      outcome.errorMessage,
      checkedAt
    );

    if (sslInfo) {
      db.prepare(
        `UPDATE monitors
         SET last_status = ?, last_latency_ms = ?, last_checked_at = ?,
             ssl_expires_at = ?, ssl_days_remaining = ?, ssl_issuer = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        outcome.status,
        outcome.latencyMs,
        checkedAt,
        sslInfo.expiresAt,
        sslInfo.daysRemaining,
        sslInfo.issuer,
        checkedAt,
        monitorId
      );
    } else {
      db.prepare(
        `UPDATE monitors
         SET last_status = ?, last_latency_ms = ?, last_checked_at = ?, updated_at = ?
         WHERE id = ?`
      ).run(outcome.status, outcome.latencyMs, checkedAt, checkedAt, monitorId);
    }

    const openIncident = db
      .prepare('SELECT id, started_at FROM incidents WHERE monitor_id = ? AND resolved_at IS NULL')
      .get(monitorId) as { id: string; started_at: string } | undefined;

    if (outcome.status === 'DOWN') {
      if (!openIncident) {
        const cause = outcome.errorMessage || 'Endpoint unreachable';
        db.prepare(
          'INSERT INTO incidents (id, monitor_id, started_at, resolved_at, cause, duration_seconds) VALUES (?, ?, ?, NULL, ?, NULL)'
        ).run(crypto.randomUUID(), monitorId, checkedAt, cause);
        incidentTransition = { type: 'opened', reason: cause };
      }
    } else if (outcome.status === 'UP' && openIncident) {
      const durationSeconds = Math.max(
        0,
        Math.round(
          (new Date(checkedAt).getTime() - new Date(openIncident.started_at).getTime()) / 1000
        )
      );
      db.prepare('UPDATE incidents SET resolved_at = ?, duration_seconds = ? WHERE id = ?').run(
        checkedAt,
        durationSeconds,
        openIncident.id
      );
      incidentTransition = {
        type: 'resolved',
        reason: `Recovered with HTTP ${outcome.statusCode ?? 200} (${outcome.latencyMs}ms)`,
        durationSeconds,
      };
    }

    db.prepare(
      `DELETE FROM check_results
       WHERE monitor_id = ?
         AND id NOT IN (
           SELECT id FROM check_results
           WHERE monitor_id = ?
           ORDER BY checked_at DESC
           LIMIT ?
         )`
    ).run(monitorId, monitorId, MAX_CHECKS_PER_MONITOR);

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return {
    checkResult: {
      id,
      monitorId,
      status: outcome.status,
      statusCode: outcome.statusCode,
      latencyMs: outcome.latencyMs,
      errorMessage: outcome.errorMessage,
      checkedAt,
    },
    incidentTransition,
  };
}

export async function runDueChecks(
  fetchImpl: typeof fetch = fetch
): Promise<{ checked: number }> {
  const db = getDb();
  const activeMonitors = db
    .prepare('SELECT id, interval_seconds, last_checked_at FROM monitors WHERE is_paused = 0')
    .all() as Array<{ id: string; interval_seconds: number; last_checked_at: string | null }>;

  const nowMs = Date.now();
  const due = activeMonitors.filter((m) => {
    if (!m.last_checked_at) return true;
    const elapsedMs = nowMs - new Date(m.last_checked_at).getTime();
    return elapsedMs >= m.interval_seconds * 1000;
  });

  await Promise.allSettled(due.map((m) => runMonitorCheck(m.id, fetchImpl)));
  return { checked: due.length };
}
