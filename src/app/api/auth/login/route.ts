import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import { createSession, SESSION_COOKIE_NAME, verifyPassword } from '@/lib/auth';
import { ensureSeeded } from '@/lib/seed';
import { checkRateLimit, getClientIp, isValidSameOrigin } from '@/lib/rate-limit';

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

export async function POST(request: Request) {
  if (!isValidSameOrigin(request)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }
  const rl = checkRateLimit(`login:${getClientIp(request)}`, 10, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many login attempts. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  try {
    ensureSeeded();
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid credentials' },
        { status: 400 }
      );
    }

    const db = getDb();
    const email = parsed.data.email.toLowerCase();
    const user = db
      .prepare(
        'SELECT id, email, password_hash, name, status_slug, created_at FROM users WHERE email = ?'
      )
      .get(email) as
      | {
          id: string;
          email: string;
          password_hash: string;
          name: string;
          status_slug: string;
          created_at: string;
        }
      | undefined;

    if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const session = createSession(user.id);
    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        statusSlug: user.status_slug,
        createdAt: user.created_at,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, session.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      expires: new Date(session.expiresAt),
    });

    return response;
  } catch {
    return NextResponse.json({ error: 'Failed to sign in' }, { status: 500 });
  }
}
