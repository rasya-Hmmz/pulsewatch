import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { DEMO_EMAIL, ensureSeeded } from '@/lib/seed';
import { listMonitorsWithHistory } from '@/lib/monitors';
import { SpatialShell } from '@/components/glass/SpatialShell';
import { DashboardClient } from '@/components/dashboard/DashboardClient';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const { monitors, summary } = await listMonitorsWithHistory(user.id);

  return (
    <SpatialShell user={user}>
      <DashboardClient
        user={user}
        isDemo={user.email === DEMO_EMAIL}
        initialMonitors={monitors}
        initialSummary={summary}
      />
    </SpatialShell>
  );
}
