import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { closeDb, getDb } from '@/lib/db';
import { DEMO_EMAIL, ensureSeeded } from '@/lib/seed';
import { computeSslDaysRemaining } from '@/lib/ssl';
import { formatWebhookBody, sendWebhookAlert } from '@/lib/alerts';
import { runMonitorCheck } from '@/lib/checker';

describe('SSL expiry calculation and webhook alerts', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pulsewatch-ssl-alerts-'));
    process.env.PULSEWATCH_DB_PATH = path.join(tmpDir, 'test.db');
    ensureSeeded();
  });

  afterEach(() => {
    closeDb();
    delete process.env.PULSEWATCH_DB_PATH;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('computes SSL days remaining accurately', () => {
    const now = Date.UTC(2026, 5, 1, 0, 0, 0);
    const inThirtyDays = new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString();
    const expiredYesterday = new Date(now - 24 * 60 * 60 * 1000).toISOString();
    expect(computeSslDaysRemaining(inThirtyDays, now)).toBe(30);
    expect(computeSslDaysRemaining(expiredYesterday, now)).toBe(-1);
  });

  it('formats Discord, Slack, and generic webhook payloads and blocks SSRF webhook URLs', async () => {
    const sample = {
      event: 'monitor.down' as const,
      monitorName: 'Payments API',
      monitorUrl: 'https://example.com',
      status: 'DOWN' as const,
      reason: 'HTTP 503',
      latencyMs: 320,
      timestamp: new Date().toISOString(),
    };

    const discord = formatWebhookBody('https://discord.com/api/webhooks/123/abc', sample);
    expect(Array.isArray(discord.embeds)).toBe(true);

    const slack = formatWebhookBody('https://hooks.slack.com/services/T0/B0/XX', sample);
    expect(typeof slack.text).toBe('string');

    const generic = formatWebhookBody('https://webhook.site/abc', sample);
    expect(generic.source).toBe('PulseWatch');
    expect(generic.event).toBe('monitor.down');

    const blocked = await sendWebhookAlert('http://127.0.0.1:9000/hook', sample);
    expect(blocked.ok).toBe(false);
  });

  it('records SSL metadata and dispatches webhook alerts on incident open and recovery', async () => {
    const db = getDb();
    const demoUser = db.prepare('SELECT id FROM users WHERE email = ?').get(DEMO_EMAIL) as {
      id: string;
    };

    db.prepare('UPDATE users SET webhook_url = ?, webhook_enabled = 1 WHERE id = ?').run(
      'https://discord.com/api/webhooks/111/test-token',
      demoUser.id
    );

    const monitorId = 'mon-alert-1';
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO monitors (id, user_id, name, url, last_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'UP', ?, ?)`
    ).run(monitorId, demoUser.id, 'Alerted API', 'https://example.com/v1', now, now);

    const delivered: Array<Record<string, unknown>> = [];
    const alertFetch: typeof fetch = async (_url, init) => {
      delivered.push(JSON.parse(String(init?.body ?? '{}')));
      return new Response(null, { status: 204 });
    };

    const fakeSsl = async () => ({
      expiresAt: '2027-01-01T00:00:00.000Z',
      daysRemaining: 45,
      issuer: "Let's Encrypt",
    });

    // Trigger DOWN -> should open incident & send 1 alert
    await runMonitorCheck(monitorId, {
      fetchImpl: async () => new Response('err', { status: 500 }),
      sslChecker: fakeSsl,
      alertFetchImpl: alertFetch,
    });
    expect(delivered).toHaveLength(1);

    const monRow = db
      .prepare('SELECT ssl_days_remaining, ssl_issuer FROM monitors WHERE id = ?')
      .get(monitorId) as { ssl_days_remaining: number; ssl_issuer: string };
    expect(monRow.ssl_days_remaining).toBe(45);
    expect(monRow.ssl_issuer).toBe("Let's Encrypt");

    // Second consecutive DOWN -> no duplicate alert
    await runMonitorCheck(monitorId, {
      fetchImpl: async () => new Response('err', { status: 500 }),
      sslChecker: fakeSsl,
      alertFetchImpl: alertFetch,
    });
    expect(delivered).toHaveLength(1);

    // Recovery UP -> should resolve incident & send recovery alert
    await runMonitorCheck(monitorId, {
      fetchImpl: async () => new Response('ok', { status: 200 }),
      sslChecker: fakeSsl,
      alertFetchImpl: alertFetch,
    });
    expect(delivered).toHaveLength(2);
  });
});
