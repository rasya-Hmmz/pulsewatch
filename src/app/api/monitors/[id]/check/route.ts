import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getMonitorDetail } from '@/lib/monitors';
import { runMonitorCheck } from '@/lib/checker';

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await context.params;
  const existing = getMonitorDetail(user.id, id);
  if (!existing) {
    return NextResponse.json({ error: 'Monitor not found' }, { status: 404 });
  }

  const check = await runMonitorCheck(id);
  return NextResponse.json({ check });
}
