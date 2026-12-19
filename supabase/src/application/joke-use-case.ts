import type { CommandContext } from "../telegram-types.ts";
import { JOKE_NOT_FOUND, jokeApiClient } from "../adapters/joke-api-client.ts";
import { jokePresenter } from "../presentation/joke-presenter.ts";
import { telegramDeliveryUseCase } from "./telegram-delivery-use-case.ts";

const categories = ["misc", "programming", "dark", "pun", "spooky", "christmas"];

async function getJokeReply(category: string, hasExtraArgs: boolean) {
  if (hasExtraArgs) return jokePresenter.badFormat();

  const topic = category.toLowerCase();
  const anyCategory = topic === "" || topic === "any";
  if (!anyCategory && !categories.includes(topic)) {
    return jokePresenter.unknownCategory(category, categories);
  }

  let joke;
  try {
    joke = await jokeApiClient.getRandomJoke(anyCategory ? "Any" : topic);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === JOKE_NOT_FOUND) {
      return anyCategory ? jokePresenter.noJoke() : jokePresenter.noJokeInCategory(category);
    }
    console.error(error instanceof Error ? error.message : String(error));
    return jokePresenter.unavailable();
  }
  return jokePresenter.joke(joke);
}

export const jokeUseCase = {
  async execute(
    { chatId, category = "", hasExtraArgs, draft }: CommandContext & {
      category?: string;
      hasExtraArgs: boolean;
    },
  ) {
    const reply = await getJokeReply(category, hasExtraArgs);
    return telegramDeliveryUseCase.sendReply({ chatId, reply, draft });
  },
};
