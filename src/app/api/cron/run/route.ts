import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { runDueChecks } from '@/lib/checker';
import { ensureSeeded } from '@/lib/seed';

function hasValidCronSecret(request: Request): boolean {
  const configured = process.env.CRON_SECRET;
  if (!configured) {
    // Fail closed in production if CRON_SECRET is not set
    return process.env.NODE_ENV !== 'production';
  }
  const authHeader = request.headers.get('authorization') || '';
  const expected = `Bearer ${configured}`;
  const a = Buffer.from(authHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!hasValidCronSecret(request)) {
    return NextResponse.json({ error: 'Unauthorized cron trigger' }, { status: 401 });
  }
  ensureSeeded();
  const result = await runDueChecks();
  return NextResponse.json({ ok: true, ...result });
}
