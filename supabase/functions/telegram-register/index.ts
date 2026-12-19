import { withSupabase } from "jsr:@supabase/server@^1";
import { telegramApiClient } from "../../src/adapters/telegram-api-client.ts";
import { config } from "../../src/config.ts";

export default {
  fetch: withSupabase({ auth: "none" }, async () => {
    const webhook = new URL("/functions/v1/telegram-webhook", config.publicUrl).href;
    const result = await telegramApiClient.setWebhook(webhook);
    console.log("Telegram webhook установлен", { webhook, result });
    return Response.json({ webhook, result });
  }),
};
