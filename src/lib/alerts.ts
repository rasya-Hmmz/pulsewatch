import { resolveAndValidateMonitorUrl, validateMonitorUrl } from './ssrf';

export interface AlertPayload {
  event: 'monitor.down' | 'monitor.recovered' | 'webhook.test';
  monitorName: string;
  monitorUrl: string;
  status: 'DOWN' | 'UP' | 'TEST';
  reason: string;
  latencyMs?: number | null;
  durationSeconds?: number | null;
  timestamp: string;
}

export function formatWebhookBody(webhookUrl: string, payload: AlertPayload): Record<string, unknown> {
  const lower = webhookUrl.toLowerCase();
  const isDiscord =
    lower.includes('discord.com/api/webhooks/') || lower.includes('discordapp.com/api/webhooks/');
  const isSlack = lower.includes('hooks.slack.com/');

  const headline =
    payload.event === 'monitor.down'
      ? `[DOWN] ${payload.monitorName} is unreachable`
      : payload.event === 'monitor.recovered'
        ? `[RECOVERED] ${payload.monitorName} is back online`
        : `[TEST] PulseWatch webhook connected`;

  if (isDiscord) {
    const color =
      payload.event === 'monitor.down'
        ? 0xe11d48
        : payload.event === 'monitor.recovered'
          ? 0x10b981
          : 0x0284c7;
    return {
      username: 'PulseWatch',
      embeds: [
        {
          title: headline,
          description: payload.reason,
          color,
          fields: [
            { name: 'Endpoint', value: payload.monitorUrl, inline: false },
            { name: 'Status', value: payload.status, inline: true },
            ...(payload.latencyMs != null
              ? [{ name: 'Latency', value: `${payload.latencyMs}ms`, inline: true }]
              : []),
            ...(payload.durationSeconds != null
              ? [{ name: 'Downtime', value: `${payload.durationSeconds}s`, inline: true }]
              : []),
          ],
          timestamp: payload.timestamp,
        },
      ],
    };
  }

  if (isSlack) {
    return {
      text: `${headline}\nEndpoint: ${payload.monitorUrl}\nDetails: ${payload.reason}`,
    };
  }

  return {
    source: 'PulseWatch',
    ...payload,
  };
}

export async function sendWebhookAlert(
  webhookUrl: string,
  payload: AlertPayload,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: true; statusCode: number } | { ok: false; error: string }> {
  const check =
    fetchImpl === fetch
      ? await resolveAndValidateMonitorUrl(webhookUrl)
      : validateMonitorUrl(webhookUrl);
  if (!check.ok) {
    return { ok: false, error: check.error };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const body = formatWebhookBody(webhookUrl, payload);
    const res = await fetchImpl(check.url.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'PulseWatch-Alert/1.0',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      return { ok: false, error: `Webhook returned HTTP ${res.status}` };
    }
    return { ok: true, statusCode: res.status };
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.name === 'AbortError'
          ? 'Webhook request timed out'
          : err.message
        : 'Failed to deliver webhook';
    return { ok: false, error: msg };
  } finally {
    clearTimeout(timer);
  }
}
