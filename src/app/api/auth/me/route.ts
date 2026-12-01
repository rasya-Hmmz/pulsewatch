import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { DEMO_EMAIL } from '@/lib/seed';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 200 });
  }
  return NextResponse.json({
    user,
    isDemo: user.email === DEMO_EMAIL,
  });
}
