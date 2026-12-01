import { notFound, redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { getMonitorDetail } from '@/lib/monitors';
import { SpatialShell } from '@/components/glass/SpatialShell';
import { MonitorDetailClient } from '@/components/dashboard/MonitorDetailClient';

export const dynamic = 'force-dynamic';

export default async function MonitorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const { id } = await params;
  const detail = await getMonitorDetail(user.id, id);
  if (!detail) {
    notFound();
  }

  return (
    <SpatialShell user={user}>
      <MonitorDetailClient initialData={detail} />
    </SpatialShell>
  );
}
