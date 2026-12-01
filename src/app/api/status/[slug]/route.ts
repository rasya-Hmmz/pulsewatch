import { NextResponse } from 'next/server';
import { ensureSeeded } from '@/lib/seed';
import { getPublicStatusBySlug } from '@/lib/monitors';

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  ensureSeeded();
  const { slug } = await context.params;
  const data = getPublicStatusBySlug(slug);
  if (!data) {
    return NextResponse.json({ error: 'Status page not found' }, { status: 404 });
  }
  return NextResponse.json(data);
}
