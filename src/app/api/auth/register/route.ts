import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import {
  createSession,
  generateUniqueSlug,
  hashPassword,
  SESSION_COOKIE_NAME,
} from '@/lib/auth';
import { ensureSeeded } from '@/lib/seed';
import { checkRateLimit, getClientIp, isValidSameOrigin } from '@/lib/rate-limit';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().email('Please enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

export async function POST(request: Request) {
  if (!isValidSameOrigin(request)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }
  const rl = checkRateLimit(`register:${getClientIp(request)}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many registration attempts. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  try {
    await ensureSeeded();
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid registration data' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const email = parsed.data.email.toLowerCase();
    const existing = await db.get('SELECT id FROM users WHERE email = ?', [email]);
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 409 }
      );
    }

    const userId = crypto.randomUUID();
    const statusSlug = await generateUniqueSlug(parsed.data.name);
    const createdAt = new Date().toISOString();

    await db.run(
      'INSERT INTO users (id, email, password_hash, name, status_slug, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [userId, email, hashPassword(parsed.data.password), parsed.data.name, statusSlug, createdAt]
    );

    const session = await createSession(userId);
    const response = NextResponse.json(
      {
        user: {
          id: userId,
          email,
          name: parsed.data.name,
          statusSlug,
          createdAt,
        },
      },
      { status: 201 }
    );

    response.cookies.set(SESSION_COOKIE_NAME, session.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      expires: new Date(session.expiresAt),
    });

    return response;
  } catch {
    return NextResponse.json({ error: 'Failed to create account' }, { status: 500 });
  }
}
