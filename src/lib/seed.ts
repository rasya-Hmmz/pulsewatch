import crypto from 'node:crypto';
import { getDb } from './db';
import { hashPassword } from './auth';

export const DEMO_EMAIL = 'demo@pulsewatch.dev';
export const DEMO_PASSWORD = 'demo1234';
export const DEMO_NAME = 'PulseWatch Demo';
export const DEMO_SLUG = 'demo';

interface SeedMonitorSpec {
  name: string;
  url: string;
  baseLatency: number;
  isPaused: boolean;
  isPublic: boolean;
  mode: 'healthy' | 'resolved-incident' | 'down-showcase';
  sslDays: number;
  sslIssuer: string;
}

const DEMO_MONITORS: SeedMonitorSpec[] = [
  {
    name: 'GitHub Web',
    url: 'https://github.com',
    baseLatency: 112,
    isPaused: false,
    isPublic: true,
    mode: 'healthy',
    sslDays: 78,
    sslIssuer: 'Sectigo Limited',
  },
  {
    name: 'Cloudflare Edge',
    url: 'https://cloudflare.com',
    baseLatency: 64,
    isPaused: false,
    isPublic: true,
    mode: 'healthy',
    sslDays: 54,
    sslIssuer: 'Google Trust Services',
  },
  {
    name: 'Vercel Platform',
    url: 'https://vercel.com',
    baseLatency: 96,
    isPaused: false,
    isPublic: true,
    mode: 'resolved-incident',
    sslDays: 11,
    sslIssuer: "Let's Encrypt",
  },
  {
    name: 'Example Core API',
    url: 'https://example.com',
    baseLatency: 148,
    isPaused: false,
    isPublic: true,
    mode: 'healthy',
    sslDays: 120,
    sslIssuer: 'DigiCert Inc',
  },
  {
    name: 'Payments Webhook (Showcase)',
    url: 'https://payments.example.com/health',
    baseLatency: 420,
    isPaused: true,
    isPublic: true,
    mode: 'down-showcase',
    sslDays: 42,
    sslIssuer: "Let's Encrypt",
  },
];

function seedDemoMonitorsForUser(userId: string): number {
  const db = getDb();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const insertMonitor = db.prepare(`
    INSERT INTO monitors (
      id, user_id, name, url, expected_status, interval_seconds, timeout_ms, degraded_ms,
      is_paused, is_public, last_status, last_latency_ms, last_checked_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertCheck = db.prepare(`
    INSERT INTO check_results (id, monitor_id, status, status_code, latency_ms, error_message, checked_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertIncident = db.prepare(`
    INSERT INTO incidents (id, monitor_id, started_at, resolved_at, cause, duration_seconds)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    for (const spec of DEMO_MONITORS) {
      const monitorId = crypto.randomUUID();
      const totalChecks = 30;
      let lastStatus: 'UP' | 'DEGRADED' | 'DOWN' = 'UP';
      let lastLatency = spec.baseLatency;
      let lastCheckedAt = nowIso;

      insertMonitor.run(
        monitorId,
        userId,
        spec.name,
        spec.url,
        200,
        60,
        10000,
        1500,
        spec.isPaused ? 1 : 0,
        spec.isPublic ? 1 : 0,
        'PENDING',
        null,
        null,
        nowIso,
        nowIso
      );

      for (let i = totalChecks - 1; i >= 0; i -= 1) {
        const checkedAt = new Date(nowMs - i * 3 * 60 * 1000).toISOString();
        const jitter = ((i * 37) % 35) - 12;
        let latency = Math.max(28, spec.baseLatency + jitter);
        let status: 'UP' | 'DEGRADED' | 'DOWN' = 'UP';
        let statusCode: number | null = 200;
        let errorMessage: string | null = null;

        if (spec.mode === 'resolved-incident') {
          if (i === 18 || i === 17) {
            status = 'DOWN';
            statusCode = 503;
            latency = 890;
            errorMessage = 'HTTP 503 Service Unavailable';
          } else if (i === 16) {
            status = 'DEGRADED';
            statusCode = 200;
            latency = 1680;
          }
        } else if (spec.mode === 'down-showcase') {
          if (i <= 3) {
            status = 'DOWN';
            statusCode = 502;
            latency = 10000;
            errorMessage = 'HTTP 502 Bad Gateway (paused showcase)';
          } else if (i === 4) {
            status = 'DEGRADED';
            statusCode = 200;
            latency = 1740;
          }
        } else if (i === 11 && spec.baseLatency > 120) {
          status = 'DEGRADED';
          statusCode = 200;
          latency = 1620;
        }

        insertCheck.run(
          crypto.randomUUID(),
          monitorId,
          status,
          statusCode,
          latency,
          errorMessage,
          checkedAt
        );

        if (i === 0) {
          lastStatus = status;
          lastLatency = latency;
          lastCheckedAt = checkedAt;
        }
      }

      const sslExpiresAt = new Date(nowMs + spec.sslDays * 24 * 60 * 60 * 1000).toISOString();
      db.prepare(
        `UPDATE monitors
         SET last_status = ?, last_latency_ms = ?, last_checked_at = ?,
             ssl_expires_at = ?, ssl_days_remaining = ?, ssl_issuer = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        lastStatus,
        lastLatency,
        lastCheckedAt,
        sslExpiresAt,
        spec.sslDays,
        spec.sslIssuer,
        nowIso,
        monitorId
      );

      if (spec.mode === 'resolved-incident') {
        const startedAt = new Date(nowMs - 18 * 3 * 60 * 1000).toISOString();
        const resolvedAt = new Date(nowMs - 16 * 3 * 60 * 1000).toISOString();
        insertIncident.run(
          crypto.randomUUID(),
          monitorId,
          startedAt,
          resolvedAt,
          'HTTP 503 Service Unavailable',
          360
        );
      } else if (spec.mode === 'down-showcase') {
        const startedAt = new Date(nowMs - 3 * 3 * 60 * 1000).toISOString();
        insertIncident.run(
          crypto.randomUUID(),
          monitorId,
          startedAt,
          null,
          'HTTP 502 Bad Gateway (paused showcase)',
          null
        );
      }
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return DEMO_MONITORS.length;
}

export function ensureSeeded(): void {
  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(DEMO_EMAIL) as { id: string } | undefined;

  if (existing) return;

  const userId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  db.prepare(
    'INSERT INTO users (id, email, password_hash, name, status_slug, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(userId, DEMO_EMAIL, hashPassword(DEMO_PASSWORD), DEMO_NAME, DEMO_SLUG, nowIso);

  seedDemoMonitorsForUser(userId);
}

export function resetDemoWorkspace(): { monitorCount: number } {
  ensureSeeded();
  const db = getDb();
  const demoUser = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(DEMO_EMAIL) as { id: string };

  db.prepare('DELETE FROM monitors WHERE user_id = ?').run(demoUser.id);
  const monitorCount = seedDemoMonitorsForUser(demoUser.id);
  return { monitorCount };
}
