import { Buffer } from "node:buffer";
import type { BotCommand, OutgoingReply } from "../telegram-types.ts";
import { timingSafeEqual } from "node:crypto";
import { config } from "../config.ts";
import { telegramApiClient, validWebhookSecret } from "../adapters/telegram-api-client.ts";

const expectedSecret = Buffer.from(config.telegramWebhookSecret ?? "");

export const telegramDeliveryUseCase = {
  register(webhookUrl: string, commands: readonly BotCommand[]) {
    return Promise.all([
      telegramApiClient.setWebhook(webhookUrl),
      telegramApiClient.setMyCommands(commands),
    ]);
  },

  authorizeWebhook(secret?: string) {
    if (!validWebhookSecret) return "unavailable";

    const received = Buffer.from(secret ?? "");
    const authorized = received.length === expectedSecret.length && timingSafeEqual(received, expectedSecret);
    return authorized ? "authorized" : "forbidden";
  },

  sendReply({ chatId, reply, draft }: OutgoingReply) {
    return telegramApiClient.sendReply({ chatId, reply, draft });
  },
};
