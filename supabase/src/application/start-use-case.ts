import type { CommandContext } from "../telegram-types.ts";
import { startPresenter } from "../presentation/start-presenter.ts";
import { telegramDeliveryUseCase } from "./telegram-delivery-use-case.ts";

export const startUseCase = {
  execute({ chatId, firstName }: CommandContext & { firstName?: string }) {
    const reply = startPresenter.greeting(firstName);
    return telegramDeliveryUseCase.sendReply({ chatId, reply });
  },
};
