import type { CommandContext } from "../telegram-types.ts";
import { dogApiClient } from "../adapters/dog-api-client.ts";
import { dogPresenter } from "../presentation/dog-presenter.ts";
import { telegramDeliveryUseCase } from "./telegram-delivery-use-case.ts";

export const dogUseCase = {
  async execute({ chatId }: CommandContext) {
    let photo;
    try {
      photo = await dogApiClient.getRandomImage();
    } catch (error) {
      console.error(
        "Не удалось получить фото от Dog CEO:",
        error instanceof Error ? error.message : String(error),
      );
      return telegramDeliveryUseCase.sendReply({ chatId, reply: dogPresenter.unavailable() });
    }

    try {
      await telegramDeliveryUseCase.sendReply({ chatId, reply: { photo } });
    } catch (error) {
      console.error(
        "Не удалось отправить фото в Telegram:",
        error instanceof Error ? error.message : String(error),
      );
      return telegramDeliveryUseCase.sendReply({ chatId, reply: dogPresenter.photoNotSent() });
    }
  },
};
