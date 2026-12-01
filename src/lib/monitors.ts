import crypto from 'node:crypto';
import { z } from 'zod';
import { getDb } from './db';
import { validateMonitorUrl } from './ssrf';
import type {
  CheckResult,
  DashboardSummary,
  Incident,
  Monitor,
  MonitorStatus,
  MonitorWithChecks,
} from './types';

interface RawMonitorRow {
  id: string;
  user_id: string;
  name: string;
  url: string;
  expected_status: number;
  interval_seconds: number;
  timeout_ms: number;
  degraded_ms: number;
  is_paused: number;
  is_public: number;
  last_status: string;
  last_latency_ms: number | null;
  last_checked_at: string | null;
  ssl_expires_at: string | null;
  ssl_days_remaining: number | null;
  ssl_issuer: string | null;
  created_at: string;
  updated_at: string;
}

interface RawCheckRow {
  id: string;
  monitor_id: string;
  status: string;
  status_code: number | null;
  latency_ms: number;
  error_message: string | null;
  checked_at: string;
}

interface RawIncidentRow {
  id: string;
  monitor_id: string;
  monitor_name?: string;
  started_at: string;
  resolved_at: string | null;
  cause: string;
  duration_seconds: number | null;
}

function mapMonitor(row: RawMonitorRow): Monitor {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    url: row.url,
    expectedStatus: Number(row.expected_status),
    intervalSeconds: Number(row.interval_seconds),
    timeoutMs: Number(row.timeout_ms),
    degradedMs: Number(row.degraded_ms),
    isPaused: Number(row.is_paused) === 1,
    isPublic: Number(row.is_public) === 1,
    lastStatus: row.last_status as MonitorStatus,
    lastLatencyMs: row.last_latency_ms !== null ? Number(row.last_latency_ms) : null,
    lastCheckedAt: row.last_checked_at,
    sslExpiresAt: row.ssl_expires_at ?? null,
    sslDaysRemaining:
      row.ssl_days_remaining !== null && row.ssl_days_remaining !== undefined
        ? Number(row.ssl_days_remaining)
        : null,
    sslIssuer: row.ssl_issuer ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCheck(row: RawCheckRow): CheckResult {
  return {
    id: row.id,
    monitorId: row.monitor_id,
    status: row.status as CheckResult['status'],
    statusCode: row.status_code !== null ? Number(row.status_code) : null,
    latencyMs: Number(row.latency_ms),
    errorMessage: row.error_message,
    checkedAt: row.checked_at,
  };
}

function mapIncident(row: RawIncidentRow): Incident {
  return {
    id: row.id,
    monitorId: row.monitor_id,
    monitorName: row.monitor_name,
    startedAt: row.started_at,
    resolvedAt: row.resolved_at,
    cause: row.cause,
    durationSeconds: row.duration_seconds !== null ? Number(row.duration_seconds) : null,
  };
}

export const createMonitorSchema = z.object({
  name: z.string().trim().min(1, 'Monitor name is required').max(80),
  url: z.string().trim().min(1, 'URL is required').max(500),
  expectedStatus: z.number().int().min(100).max(599).optional().default(200),
  intervalSeconds: z.number().int().min(30).max(3600).optional().default(60),
  timeoutMs: z.number().int().min(1000).max(30000).optional().default(10000),
  degradedMs: z.number().int().min(100).max(15000).optional().default(1500),
  isPublic: z.boolean().optional().default(true),
});

export const updateMonitorSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  url: z.string().trim().min(1).max(500).optional(),
  expectedStatus: z.number().int().min(100).max(599).optional(),
  intervalSeconds: z.number().int().min(30).max(3600).optional(),
  timeoutMs: z.number().int().min(1000).max(30000).optional(),
  degradedMs: z.number().int().min(100).max(15000).optional(),
  isPaused: z.boolean().optional(),
  isPublic: z.boolean().optional(),
});

export type CreateMonitorInput = z.input<typeof createMonitorSchema>;
export type UpdateMonitorInput = z.input<typeof updateMonitorSchema>;

