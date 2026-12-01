import dns from 'node:dns/promises';
import net from 'node:net';

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  return false;
}

function isPrivateIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase();
  if (ip === '::1' || ip === '::' || ip === '0:0:0:0:0:0:0:1') return true;
  if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // Unique local fc00::/7
  if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
    return true; // Link-local fe80::/10
  }
  // IPv4-mapped IPv6 e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1
  if (ip.startsWith('::ffff:')) {
    const mapped = ip.slice('::ffff:'.length);
    if (net.isIPv4(mapped)) {
      return isPrivateIpv4(mapped);
    }
    const hexParts = mapped.split(':');
    if (hexParts.length === 2) {
      const hi = parseInt(hexParts[0], 16);
      const lo = parseInt(hexParts[1], 16);
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isPrivateIpv4(ipv4);
      }
    }
    return true;
  }
  return false;
}

export function validateMonitorUrl(
  rawUrl: string
): { ok: true; url: URL } | { ok: false; error: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: 'Please enter a valid HTTP or HTTPS URL' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only http:// and https:// URLs are allowed' };
  }

  const rawHost = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  const unbracketed =
    rawHost.startsWith('[') && rawHost.endsWith(']') ? rawHost.slice(1, -1) : rawHost;

  if (
    !unbracketed ||
    unbracketed === 'localhost' ||
    unbracketed.endsWith('.localhost') ||
    unbracketed.endsWith('.local') ||
    unbracketed.endsWith('.internal')
  ) {
    return { ok: false, error: 'Private or local hostnames are not permitted' };
  }

  const ipType = net.isIP(unbracketed);
  if (ipType === 4 && isPrivateIpv4(unbracketed)) {
    return { ok: false, error: 'Private or loopback IPv4 addresses are not permitted' };
  }
  if (ipType === 6 && isPrivateIpv6(unbracketed)) {
    return { ok: false, error: 'Private or loopback IPv6 addresses are not permitted' };
  }

  return { ok: true, url: parsed };
}

export function isBlockedIpAddress(ip: string): boolean {
  const clean = ip.startsWith('[') && ip.endsWith(']') ? ip.slice(1, -1) : ip;
  const ipType = net.isIP(clean);
  if (ipType === 4) return isPrivateIpv4(clean);
  if (ipType === 6) return isPrivateIpv6(clean);
  return true;
}

/**
 * Resolves DNS A/AAAA records and blocks hostnames that resolve to private,
 * loopback, or link-local IPs (prevents DNS rebinding & wildcard-DNS SSRF).
 */
export async function resolveAndValidateMonitorUrl(
  rawUrl: string,
  lookupImpl: (hostname: string) => Promise<Array<{ address: string }>> = (h) =>
    dns.lookup(h, { all: true })
): Promise<{ ok: true; url: URL } | { ok: false; error: string }> {
  const basic = validateMonitorUrl(rawUrl);
  if (!basic.ok) return basic;

  const host = basic.url.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) !== 0) {
    return basic;
  }

  try {
    const records = await lookupImpl(host);
    if (!records || records.length === 0) {
      return { ok: false, error: 'Hostname could not be resolved' };
    }
    for (const rec of records) {
      if (isBlockedIpAddress(rec.address)) {
        return {
          ok: false,
          error: 'Hostname resolves to a private or restricted IP address',
        };
      }
    }
    return basic;
  } catch {
    return { ok: false, error: 'Failed to resolve target hostname' };
  }
}
