import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { DEMO_EMAIL, resetDemoWorkspace } from '@/lib/seed';

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (user.email !== DEMO_EMAIL) {
    return NextResponse.json({ error: 'Only available in demo workspace' }, { status: 403 });
  }

  const result = await resetDemoWorkspace();
  return NextResponse.json({ ok: true, ...result });
}