async function enrichMonitors(rows: RawMonitorRow[]): Promise<MonitorWithChecks[]> {
  const db = await getDb();

  return Promise.all(
    rows.map(async (row) => {
      const monitor = mapMonitor(row);
      const [recentDescRaw, openIncRow] = await Promise.all([
        db.all<RawCheckRow>(
          'SELECT * FROM check_results WHERE monitor_id = ? ORDER BY checked_at DESC LIMIT 30',
          [monitor.id]
        ),
        db.get<RawIncidentRow>(
          'SELECT * FROM incidents WHERE monitor_id = ? AND resolved_at IS NULL ORDER BY started_at DESC LIMIT 1',
          [monitor.id]
        ),
      ]);

      const recentChecks = recentDescRaw.map(mapCheck).reverse();
      const healthyCount = recentChecks.filter((c) => c.status !== 'DOWN').length;
      const uptimePercentage =
        recentChecks.length === 0
          ? 100
          : Number(((healthyCount / recentChecks.length) * 100).toFixed(2));

      return {
        ...monitor,
        recentChecks,
        uptimePercentage,
        openIncident: openIncRow ? mapIncident(openIncRow) : null,
      };
    })
  );
}

function buildSummary(monitors: MonitorWithChecks[]): DashboardSummary {
  const total = monitors.length;
  const paused = monitors.filter((m) => m.isPaused).length;
  const up = monitors.filter((m) => m.lastStatus === 'UP').length;
  const degraded = monitors.filter((m) => m.lastStatus === 'DEGRADED').length;
  const down = monitors.filter((m) => m.lastStatus === 'DOWN').length;

  const latencies = monitors
    .map((m) => m.lastLatencyMs)
    .filter((v): v is number => typeof v === 'number' && v > 0);
  const avgLatencyMs =
    latencies.length > 0
      ? Math.round(latencies.reduce((acc, v) => acc + v, 0) / latencies.length)
      : null;

  const overallUptime =
    total === 0
      ? 100
      : Number((monitors.reduce((acc, m) => acc + m.uptimePercentage, 0) / total).toFixed(2));

  return { total, up, degraded, down, paused, avgLatencyMs, overallUptime };
}

export async function listMonitorsWithHistory(userId: string): Promise<{
  monitors: MonitorWithChecks[];
  summary: DashboardSummary;
}> {
  const db = await getDb();
  const rows = await db.all<RawMonitorRow>(
    'SELECT * FROM monitors WHERE user_id = ? ORDER BY created_at ASC',
    [userId]
  );
  const monitors = await enrichMonitors(rows);
  return { monitors, summary: buildSummary(monitors) };
}

export async function getMonitorDetail(
  userId: string,
  monitorId: string
): Promise<{
  monitor: MonitorWithChecks;
  checks: CheckResult[];
  incidents: Incident[];
  stats: {
    avgLatencyMs: number | null;
    minLatencyMs: number | null;
    maxLatencyMs: number | null;
    totalChecks: number;
  };
} | null> {
  const db = await getDb();
  const row = await db.get<RawMonitorRow>(
    'SELECT * FROM monitors WHERE id = ? AND user_id = ?',
    [monitorId, userId]
  );
  if (!row) return null;

  const [[enriched], checksDescRaw, incidentsRaw] = await Promise.all([
    enrichMonitors([row]),
    db.all<RawCheckRow>(
      'SELECT * FROM check_results WHERE monitor_id = ? ORDER BY checked_at DESC LIMIT 100',
      [monitorId]
    ),
    db.all<RawIncidentRow>(
      'SELECT * FROM incidents WHERE monitor_id = ? ORDER BY started_at DESC LIMIT 30',
      [monitorId]
    ),
  ]);

  const checksDesc = checksDescRaw.map(mapCheck);
  const incidents = incidentsRaw.map(mapIncident);

  const latencies = checksDesc.map((c) => c.latencyMs);
  const avgLatencyMs =
    latencies.length > 0
      ? Math.round(latencies.reduce((sum, v) => sum + v, 0) / latencies.length)
      : null;
  const minLatencyMs = latencies.length > 0 ? Math.min(...latencies) : null;
  const maxLatencyMs = latencies.length > 0 ? Math.max(...latencies) : null;

  return {
    monitor: enriched,
    checks: checksDesc,
    incidents,
    stats: {
      avgLatencyMs,
      minLatencyMs,
      maxLatencyMs,
      totalChecks: checksDesc.length,
    },
  };
}

