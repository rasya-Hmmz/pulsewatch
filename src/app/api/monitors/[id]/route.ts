import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { deleteMonitor, getMonitorDetail, updateMonitor } from '@/lib/monitors';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await context.params;
  const detail = await getMonitorDetail(user.id, id);
  if (!detail) {
    return NextResponse.json({ error: 'Monitor not found' }, { status: 404 });
  }
  return NextResponse.json(detail);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await context.params;
  try {
    const body = await request.json();
    const result = await updateMonitor(user.id, id, body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.notFound ? 404 : 400 });
    }
    return NextResponse.json({ monitor: result.monitor });
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await context.params;
  const removed = await deleteMonitor(user.id, id);
  if (!removed) {
    return NextResponse.json({ error: 'Monitor not found' }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
