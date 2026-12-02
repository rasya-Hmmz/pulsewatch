export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && !process.env.VERCEL) {
    try {
      const { ensureSeeded } = await import('@/lib/seed');
      const { startScheduler } = await import('@/lib/scheduler');
      await ensureSeeded();
      startScheduler();
    } catch (err) {
      console.error('[PulseWatch] Startup hook warning:', err);
    }
  }
}
