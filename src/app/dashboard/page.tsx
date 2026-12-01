import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { DEMO_EMAIL, ensureSeeded } from '@/lib/seed';
import { listMonitorsWithHistory } from '@/lib/monitors';
import { Navbar } from '@/components/glass/Navbar';
import { DashboardClient } from '@/components/dashboard/DashboardClient';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const { monitors, summary } = listMonitorsWithHistory(user.id);

  return (
    <div className="min-h-screen">
      <Navbar user={user} />
      <DashboardClient
        user={user}
        isDemo={user.email === DEMO_EMAIL}
        initialMonitors={monitors}
        initialSummary={summary}
      />
    </div>
  );
}
