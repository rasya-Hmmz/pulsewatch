export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { ensureSeeded } = await import('@/lib/seed');
    const { startScheduler } = await import('@/lib/scheduler');
    await ensureSeeded();
    // On Vercel serverless, scheduled checks are triggered via vercel.json cron (/api/cron/run)
    if (!process.env.VERCEL) {
      startScheduler();
    }
  }
}
