import type { Joke } from "../command-types.ts";
import { previewArgument } from "./preview-argument.ts";

const example = "/joke programming";
const formatHint = `Формат: /joke или /joke <категория>\nНапример: ${example}`;

export const jokePresenter = {
  joke(joke: Joke): string {
    return joke.type === "single" ? `😄 ${joke.text}` : `😄 ${joke.setup}\n\n${joke.delivery}`;
  },

  badFormat(): string {
    return `🤔 Не понял запрос.\n${formatHint}`;
  },

  unknownCategory(category: string, categories: readonly string[]): string {
    return `❌ Не знаю категорию «${previewArgument(category)}».\nДоступные темы: ${categories.join(", ")}.\n${formatHint}`;
  },

  noJokeInCategory(category: string): string {
    return `❌ Не нашёл шуток в категории «${category}».\n${formatHint}`;
  },

  noJoke(): string {
    return "❌ Не нашёл подходящей шутки. Попробуй позже.";
  },

  unavailable(): string {
    return "⚠️ Сервис шуток сейчас недоступен, попробуй позже.";
  },
};
