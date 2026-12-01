import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { getDb } from './db';
import type { User } from './types';

export const SESSION_COOKIE_NAME = 'pulsewatch_session';
const SESSION_TTL_DAYS = 14;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function createSession(
  userId: string
): Promise<{ token: string; expiresAt: string }> {
  const db = await getDb();
  const id = crypto.randomUUID();
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();

  await db.run(
    'INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
    [id, userId, tokenHash, expiresAt, now.toISOString()]
  );

  return { token, expiresAt };
}

export async function getUserBySessionToken(token: string): Promise<User | null> {
  if (!token) return null;
  const db = await getDb();
  const tokenHash = hashToken(token);
  const row = await db.get<{
    id: string;
    email: string;
    name: string;
    status_slug: string;
    created_at: string;
    expires_at: string;
  }>(
    `SELECT u.id, u.email, u.name, u.status_slug, u.created_at, s.expires_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`,
    [tokenHash]
  );

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await db.run('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    statusSlug: row.status_slug,
    createdAt: row.created_at,
  };
}

export async function deleteSessionByToken(token: string): Promise<void> {
  if (!token) return;
  const db = await getDb();
  await db.run('DELETE FROM sessions WHERE token_hash = ?', [hashToken(token)]);
}

export async function getCurrentUser(): Promise<User | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return getUserBySessionToken(token);
}

export function slugifyName(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return base || 'workspace';
}

export async function generateUniqueSlug(name: string): Promise<string> {
  const db = await getDb();
  const base = slugifyName(name);
  let candidate = base;
  let suffix = 1;
  while (await db.get('SELECT 1 FROM users WHERE status_slug = ?', [candidate])) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}
