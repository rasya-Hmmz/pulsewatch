import { NextResponse } from 'next/server';
import { runDueChecks } from '@/lib/checker';
import { ensureSeeded } from '@/lib/seed';

export async function POST() {
  ensureSeeded();
  const result = await runDueChecks();
  return NextResponse.json({ ok: true, ...result });
}
