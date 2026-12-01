import tls from 'node:tls';
import { resolveAndValidateMonitorUrl } from './ssrf';

export interface SslInfo {
  expiresAt: string;
  daysRemaining: number;
  issuer: string;
}

export function computeSslDaysRemaining(validTo: string, nowMs = Date.now()): number {
  const expiryMs = new Date(validTo).getTime();
  if (Number.isNaN(expiryMs)) return 0;
  return Math.floor((expiryMs - nowMs) / (1000 * 60 * 60 * 24));
}

export async function checkSslCertificate(
  rawUrl: string,
  timeoutMs = 5000
): Promise<SslInfo | null> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') {
    return null;
  }

  const ssrfCheck = await resolveAndValidateMonitorUrl(rawUrl);
  if (!ssrfCheck.ok) {
    return null;
  }

  const host = parsed.hostname;
  const port = parsed.port ? Number(parsed.port) : 443;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: SslInfo | null) => {
      if (!settled) {
        settled = true;
        resolve(value);
      }
    };

    const socket = tls.connect(
      {
        host,
        port,
        servername: host,
        rejectUnauthorized: false,
        timeout: timeoutMs,
      },
      () => {
        try {
          const cert = socket.getPeerCertificate();
          if (cert && cert.valid_to) {
            const expiresAt = new Date(cert.valid_to).toISOString();
            const daysRemaining = computeSslDaysRemaining(cert.valid_to);
            const issuerObj = cert.issuer as Record<string, string | string[]> | undefined;
            const rawIssuer = issuerObj?.O || issuerObj?.CN || 'Unknown CA';
            const issuer = Array.isArray(rawIssuer) ? rawIssuer[0] : String(rawIssuer);
            socket.end();
            finish({ expiresAt, daysRemaining, issuer });
            return;
          }
        } catch {
          // ignore cert read errors
        }
        socket.end();
        finish(null);
      }
    );

    socket.setTimeout(timeoutMs, () => {
      socket.destroy();
      finish(null);
    });

    socket.on('error', () => {
      socket.destroy();
      finish(null);
    });
  });
}
