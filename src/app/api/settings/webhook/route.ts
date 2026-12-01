import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { validateMonitorUrl } from '@/lib/ssrf';

const webhookSchema = z.object({
  webhookUrl: z.string().trim().max(500).optional().default(''),
  webhookEnabled: z.boolean(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const db = await getDb();
  const row = await db.get<{ webhook_url: string | null; webhook_enabled: number }>(
    'SELECT webhook_url, webhook_enabled FROM users WHERE id = ?',
    [user.id]
  );

  return NextResponse.json({
    webhookUrl: row?.webhook_url ?? '',
    webhookEnabled: Number(row?.webhook_enabled ?? 0) === 1,
  });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = webhookSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid webhook settings' },
        { status: 400 }
      );
    }

    const urlStr = parsed.data.webhookUrl;
    if (urlStr) {
      const check = validateMonitorUrl(urlStr);
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
    } else if (parsed.data.webhookEnabled) {
      return NextResponse.json(
        { error: 'Please enter a valid webhook URL before enabling alerts' },
        { status: 400 }
      );
    }

    const db = await getDb();
    await db.run('UPDATE users SET webhook_url = ?, webhook_enabled = ? WHERE id = ?', [
      urlStr || null,
      parsed.data.webhookEnabled ? 1 : 0,
      user.id,
    ]);

    return NextResponse.json({
      webhookUrl: urlStr,
      webhookEnabled: parsed.data.webhookEnabled,
    });
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
}
