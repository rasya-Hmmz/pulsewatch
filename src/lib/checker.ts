import crypto from 'node:crypto';
import { getDb } from './db';
import { validateMonitorUrl } from './ssrf';
import type { CheckResult } from './types';

const MAX_CHECKS_PER_MONITOR = 500;
const MAX_REDIRECTS = 3;

interface MonitorRow {
  id: string;
  url: string;
  expected_status: number;
  interval_seconds: number;
  timeout_ms: number;
  degraded_ms: number;
  is_paused: number;
  last_checked_at: string | null;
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
      const check = validateMonitorUrl(currentUrl);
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
  fetchImpl: typeof fetch = fetch
): Promise<CheckResult> {
  const db = getDb();
  const monitor = db
    .prepare(
      'SELECT id, url, expected_status, interval_seconds, timeout_ms, degraded_ms, is_paused, last_checked_at FROM monitors WHERE id = ?'
    )
    .get(monitorId) as MonitorRow | undefined;

  if (!monitor) {
    throw new Error('Monitor not found');
  }

  const started = performance.now();
  let status: 'UP' | 'DEGRADED' | 'DOWN' = 'DOWN';
  let statusCode: number | null = null;
  let errorMessage: string | null = null;

  try {
    const response = await safeFetchWithRedirects(monitor.url, monitor.timeout_ms, fetchImpl);
    statusCode = response.status;
    const latencyMs = Math.max(1, Math.round(performance.now() - started));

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

    return recordCheckAndUpdateIncidents(monitorId, {
      status,
      statusCode,
      latencyMs,
      errorMessage,
    });
  } catch (err) {
    const latencyMs = Math.max(1, Math.round(performance.now() - started));
    const message =
      err instanceof Error
        ? err.name === 'AbortError'
          ? `Request timed out after ${monitor.timeout_ms}ms`
          : err.message
        : 'Network request failed';

    return recordCheckAndUpdateIncidents(monitorId, {
      status: 'DOWN',
      statusCode: null,
      latencyMs,
      errorMessage: message.slice(0, 240),
    });
  }
}

function recordCheckAndUpdateIncidents(
  monitorId: string,
  outcome: {
    status: 'UP' | 'DEGRADED' | 'DOWN';
    statusCode: number | null;
    latencyMs: number;
    errorMessage: string | null;
  }
): CheckResult {
  const db = getDb();
  const id = crypto.randomUUID();
  const checkedAt = new Date().toISOString();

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

    db.prepare(
      `UPDATE monitors
       SET last_status = ?, last_latency_ms = ?, last_checked_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(outcome.status, outcome.latencyMs, checkedAt, checkedAt, monitorId);

    const openIncident = db
      .prepare('SELECT id, started_at FROM incidents WHERE monitor_id = ? AND resolved_at IS NULL')
      .get(monitorId) as { id: string; started_at: string } | undefined;

    if (outcome.status === 'DOWN') {
      if (!openIncident) {
        db.prepare(
          'INSERT INTO incidents (id, monitor_id, started_at, resolved_at, cause, duration_seconds) VALUES (?, ?, ?, NULL, ?, NULL)'
        ).run(
          crypto.randomUUID(),
          monitorId,
          checkedAt,
          outcome.errorMessage || 'Endpoint unreachable'
        );
      }
    } else if (outcome.status === 'UP' && openIncident) {
      const durationSeconds = Math.max(
        0,
        Math.round((new Date(checkedAt).getTime() - new Date(openIncident.started_at).getTime()) / 1000)
      );
      db.prepare('UPDATE incidents SET resolved_at = ?, duration_seconds = ? WHERE id = ?').run(
        checkedAt,
        durationSeconds,
        openIncident.id
      );
    }

    // Prune older check_results beyond MAX_CHECKS_PER_MONITOR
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
    id,
    monitorId,
    status: outcome.status,
    statusCode: outcome.statusCode,
    latencyMs: outcome.latencyMs,
    errorMessage: outcome.errorMessage,
    checkedAt,
  };
}

export async function runDueChecks(
  fetchImpl: typeof fetch = fetch
): Promise<{ checked: number }> {
  const db = getDb();
  const activeMonitors = db
    .prepare(
      'SELECT id, interval_seconds, last_checked_at FROM monitors WHERE is_paused = 0'
    )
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
