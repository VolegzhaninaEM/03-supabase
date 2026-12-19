import { withSupabase } from "jsr:@supabase/server@^1";
import { telegramDeliveryUseCase } from "../../src/application/telegram-delivery-use-case.ts";
import { config } from "../../src/config.ts";
import { dispatchCommand } from "../../src/presentation/telegram-webhook-router.ts";

declare const EdgeRuntime: { waitUntil(task: Promise<void>): void };

async function handleTelegramWebhook(request: Request): Promise<Response> {
  if (request.method !== "POST") {
    return new Response(null, { status: 405, headers: { Allow: "POST" } });
  }

  const authorization = telegramDeliveryUseCase.authorizeWebhook(
    request.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? undefined,
  );
  if (authorization === "unavailable" || !config.telegramToken?.trim()) {
    return Response.json({ message: "Webhook unavailable" }, { status: 503 });
  }
  if (authorization === "forbidden") {
    return Response.json({ message: "Forbidden" }, { status: 403 });
  }

  const update = await request.json().catch(() => null);
  if (!Number.isSafeInteger(update?.update_id)) {
    return Response.json({ error: "Invalid Telegram update" }, { status: 400 });
  }

  const message = update.message;
  if (Number.isSafeInteger(message?.chat?.id) && typeof message.text === "string") {
    const task = dispatchCommand(message).catch((error) => {
      console.error(`Не удалось ответить на апдейт ${update.update_id}`, error.message);
    });
    if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(task);
    else await task;
  }

  return Response.json({ ok: true });
}

export default {
  fetch: withSupabase({ auth: "none", cors: "disabled" }, handleTelegramWebhook),
};
