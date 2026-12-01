import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { closeDb, getDb } from '@/lib/db';
import { hashPassword } from '@/lib/auth';
import {
  createMonitor,
  deleteMonitor,
  getMonitorDetail,
  getPublicStatusBySlug,
  listMonitorsWithHistory,
  updateMonitor,
} from '@/lib/monitors';

describe('Monitor repository, authorization, and public status privacy', () => {
  let tmpDir: string;
  const userA = 'user-a';
  const userB = 'user-b';

  beforeEach(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pulsewatch-monitors-'));
    process.env.PULSEWATCH_DB_PATH = path.join(tmpDir, 'test.db');
    delete process.env.TURSO_DATABASE_URL;
    const db = await getDb();
    const now = new Date().toISOString();
    await db.run(
      'INSERT INTO users (id, email, password_hash, name, status_slug, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [userA, 'a@example.com', hashPassword('pass1234'), 'Alice Team', 'alice-team', now]
    );
    await db.run(
      'INSERT INTO users (id, email, password_hash, name, status_slug, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [userB, 'b@example.com', hashPassword('pass1234'), 'Bob Team', 'bob-team', now]
    );
  });

  afterEach(() => {
    closeDb();
    delete process.env.PULSEWATCH_DB_PATH;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('creates, lists, updates, and deletes monitors while rejecting SSRF URLs', async () => {
    const bad = await createMonitor(userA, {
      name: 'Local Hack',
      url: 'http://127.0.0.1:8080/secret',
    });
    expect(bad.ok).toBe(false);

    const created = await createMonitor(userA, {
      name: 'Docs Site',
      url: 'https://example.com/docs',
      intervalSeconds: 60,
      isPublic: true,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const list = await listMonitorsWithHistory(userA);
    expect(list.monitors).toHaveLength(1);
    expect(list.summary.total).toBe(1);

    const updated = await updateMonitor(userA, created.monitor.id, {
      name: 'Docs Updated',
      isPaused: true,
    });
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.monitor.name).toBe('Docs Updated');
      expect(updated.monitor.isPaused).toBe(true);
    }

    expect(await deleteMonitor(userA, created.monitor.id)).toBe(true);
    expect((await listMonitorsWithHistory(userA)).monitors).toHaveLength(0);
  });

  it('prevents cross-user IDOR on read, update, and delete', async () => {
    const created = await createMonitor(userA, {
      name: 'Alice Private API',
      url: 'https://example.com/api',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    expect(await getMonitorDetail(userB, created.monitor.id)).toBeNull();

    const updateAttempt = await updateMonitor(userB, created.monitor.id, { name: 'Hacked' });
    expect(updateAttempt.ok).toBe(false);

    expect(await deleteMonitor(userB, created.monitor.id)).toBe(false);
    expect((await getMonitorDetail(userA, created.monitor.id))?.monitor.name).toBe(
      'Alice Private API'
    );
  });

  it('omits private monitors from public status pages', async () => {
    const pub = await createMonitor(userA, {
      name: 'Public Website',
      url: 'https://example.com',
      isPublic: true,
    });
    const priv = await createMonitor(userA, {
      name: 'Internal Admin',
      url: 'https://example.org/admin',
      isPublic: false,
    });
    expect(pub.ok && priv.ok).toBe(true);

    const status = await getPublicStatusBySlug('alice-team');
    expect(status).not.toBeNull();
    expect(status?.monitors.map((m) => m.name)).toEqual(['Public Website']);
    expect(await getPublicStatusBySlug('non-existent-slug')).toBeNull();
  });
});
