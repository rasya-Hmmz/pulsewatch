import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const globalForDb = globalThis as unknown as {
  __pulsewatchDb?: DatabaseSync;
  __pulsewatchDbPath?: string;
};

function resolveDbPath(): string {
  return process.env.PULSEWATCH_DB_PATH || path.join(process.cwd(), 'data', 'pulsewatch.db');
}

export function initSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      status_slug TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS monitors (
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
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS check_results (
      id TEXT PRIMARY KEY,
      monitor_id TEXT NOT NULL,
      status TEXT NOT NULL,
      status_code INTEGER,
      latency_ms INTEGER NOT NULL,
      error_message TEXT,
      checked_at TEXT NOT NULL,
      FOREIGN KEY (monitor_id) REFERENCES monitors(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS incidents (
      id TEXT PRIMARY KEY,
      monitor_id TEXT NOT NULL,
      started_at TEXT NOT NULL,
      resolved_at TEXT,
      cause TEXT NOT NULL,
      duration_seconds INTEGER,
      FOREIGN KEY (monitor_id) REFERENCES monitors(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);
    CREATE INDEX IF NOT EXISTS idx_monitors_user ON monitors(user_id);
    CREATE INDEX IF NOT EXISTS idx_checks_monitor_time ON check_results(monitor_id, checked_at DESC);
    CREATE INDEX IF NOT EXISTS idx_incidents_monitor_open ON incidents(monitor_id, resolved_at);
  `);

  // Safe additive migrations for existing databases
  const addColumnIfMissing = (table: string, column: string, definition: string) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  };

  addColumnIfMissing('users', 'webhook_url', 'TEXT');
  addColumnIfMissing('users', 'webhook_enabled', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing('monitors', 'ssl_expires_at', 'TEXT');
  addColumnIfMissing('monitors', 'ssl_days_remaining', 'INTEGER');
  addColumnIfMissing('monitors', 'ssl_issuer', 'TEXT');
}

export function getDb(): DatabaseSync {
  const targetPath = resolveDbPath();
  if (globalForDb.__pulsewatchDb && globalForDb.__pulsewatchDbPath === targetPath) {
    return globalForDb.__pulsewatchDb;
  }

  if (globalForDb.__pulsewatchDb) {
    try {
      globalForDb.__pulsewatchDb.close();
    } catch {
      // ignore close errors when switching paths in tests
    }
  }

  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  initSchema(db);
  globalForDb.__pulsewatchDb = db;
  globalForDb.__pulsewatchDbPath = targetPath;
  return db;
}

export function closeDb(): void {
  if (globalForDb.__pulsewatchDb) {
    try {
      globalForDb.__pulsewatchDb.close();
    } catch {
      // already closed
    }
    globalForDb.__pulsewatchDb = undefined;
    globalForDb.__pulsewatchDbPath = undefined;
  }
}
