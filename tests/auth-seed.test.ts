import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { closeDb, getDb } from '@/lib/db';
import {
  createSession,
  deleteSessionByToken,
  getUserBySessionToken,
  hashPassword,
  verifyPassword,
} from '@/lib/auth';
import { DEMO_EMAIL, DEMO_SLUG, ensureSeeded, resetDemoWorkspace } from '@/lib/seed';

describe('Auth and demo seeding', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pulsewatch-auth-'));
    process.env.PULSEWATCH_DB_PATH = path.join(tmpDir, 'test.db');
    delete process.env.TURSO_DATABASE_URL;
  });

  afterEach(() => {
    closeDb();
    delete process.env.PULSEWATCH_DB_PATH;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('hashes and verifies passwords with scrypt', () => {
    const hash = hashPassword('super-secret-123');
    expect(hash).toContain(':');
    expect(verifyPassword('super-secret-123', hash)).toBe(true);
    expect(verifyPassword('wrong-password', hash)).toBe(false);
  });

  it('creates, resolves, and deletes sessions cleanly', async () => {
    await ensureSeeded();
    const db = await getDb();
    const demoUser = await db.get<{ id: string }>('SELECT id FROM users WHERE email = ?', [
      DEMO_EMAIL,
    ]);

    const session = await createSession(demoUser!.id);
    expect(session.token.length).toBeGreaterThan(20);

    const resolved = await getUserBySessionToken(session.token);
    expect(resolved?.email).toBe(DEMO_EMAIL);
    expect(resolved?.statusSlug).toBe(DEMO_SLUG);

    await deleteSessionByToken(session.token);
    expect(await getUserBySessionToken(session.token)).toBeNull();
  });

  it('seeds demo workspace idempotently with 5 monitors (4 active + 1 paused DOWN) and historical checks', async () => {
    await ensureSeeded();
    await ensureSeeded();

    const db = await getDb();
    const users = await db.all('SELECT * FROM users WHERE email = ?', [DEMO_EMAIL]);
    expect(users).toHaveLength(1);

    const monitors = await db.all<{ is_paused: number; last_status: string }>(
      'SELECT is_paused, last_status FROM monitors'
    );
    expect(monitors).toHaveLength(5);
    expect(monitors.filter((m) => Number(m.is_paused) === 0)).toHaveLength(4);
    expect(
      monitors.filter((m) => Number(m.is_paused) === 1 && m.last_status === 'DOWN')
    ).toHaveLength(1);

    const checkCount = await db.get<{ c: number }>('SELECT COUNT(*) as c FROM check_results');
    expect(Number(checkCount?.c)).toBeGreaterThanOrEqual(140);

    const incidentCount = await db.get<{ c: number }>('SELECT COUNT(*) as c FROM incidents');
    expect(Number(incidentCount?.c)).toBeGreaterThanOrEqual(2);
  });

  it('resets demo workspace without affecting other registered users', async () => {
    await ensureSeeded();
    const db = await getDb();
    const now = new Date().toISOString();

    await db.run(
      'INSERT INTO users (id, email, password_hash, name, status_slug, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      ['user-other', 'other@example.com', hashPassword('pass1234'), 'Other User', 'other-user', now]
    );
    await db.run(
      `INSERT INTO monitors (id, user_id, name, url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      ['mon-other', 'user-other', 'Other Site', 'https://example.org', now, now]
    );

    const demoUser = await db.get<{ id: string }>('SELECT id FROM users WHERE email = ?', [
      DEMO_EMAIL,
    ]);
    await db.run('DELETE FROM monitors WHERE user_id = ?', [demoUser!.id]);
    const afterDelete = await db.get<{ c: number }>(
      'SELECT COUNT(*) as c FROM monitors WHERE user_id = ?',
      [demoUser!.id]
    );
    expect(Number(afterDelete?.c)).toBe(0);

    const result = await resetDemoWorkspace();
    expect(result.monitorCount).toBe(5);

    const demoCount = await db.get<{ c: number }>(
      'SELECT COUNT(*) as c FROM monitors WHERE user_id = ?',
      [demoUser!.id]
    );
    expect(Number(demoCount?.c)).toBe(5);

    const otherMonitor = await db.get<{ id: string; name: string }>(
      'SELECT id, name FROM monitors WHERE id = ?',
      ['mon-other']
    );
    expect(otherMonitor?.name).toBe('Other Site');
  });
});
