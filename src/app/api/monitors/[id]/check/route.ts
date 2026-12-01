import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getMonitorDetail } from '@/lib/monitors';
import { runMonitorCheck } from '@/lib/checker';
import { checkRateLimit, isValidSameOrigin } from '@/lib/rate-limit';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isValidSameOrigin(request)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const rl = checkRateLimit(`manual-check:${user.id}`, 20, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded for manual checks. Please wait a moment.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }
  const { id } = await context.params;
  const existing = await getMonitorDetail(user.id, id);
  if (!existing) {
    return NextResponse.json({ error: 'Monitor not found' }, { status: 404 });
  }

  const check = await runMonitorCheck(id);
  return NextResponse.json({ check });
}
