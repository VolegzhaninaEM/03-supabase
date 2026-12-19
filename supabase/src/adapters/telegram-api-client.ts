import type { BotCommand, Draft, OutgoingReply } from "../telegram-types.ts";
import { config } from "../config.ts";

const photoTimeoutMs = 5000;
const botInfoTimeoutMs = 3000;

async function getDraftMarkup(apiUrl: string, draft: Draft) {
  try {
    const response = await fetch(`${apiUrl}/getMe`, { signal: AbortSignal.timeout(botInfoTimeoutMs) });
    const body = await response.json();
    const username = body?.result?.username;
    if (!response.ok || body?.ok !== true || typeof username !== "string" || !/^\w+$/.test(username)) {
      return undefined;
    }

    const url = `https://t.me/${username}?text=${encodeURIComponent(draft.text)}`;
    return { inline_keyboard: [[{ text: draft.label, url }]] };
  } catch {
    return undefined;
  }
}

export const validWebhookSecret = /^[A-Za-z0-9_-]{1,256}$/.test(config.telegramWebhookSecret ?? "");

export class TelegramSettingError extends Error {
  readonly retryAfter?: number;

  constructor(message: string, retryAfter?: number) {
    super(message);
    this.retryAfter = retryAfter;
  }
}

async function resolveTunnelIPv4(host: string): Promise<string> {
  const response = await fetch(`https://cloudflare-dns.com/dns-query?name=${host}&type=A`, {
    headers: { Accept: "application/dns-json" },
    signal: AbortSignal.timeout(4000),
  });
  if (response.ok) {
    const dns = await response.json();
    for (const record of dns.Answer ?? []) {
      if (dns.Status === 0 && record.type === 1 && record.name?.replace(/\.$/, "") === host &&
        typeof record.data === "string" && /^\d{1,3}(\.\d{1,3}){3}$/.test(record.data)) {
        return record.data;
      }
    }
  }
  throw new TelegramSettingError("Cloudflare DNS returned no tunnel IPv4 address");
}

async function registerSetting(apiUrl: string, method: "setWebhook" | "setMyCommands", payload: object) {
  const response = await fetch(`${apiUrl}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8000),
  });
  const result = await response.json();
  if (!response.ok || result?.ok !== true) {
    let reason = typeof result?.description === "string" ? result.description : "Request rejected";
    for (const secret of [config.telegramToken, config.telegramWebhookSecret]) {
      if (secret) reason = reason.replaceAll(secret, "[redacted]");
    }
    const seconds = result?.parameters?.retry_after;
    const retryAfter = response.status === 429 && Number.isSafeInteger(seconds) && seconds > 0
      ? seconds
      : undefined;
    throw new TelegramSettingError(`Telegram ${method} (HTTP ${response.status}): ${reason.slice(0, 300)}`, retryAfter);
  }
  return result;
}

export const telegramApiClient = {
  apiUrl: `https://api.telegram.org/bot${config.telegramToken}`,

  async setWebhook(webhookUrl: string) {
    if (!validWebhookSecret) throw new Error("Invalid TELEGRAM_WEBHOOK_SECRET");
    const host = new URL(webhookUrl).hostname;
    const quickTunnel = /^[a-z0-9-]+\.trycloudflare\.com$/.test(host);
    let ipAddress: string | undefined;
    let rateLimitRetries = 0;
    while (true) {
      try {
        return await registerSetting(this.apiUrl, "setWebhook", {
          url: webhookUrl,
          secret_token: config.telegramWebhookSecret,
          ip_address: ipAddress,
        });
      } catch (error) {
        if (!(error instanceof TelegramSettingError)) throw error;
        const seconds = error.retryAfter;
        if (seconds !== undefined) {
          // Leave long waits to the CLI instead of holding the Edge Function open.
          if (rateLimitRetries >= 2 || seconds > 10) throw error;
          rateLimitRetries++;
          await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
          if (!quickTunnel) continue;
        } else if (!quickTunnel || ipAddress || !/failed to resolve host/i.test(error.message)) {
          throw error;
        }
        // Refresh the tunnel IP after waiting, keeping the HTTPS hostname intact.
        ipAddress = await resolveTunnelIPv4(host);
      }
    }
  },

  setMyCommands(commands: readonly BotCommand[]) {
    return registerSetting(this.apiUrl, "setMyCommands", { commands });
  },

  async sendReply({ chatId, reply, draft }: OutgoingReply) {
    const isPhoto = typeof reply !== "string";
    const method = isPhoto ? "sendPhoto" : "sendMessage";
    const payload = isPhoto
      ? { photo: reply.photo }
      : { text: reply, reply_markup: draft ? await getDraftMarkup(this.apiUrl, draft) : undefined };
    const response = await fetch(`${this.apiUrl}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, ...payload }),
      signal: isPhoto ? AbortSignal.timeout(photoTimeoutMs) : undefined,
    });

    const result = await response.json().catch(() => undefined);
    if (!response.ok || result?.ok !== true) {
      const description = typeof result?.description === "string" ? result.description.trim() : "";
      const fallback = response.ok
        ? "expected a Telegram response with ok: true"
        : response.statusText || "Telegram rejected the request";
      throw Object.assign(new Error(`${method}: HTTP ${response.status}: ${description || fallback}`), {
        code: "TELEGRAM_REPLY_FAILED",
        status: response.status,
      });
    }
  },
};
