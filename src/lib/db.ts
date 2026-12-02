import fs from 'node:fs';
import path from 'node:path';
import { createClient, type Client, type InValue } from '@libsql/client/web';

export type SqlValue = string | number | null;

export interface DbClient {
  get<T = Record<string, unknown>>(sql: string, args?: SqlValue[]): Promise<T | undefined>;
  all<T = Record<string, unknown>>(sql: string, args?: SqlValue[]): Promise<T[]>;
  run(sql: string, args?: SqlValue[]): Promise<{ changes: number }>;
  batch(statements: Array<{ sql: string; args?: SqlValue[] }>): Promise<void>;
  close(): void;
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    status_slug TEXT NOT NULL UNIQUE,
    webhook_url TEXT,
    webhook_enabled INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS monitors (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    expected_status INTEGER NOT NULL DEFAULT 200,
    interval_seconds INTEGER NOT NULL DEFAULT 60,
    timeout_ms INTEGER NOT NULL DEFAULT 10000,
    degraded_ms INTEGER NOT NULL DEFAULT 1500,
    is_paused INTEGER NOT NULL DEFAULT 0,
    is_public INTEGER NOT NULL DEFAULT 1,
    last_status TEXT NOT NULL DEFAULT 'PENDING',
    last_latency_ms INTEGER,
    last_checked_at TEXT,
    ssl_expires_at TEXT,
    ssl_days_remaining INTEGER,
    ssl_issuer TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS check_results (
    id TEXT PRIMARY KEY,
    monitor_id TEXT NOT NULL,
    status TEXT NOT NULL,
    status_code INTEGER,
    latency_ms INTEGER NOT NULL,
    error_message TEXT,
    checked_at TEXT NOT NULL,
    FOREIGN KEY (monitor_id) REFERENCES monitors(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS incidents (
    id TEXT PRIMARY KEY,
    monitor_id TEXT NOT NULL,
    started_at TEXT NOT NULL,
    resolved_at TEXT,
    cause TEXT NOT NULL,
    duration_seconds INTEGER,
    FOREIGN KEY (monitor_id) REFERENCES monitors(id) ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash)`,
  `CREATE INDEX IF NOT EXISTS idx_monitors_user ON monitors(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_checks_monitor_time ON check_results(monitor_id, checked_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_incidents_monitor_open ON incidents(monitor_id, resolved_at)`,
];

const ADDITIVE_COLUMNS: Array<[string, string, string]> = [
  ['users', 'webhook_url', 'TEXT'],
  ['users', 'webhook_enabled', 'INTEGER NOT NULL DEFAULT 0'],
  ['monitors', 'ssl_expires_at', 'TEXT'],
  ['monitors', 'ssl_days_remaining', 'INTEGER'],
  ['monitors', 'ssl_issuer', 'TEXT'],
];

function normalizeTursoUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('libsql://')) {
    return `https://${trimmed.slice('libsql://'.length)}`;
  }
  return trimmed;
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

function createTursoAdapter(url: string, authToken?: string): DbClient {
  const client: Client = createClient({
    url: normalizeTursoUrl(url),
    authToken,
  });

  const toArgs = (args?: SqlValue[]): InValue[] => (args ?? []) as InValue[];

  return {
    async get<T>(sql: string, args?: SqlValue[]): Promise<T | undefined> {
      const res = await withRetry(() => client.execute({ sql, args: toArgs(args) }));
      const row = res.rows[0];
      return row ? (Object.fromEntries(Object.entries(row)) as unknown as T) : undefined;
    },
    async all<T>(sql: string, args?: SqlValue[]): Promise<T[]> {
      const res = await withRetry(() => client.execute({ sql, args: toArgs(args) }));
      return res.rows.map((r) => Object.fromEntries(Object.entries(r)) as unknown as T);
    },
    async run(sql: string, args?: SqlValue[]): Promise<{ changes: number }> {
      const res = await withRetry(() => client.execute({ sql, args: toArgs(args) }));
      return { changes: Number(res.rowsAffected ?? 0) };
    },
    async batch(statements: Array<{ sql: string; args?: SqlValue[] }>): Promise<void> {
      await withRetry(() =>
        client.batch(
          statements.map((s) => ({ sql: s.sql, args: toArgs(s.args) })),
          'write'
        )
      );
    },
    close(): void {
      client.close();
    },
  };
}

async function createLocalSqliteAdapter(targetPath: string): Promise<DbClient> {
  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

  return {
    async get<T>(sql: string, args?: SqlValue[]): Promise<T | undefined> {
      const row = db.prepare(sql).get(...(args ?? [])) as T | undefined;
      return row;
    },
    async all<T>(sql: string, args?: SqlValue[]): Promise<T[]> {
      return db.prepare(sql).all(...(args ?? [])) as unknown as T[];
    },
    async run(sql: string, args?: SqlValue[]): Promise<{ changes: number }> {
      const res = db.prepare(sql).run(...(args ?? []));
      return { changes: Number(res.changes ?? 0) };
    },
    async batch(statements: Array<{ sql: string; args?: SqlValue[] }>): Promise<void> {
      db.exec('BEGIN');
      try {
        for (const s of statements) {
          db.prepare(s.sql).run(...(s.args ?? []));
        }
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
    close(): void {
      try {
        db.close();
      } catch {
        // already closed
      }
    },
  };
}

async function initSchema(client: DbClient): Promise<void> {
  await client.batch(SCHEMA_STATEMENTS.map((sql) => ({ sql })));

  for (const [table, column, definition] of ADDITIVE_COLUMNS) {
    const cols = await client.all<{ name: string }>(`PRAGMA table_info(${table})`);
    if (!cols.some((c) => c.name === column)) {
      await client.run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  }
}

const globalForDb = globalThis as unknown as {
  __pulsewatchClient?: DbClient;
  __pulsewatchKey?: string;
  __pulsewatchInitPromise?: Promise<DbClient>;
};

function resolveConnectionKey(): { mode: 'turso' | 'local'; target: string } {
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  if (tursoUrl) {
    return { mode: 'turso', target: tursoUrl };
  }
  const localPath =
    process.env.PULSEWATCH_DB_PATH || path.join(process.cwd(), 'data', 'pulsewatch.db');
  return { mode: 'local', target: localPath };
}

export async function getDb(): Promise<DbClient> {
  const { mode, target } = resolveConnectionKey();
  const key = `${mode}:${target}`;

  if (globalForDb.__pulsewatchClient && globalForDb.__pulsewatchKey === key) {
    return globalForDb.__pulsewatchClient;
  }

  if (globalForDb.__pulsewatchInitPromise && globalForDb.__pulsewatchKey === key) {
    return globalForDb.__pulsewatchInitPromise;
  }

  if (globalForDb.__pulsewatchClient) {
    globalForDb.__pulsewatchClient.close();
    globalForDb.__pulsewatchClient = undefined;
  }

  globalForDb.__pulsewatchKey = key;
  globalForDb.__pulsewatchInitPromise = (async () => {
    const client =
      mode === 'turso'
        ? createTursoAdapter(target, process.env.TURSO_AUTH_TOKEN?.trim())
        : await createLocalSqliteAdapter(target);
    await initSchema(client);
    globalForDb.__pulsewatchClient = client;
    return client;
  })();

  try {
    return await globalForDb.__pulsewatchInitPromise;
  } catch (err) {
    globalForDb.__pulsewatchInitPromise = undefined;
    globalForDb.__pulsewatchKey = undefined;
    throw err;
  }
}

export function closeDb(): void {
  if (globalForDb.__pulsewatchClient) {
    globalForDb.__pulsewatchClient.close();
    globalForDb.__pulsewatchClient = undefined;
  }
  globalForDb.__pulsewatchKey = undefined;
  globalForDb.__pulsewatchInitPromise = undefined;
}
