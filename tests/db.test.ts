import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { closeDb, getDb } from '@/lib/db';

describe('SQLite core schema', () => {
  let tmpDir: string;
  let dbPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pulsewatch-db-'));
    dbPath = path.join(tmpDir, 'test.db');
    process.env.PULSEWATCH_DB_PATH = dbPath;
  });

  afterEach(() => {
    closeDb();
    delete process.env.PULSEWATCH_DB_PATH;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('creates all 5 required tables with foreign keys enabled and is idempotent', () => {
    const db = getDb();

    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all() as Array<{ name: string }>;

    expect(tables.map((t) => t.name)).toEqual([
      'check_results',
      'incidents',
      'monitors',
      'sessions',
      'users',
    ]);

    const fk = db.prepare('PRAGMA foreign_keys').get() as { foreign_keys: number };
    expect(fk.foreign_keys).toBe(1);

    // Re-opening / calling getDb again must not throw or drop tables
    const db2 = getDb();
    expect(db2).toBe(db);
  });
});
