import { withSupabase } from "jsr:@supabase/server@^1";
import { telegramApiClient, TelegramSettingError, validWebhookSecret } from "../../src/adapters/telegram-api-client.ts";
import { config } from "../../src/config.ts";

export default {
  fetch: withSupabase({ auth: "none" }, async () => {
    if (!config.publicUrl || !URL.canParse(config.publicUrl) || new URL(config.publicUrl).protocol !== "https:") {
      return Response.json({ message: "PUBLIC_URL must be an HTTPS URL" }, { status: 500 });
    }
    if (!config.telegramToken?.trim() || !validWebhookSecret) {
      return Response.json({ message: "Check Telegram token and TELEGRAM_WEBHOOK_SECRET" }, { status: 500 });
    }
    const webhook = new URL("/functions/v1/telegram-webhook", config.publicUrl).href;
    try {
      const result = await telegramApiClient.setWebhook(webhook);
      console.log("Telegram webhook установлен", { webhook, result });
      return Response.json({ webhook, result });
    } catch (error) {
      const message = error instanceof TelegramSettingError ? error.message : "Telegram API request failed";
      console.error(message);
      if (error instanceof TelegramSettingError && error.retryAfter !== undefined) {
        return Response.json({ message, retry_after: error.retryAfter }, {
          status: 429,
          headers: { "Retry-After": String(error.retryAfter) },
        });
      }
      return Response.json({ message }, { status: 502 });
    }
  }),
};
