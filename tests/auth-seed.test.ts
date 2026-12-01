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

  it('creates, resolves, and deletes sessions cleanly', () => {
    ensureSeeded();
    const db = getDb();
    const demoUser = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(DEMO_EMAIL) as { id: string };

    const session = createSession(demoUser.id);
    expect(session.token.length).toBeGreaterThan(20);

    const resolved = getUserBySessionToken(session.token);
    expect(resolved?.email).toBe(DEMO_EMAIL);
    expect(resolved?.statusSlug).toBe(DEMO_SLUG);

    deleteSessionByToken(session.token);
    expect(getUserBySessionToken(session.token)).toBeNull();
  });

  it('seeds demo workspace idempotently with 5 monitors (4 active + 1 paused DOWN) and historical checks', () => {
    ensureSeeded();
    ensureSeeded();

    const db = getDb();
    const users = db.prepare('SELECT * FROM users WHERE email = ?').all(DEMO_EMAIL);
    expect(users).toHaveLength(1);

    const monitors = db
      .prepare('SELECT is_paused, last_status FROM monitors')
      .all() as Array<{ is_paused: number; last_status: string }>;
    expect(monitors).toHaveLength(5);
    expect(monitors.filter((m) => m.is_paused === 0)).toHaveLength(4);
    expect(monitors.filter((m) => m.is_paused === 1 && m.last_status === 'DOWN')).toHaveLength(1);

    const checkCount = db.prepare('SELECT COUNT(*) as c FROM check_results').get() as { c: number };
    expect(checkCount.c).toBeGreaterThanOrEqual(140);

    const incidentCount = db.prepare('SELECT COUNT(*) as c FROM incidents').get() as { c: number };
    expect(incidentCount.c).toBeGreaterThanOrEqual(2);
  });

  it('resets demo workspace without affecting other registered users', () => {
    ensureSeeded();
    const db = getDb();
    const now = new Date().toISOString();

    // Add another user with their own monitor
    db.prepare(
      'INSERT INTO users (id, email, password_hash, name, status_slug, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run('user-other', 'other@example.com', hashPassword('pass1234'), 'Other User', 'other-user', now);
    db.prepare(
      `INSERT INTO monitors (id, user_id, name, url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run('mon-other', 'user-other', 'Other Site', 'https://example.org', now, now);

    // Delete all demo monitors
    const demoUser = db.prepare('SELECT id FROM users WHERE email = ?').get(DEMO_EMAIL) as { id: string };
    db.prepare('DELETE FROM monitors WHERE user_id = ?').run(demoUser.id);
    const afterDelete = db
      .prepare('SELECT COUNT(*) as c FROM monitors WHERE user_id = ?')
      .get(demoUser.id) as { c: number };
    expect(afterDelete.c).toBe(0);

    // Reset demo workspace
    const result = resetDemoWorkspace();
    expect(result.monitorCount).toBe(5);

    const demoCount = db
      .prepare('SELECT COUNT(*) as c FROM monitors WHERE user_id = ?')
      .get(demoUser.id) as { c: number };
    expect(demoCount.c).toBe(5);

    // Other user's monitor must remain intact
    const otherMonitor = db
      .prepare('SELECT id, name FROM monitors WHERE id = ?')
      .get('mon-other') as { id: string; name: string } | undefined;
    expect(otherMonitor?.name).toBe('Other Site');
  });
});
