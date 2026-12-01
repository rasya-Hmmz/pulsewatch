import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { createMonitor, listMonitorsWithHistory } from '@/lib/monitors';
import { runMonitorCheck } from '@/lib/checker';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const data = listMonitorsWithHistory(user.id);
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const result = createMonitor(user.id, body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    // Trigger an initial check right away (non-fatal if target is unreachable)
    try {
      await runMonitorCheck(result.monitor.id);
    } catch {
      // recorded as DOWN or handled gracefully
    }

    return NextResponse.json({ monitor: result.monitor }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
}