export async function createMonitor(
  userId: string,
  input: CreateMonitorInput
): Promise<{ ok: true; monitor: Monitor } | { ok: false; error: string }> {
  const parsed = createMonitorSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid monitor input' };
  }

  const urlCheck = validateMonitorUrl(parsed.data.url);
  if (!urlCheck.ok) {
    return { ok: false, error: urlCheck.error };
  }

  const db = await getDb();
  const countRow = await db.get<{ c: number }>(
    'SELECT COUNT(*) as c FROM monitors WHERE user_id = ?',
    [userId]
  );
  if (Number(countRow?.c ?? 0) >= 50) {
    return { ok: false, error: 'Maximum limit of 50 monitors per workspace reached' };
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO monitors (
      id, user_id, name, url, expected_status, interval_seconds, timeout_ms, degraded_ms,
      is_paused, is_public, last_status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'PENDING', ?, ?)`,
    [
      id,
      userId,
      parsed.data.name,
      urlCheck.url.toString(),
      parsed.data.expectedStatus,
      parsed.data.intervalSeconds,
      parsed.data.timeoutMs,
      parsed.data.degradedMs,
      parsed.data.isPublic ? 1 : 0,
      now,
      now,
    ]
  );

  const row = await db.get<RawMonitorRow>('SELECT * FROM monitors WHERE id = ?', [id]);
  return { ok: true, monitor: mapMonitor(row!) };
}

export async function updateMonitor(
  userId: string,
  monitorId: string,
  input: UpdateMonitorInput
): Promise<{ ok: true; monitor: Monitor } | { ok: false; error: string; notFound?: boolean }> {
  const db = await getDb();
  const existing = await db.get<RawMonitorRow>(
    'SELECT * FROM monitors WHERE id = ? AND user_id = ?',
    [monitorId, userId]
  );

  if (!existing) {
    return { ok: false, error: 'Monitor not found', notFound: true };
  }

  const parsed = updateMonitorSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid monitor update' };
  }

  let nextUrl = existing.url;
  if (parsed.data.url !== undefined) {
    const urlCheck = validateMonitorUrl(parsed.data.url);
    if (!urlCheck.ok) {
      return { ok: false, error: urlCheck.error };
    }
    nextUrl = urlCheck.url.toString();
  }

  const now = new Date().toISOString();
  await db.run(
    `UPDATE monitors
     SET name = ?, url = ?, expected_status = ?, interval_seconds = ?, timeout_ms = ?,
         degraded_ms = ?, is_paused = ?, is_public = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`,
    [
      parsed.data.name ?? existing.name,
      nextUrl,
      parsed.data.expectedStatus ?? Number(existing.expected_status),
      parsed.data.intervalSeconds ?? Number(existing.interval_seconds),
      parsed.data.timeoutMs ?? Number(existing.timeout_ms),
      parsed.data.degradedMs ?? Number(existing.degraded_ms),
      parsed.data.isPaused !== undefined ? (parsed.data.isPaused ? 1 : 0) : Number(existing.is_paused),
      parsed.data.isPublic !== undefined ? (parsed.data.isPublic ? 1 : 0) : Number(existing.is_public),
      now,
      monitorId,
      userId,
    ]
  );

  const updated = await db.get<RawMonitorRow>(
    'SELECT * FROM monitors WHERE id = ? AND user_id = ?',
    [monitorId, userId]
  );
  return { ok: true, monitor: mapMonitor(updated!) };
}

export async function deleteMonitor(userId: string, monitorId: string): Promise<boolean> {
  const db = await getDb();
  const result = await db.run('DELETE FROM monitors WHERE id = ? AND user_id = ?', [
    monitorId,
    userId,
  ]);
  return result.changes > 0;
}

export async function getPublicStatusBySlug(slug: string): Promise<{
  workspaceName: string;
  slug: string;
  overallState: 'OPERATIONAL' | 'DEGRADED' | 'OUTAGE';
  summary: DashboardSummary;
  monitors: MonitorWithChecks[];
  incidents: Incident[];
} | null> {
  const db = await getDb();
  const user = await db.get<{ id: string; name: string; status_slug: string }>(
    'SELECT id, name, status_slug FROM users WHERE status_slug = ?',
    [slug]
  );

  if (!user) return null;

  const [rows, incidentsRaw] = await Promise.all([
    db.all<RawMonitorRow>(
      'SELECT * FROM monitors WHERE user_id = ? AND is_public = 1 ORDER BY created_at ASC',
      [user.id]
    ),
    db.all<RawIncidentRow>(
      `SELECT i.*, m.name as monitor_name
       FROM incidents i
       JOIN monitors m ON m.id = i.monitor_id
       WHERE m.user_id = ? AND m.is_public = 1
       ORDER BY i.started_at DESC
       LIMIT 15`,
      [user.id]
    ),
  ]);

  const monitors = await enrichMonitors(rows);
  const summary = buildSummary(monitors);
  const incidents = incidentsRaw.map(mapIncident);

  const overallState: 'OPERATIONAL' | 'DEGRADED' | 'OUTAGE' =
    summary.down > 0 ? 'OUTAGE' : summary.degraded > 0 ? 'DEGRADED' : 'OPERATIONAL';

  return {
    workspaceName: user.name,
    slug: user.status_slug,
    overallState,
    summary,
    monitors,
    incidents,
  };
}
