import type { CommandContext } from "../telegram-types.ts";
import { frankfurterApiClient, UNKNOWN_CURRENCY } from "../adapters/frankfurter-api-client.ts";
import { convertPresenter } from "../presentation/convert-presenter.ts";
import { telegramDeliveryUseCase } from "./telegram-delivery-use-case.ts";

type ConversionArgs = { amount?: number; from?: string; to?: string; hasExtraArgs: boolean };

const currencyCode = /^[A-Za-z]{3}$/;

export const convertUseCase = {
  async execute({ chatId, amount, from, to, hasExtraArgs, draft }: CommandContext & ConversionArgs) {
    const reply = await getConversionReply({ amount, from, to, hasExtraArgs });
    await telegramDeliveryUseCase.sendReply({ chatId, reply, draft });
  },
};

async function getConversionReply({ amount, from, to, hasExtraArgs }: ConversionArgs) {
  if (
    typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0 ||
    typeof from !== "string" || !currencyCode.test(from) ||
    typeof to !== "string" || !currencyCode.test(to) || hasExtraArgs
  ) {
    return convertPresenter.invalidRequest();
  }

  from = from.toUpperCase();
  to = to.toUpperCase();
  let quote;
  try {
    quote = await frankfurterApiClient.getRate(from, to);
  } catch (error) {
    if (
      error instanceof Error && "code" in error && error.code === UNKNOWN_CURRENCY &&
      "currency" in error && typeof error.currency === "string"
    ) {
      return convertPresenter.unknownCurrency(error.currency);
    }

    console.error(
      `Не удалось получить курс ${from}/${to}: ${error instanceof Error ? error.message : String(error)}`,
    );
    return convertPresenter.ratesUnavailable();
  }

  const { date, rate } = quote;
  const converted = amount * rate;
  if (!Number.isFinite(converted)) return convertPresenter.amountTooLarge();

  return convertPresenter.converted({ amount, converted, from, to, date, rate });
}
