import { beforeEach, describe, expect, it } from 'vitest';
import { resolveAndValidateMonitorUrl } from '@/lib/ssrf';
import { checkRateLimit, clearRateLimitStore, isValidSameOrigin } from '@/lib/rate-limit';

describe('Security hardening (DNS SSRF, rate limiting, CSRF origin)', () => {
  beforeEach(() => {
    clearRateLimitStore();
  });

  it('blocks hostnames whose DNS records resolve to private or loopback IPs (DNS rebinding / nip.io SSRF)', async () => {
    const fakePrivateLookup = async () => [{ address: '127.0.0.1' }];
    const res1 = await resolveAndValidateMonitorUrl('https://evil.nip.io/admin', fakePrivateLookup);
    expect(res1.ok).toBe(false);

    const fakeMetadataLookup = async () => [{ address: '169.254.169.254' }];
    const res2 = await resolveAndValidateMonitorUrl('https://meta.attacker.test', fakeMetadataLookup);
    expect(res2.ok).toBe(false);

    const fakePublicLookup = async () => [{ address: '93.184.216.34' }];
    const res3 = await resolveAndValidateMonitorUrl('https://example.com', fakePublicLookup);
    expect(res3.ok).toBe(true);
  });

  it('enforces sliding-window rate limits and resets after window expires', () => {
    const t0 = 1_000_000;
    expect(checkRateLimit('login:1.2.3.4', 2, 60_000, t0).allowed).toBe(true);
    expect(checkRateLimit('login:1.2.3.4', 2, 60_000, t0 + 1000).allowed).toBe(true);

    const blocked = checkRateLimit('login:1.2.3.4', 2, 60_000, t0 + 2000);
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) {
      expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    }

    // After window passes, requests are allowed again
    expect(checkRateLimit('login:1.2.3.4', 2, 60_000, t0 + 61_000).allowed).toBe(true);
  });

  it('rejects cross-origin state-changing requests via Origin/Host check', () => {
    const sameOriginReq = new Request('http://localhost:4000/api/auth/login', {
      method: 'POST',
      headers: { host: 'localhost:4000', origin: 'http://localhost:4000' },
    });
    expect(isValidSameOrigin(sameOriginReq)).toBe(true);

    const crossOriginReq = new Request('http://localhost:4000/api/auth/login', {
      method: 'POST',
      headers: { host: 'localhost:4000', origin: 'https://evil.example.com' },
    });
    expect(isValidSameOrigin(crossOriginReq)).toBe(false);
  });
});
