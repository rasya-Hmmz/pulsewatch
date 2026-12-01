import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { createSession, SESSION_COOKIE_NAME } from '@/lib/auth';
import { DEMO_EMAIL, ensureSeeded } from '@/lib/seed';

export async function POST() {
  try {
    ensureSeeded();
    const db = getDb();
    const user = db
      .prepare('SELECT id, email, name, status_slug, created_at FROM users WHERE email = ?')
      .get(DEMO_EMAIL) as {
      id: string;
      email: string;
      name: string;
      status_slug: string;
      created_at: string;
    };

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
    return NextResponse.json({ error: 'Failed to start demo session' }, { status: 500 });
  }
}
