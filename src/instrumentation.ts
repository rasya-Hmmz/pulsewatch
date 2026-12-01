export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { ensureSeeded } = await import('@/lib/seed');
    const { startScheduler } = await import('@/lib/scheduler');
    ensureSeeded();
    startScheduler();
  }
}
