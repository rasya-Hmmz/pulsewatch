import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { sendWebhookAlert } from '@/lib/alerts';

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let webhookUrl = '';
  try {
    const body = await request.json();
    if (typeof body?.webhookUrl === 'string' && body.webhookUrl.trim()) {
      webhookUrl = body.webhookUrl.trim();
    }
  } catch {
    // fall back to saved webhook URL
  }

  if (!webhookUrl) {
    const db = getDb();
    const row = db
      .prepare('SELECT webhook_url FROM users WHERE id = ?')
      .get(user.id) as { webhook_url: string | null } | undefined;
    webhookUrl = row?.webhook_url ?? '';
  }

  if (!webhookUrl) {
    return NextResponse.json({ error: 'No webhook URL configured' }, { status: 400 });
  }

  const result = await sendWebhookAlert(webhookUrl, {
    event: 'webhook.test',
    monitorName: `${user.name} Workspace`,
    monitorUrl: `https://pulsewatch.dev/status/${user.statusSlug}`,
    status: 'TEST',
    reason: 'Test notification triggered from PulseWatch Alert Settings.',
    timestamp: new Date().toISOString(),
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ ok: true, statusCode: result.statusCode });
}
