import type { Joke } from "../adapters/joke-api-client.ts";

const example = "/joke programming";
const formatHint = `Формат: /joke или /joke <категория>\nНапример: ${example}`;
const maxCategoryPreviewLength = 100;

export const jokePresenter = {
  joke(joke: Joke): string {
    return joke.type === "single" ? `😄 ${joke.text}` : `😄 ${joke.setup}\n\n${joke.delivery}`;
  },

  badFormat(): string {
    return `🤔 Не понял запрос.\n${formatHint}`;
  },

  unknownCategory(category: string, categories: readonly string[]): string {
    const preview = category.length > maxCategoryPreviewLength
      ? `${category.slice(0, maxCategoryPreviewLength).toWellFormed()}…`
      : category;
    return `❌ Не знаю категорию «${preview}».\nДоступные темы: ${categories.join(", ")}.\n${formatHint}`;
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
