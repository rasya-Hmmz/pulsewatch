import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { closeDb, getDb } from '@/lib/db';
import { ensureSeeded, DEMO_EMAIL } from '@/lib/seed';
import { validateMonitorUrl } from '@/lib/ssrf';
import { runMonitorCheck } from '@/lib/checker';

describe('SSRF guard and health check runner', () => {
  let tmpDir: string;
  let monitorId: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pulsewatch-checker-'));
    process.env.PULSEWATCH_DB_PATH = path.join(tmpDir, 'test.db');
    ensureSeeded();
    const db = getDb();
    const demoUser = db.prepare('SELECT id FROM users WHERE email = ?').get(DEMO_EMAIL) as {
      id: string;
    };
    monitorId = 'mon-test-1';
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO monitors (
        id, user_id, name, url, expected_status, interval_seconds, timeout_ms, degraded_ms,
        is_paused, is_public, last_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      monitorId,
      demoUser.id,
      'Test API',
      'https://example.com/health',
      200,
      60,
      5000,
      50,
      0,
      1,
      'PENDING',
      now,
      now
    );
  });

  afterEach(() => {
    closeDb();
    delete process.env.PULSEWATCH_DB_PATH;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('allows public http/https URLs and blocks loopback, private, link-local, IPv6-mapped, and non-http schemes', () => {
    expect(validateMonitorUrl('https://example.com/health').ok).toBe(true);
    expect(validateMonitorUrl('http://status.github.com').ok).toBe(true);

    const blocked = [
      'http://localhost:3000',
      'http://localhost./api',
      'http://127.0.0.1:8080',
      'http://127.4.5.6/',
      'http://0.0.0.0/',
      'http://10.0.0.1/admin',
      'http://172.16.0.1/',
      'http://192.168.1.1/',
      'http://169.254.169.254/latest/meta-data',
      'http://[::1]/',
      'http://[::ffff:127.0.0.1]/',
      'file:///etc/passwd',
      'ftp://example.com',
      'not-a-url',
    ];

    for (const url of blocked) {
      const res = validateMonitorUrl(url);
      expect(res.ok, `Expected ${url} to be blocked`).toBe(false);
    }
  });

  it('classifies fast 200 as UP, slow 200 as DEGRADED, and 500/error as DOWN', async () => {
    const fastOk: typeof fetch = async () => new Response('ok', { status: 200 });
    const upRes = await runMonitorCheck(monitorId, fastOk);
    expect(upRes.status).toBe('UP');
    expect(upRes.statusCode).toBe(200);

    const slowOk: typeof fetch = async () => {
      await new Promise((r) => setTimeout(r, 80));
      return new Response('slow', { status: 200 });
    };
    const degradedRes = await runMonitorCheck(monitorId, slowOk);
    expect(degradedRes.status).toBe('DEGRADED');
    expect(degradedRes.latencyMs).toBeGreaterThanOrEqual(50);

    const failing: typeof fetch = async () => new Response('err', { status: 503 });
    const downRes = await runMonitorCheck(monitorId, failing);
    expect(downRes.status).toBe('DOWN');
    expect(downRes.statusCode).toBe(503);
  });

  it('opens one incident on UP->DOWN, avoids duplicates on consecutive DOWN, and resolves on recovery', async () => {
    const db = getDb();
    const okFetch: typeof fetch = async () => new Response('ok', { status: 200 });
    const failFetch: typeof fetch = async () => new Response('fail', { status: 500 });

    await runMonitorCheck(monitorId, okFetch);
    await runMonitorCheck(monitorId, failFetch);
    await runMonitorCheck(monitorId, failFetch);

    const openIncidents = db
      .prepare('SELECT * FROM incidents WHERE monitor_id = ? AND resolved_at IS NULL')
      .all(monitorId);
    expect(openIncidents).toHaveLength(1);

    await runMonitorCheck(monitorId, okFetch);

    const remainingOpen = db
      .prepare('SELECT * FROM incidents WHERE monitor_id = ? AND resolved_at IS NULL')
      .all(monitorId);
    expect(remainingOpen).toHaveLength(0);

    const resolved = db
      .prepare('SELECT resolved_at, duration_seconds FROM incidents WHERE monitor_id = ?')
      .get(monitorId) as { resolved_at: string | null; duration_seconds: number | null };
    expect(resolved.resolved_at).not.toBeNull();
    expect(resolved.duration_seconds).toBeGreaterThanOrEqual(0);
  });

  it('prunes check_results to at most 500 entries per monitor', async () => {
    const db = getDb();
    const insert = db.prepare(
      'INSERT INTO check_results (id, monitor_id, status, status_code, latency_ms, error_message, checked_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    const baseMs = Date.now() - 600_000;
    db.exec('BEGIN');
    for (let i = 0; i < 505; i += 1) {
      insert.run(
        `chk-${i}`,
        monitorId,
        'UP',
        200,
        40,
        null,
        new Date(baseMs + i * 1000).toISOString()
      );
    }
    db.exec('COMMIT');

    const okFetch: typeof fetch = async () => new Response('ok', { status: 200 });
    await runMonitorCheck(monitorId, okFetch);

    const count = db
      .prepare('SELECT COUNT(*) as c FROM check_results WHERE monitor_id = ?')
      .get(monitorId) as { c: number };
    expect(count.c).toBeLessThanOrEqual(500);
  });
});
