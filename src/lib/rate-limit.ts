interface Bucket {
  count: number;
  resetAt: number;
}

const globalForRateLimit = globalThis as unknown as {
  __pulsewatchRateBuckets?: Map<string, Bucket>;
};

function getStore(): Map<string, Bucket> {
  if (!globalForRateLimit.__pulsewatchRateBuckets) {
    globalForRateLimit.__pulsewatchRateBuckets = new Map();
  }
  return globalForRateLimit.__pulsewatchRateBuckets;
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  nowMs = Date.now()
): { allowed: true; remaining: number } | { allowed: false; retryAfterSeconds: number } {
  const store = getStore();

  // Opportunistic cleanup to avoid unbounded memory growth
  if (store.size > 5000) {
    for (const [k, b] of store.entries()) {
      if (b.resetAt <= nowMs) store.delete(k);
    }
  }

  const current = store.get(key);
  if (!current || current.resetAt <= nowMs) {
    store.set(key, { count: 1, resetAt: nowMs + windowMs });
    return { allowed: true, remaining: Math.max(0, limit - 1) };
  }

  if (current.count >= limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAt - nowMs) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  current.count += 1;
  return { allowed: true, remaining: Math.max(0, limit - current.count) };
}

export function clearRateLimitStore(): void {
  getStore().clear();
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return request.headers.get('x-real-ip')?.trim() || 'local';
}

/**
 * Defense-in-depth CSRF check: when a browser sends an Origin header on
 * state-changing requests, verify it matches the request's Host header.
 */
export function isValidSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true; // non-browser / same-origin CLI or SSR
  const host = request.headers.get('host');
  if (!host) return false;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    return originHost === host.toLowerCase();
  } catch {
    return false;
  }
}
