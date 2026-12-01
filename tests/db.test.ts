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
    delete process.env.TURSO_DATABASE_URL;
  });

  afterEach(() => {
    closeDb();
    delete process.env.PULSEWATCH_DB_PATH;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('creates all 5 required tables with foreign keys enabled and is idempotent', async () => {
    const db = await getDb();

    const tables = await db.all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    );

    expect(tables.map((t) => t.name)).toEqual([
      'check_results',
      'incidents',
      'monitors',
      'sessions',
      'users',
    ]);

    const fk = await db.get<{ foreign_keys: number }>('PRAGMA foreign_keys');
    expect(Number(fk?.foreign_keys)).toBe(1);

    const db2 = await getDb();
    expect(db2).toBe(db);
  });
});
