import { runDueChecks } from './checker';

const globalForScheduler = globalThis as unknown as {
  __pulsewatchSchedulerStarted?: boolean;
  __pulsewatchSchedulerRunning?: boolean;
};

const TICK_INTERVAL_MS = 15_000;

export function startScheduler(): void {
  if (globalForScheduler.__pulsewatchSchedulerStarted) return;
  globalForScheduler.__pulsewatchSchedulerStarted = true;

  const timer = setInterval(async () => {
    if (globalForScheduler.__pulsewatchSchedulerRunning) return;
    globalForScheduler.__pulsewatchSchedulerRunning = true;
    try {
      await runDueChecks();
    } catch {
      // Keep scheduler resilient on transient errors
    } finally {
      globalForScheduler.__pulsewatchSchedulerRunning = false;
    }
  }, TICK_INTERVAL_MS);

  if (typeof timer.unref === 'function') {
    timer.unref();
  }
}
