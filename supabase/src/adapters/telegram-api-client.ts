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

async function registerSetting(apiUrl: string, method: "setWebhook" | "setMyCommands", payload: object) {
  const response = await fetch(`${apiUrl}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8000),
  });
  const result = await response.json();
  if (!response.ok || result?.ok !== true) throw new Error(`Telegram rejected ${method}`);
  return result;
}

export const telegramApiClient = {
  apiUrl: `https://api.telegram.org/bot${config.telegramToken}`,

  async setWebhook(webhookUrl: string) {
    if (!validWebhookSecret) throw new Error("Invalid TELEGRAM_WEBHOOK_SECRET");
    return await registerSetting(this.apiUrl, "setWebhook", {
      url: webhookUrl,
      secret_token: config.telegramWebhookSecret,
    });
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
