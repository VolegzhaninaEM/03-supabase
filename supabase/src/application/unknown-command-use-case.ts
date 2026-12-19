import type { CommandContext } from "../telegram-types.ts";
import { unknownCommandPresenter } from "../presentation/unknown-command-presenter.ts";
import { telegramDeliveryUseCase } from "./telegram-delivery-use-case.ts";

export const unknownCommandUseCase = {
  execute({ chatId }: CommandContext) {
    const reply = unknownCommandPresenter.hint();
    return telegramDeliveryUseCase.sendReply({ chatId, reply });
  },
};
