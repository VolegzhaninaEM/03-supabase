import type { BotCommand } from "../telegram-types.ts";

type CommandDefinition = BotCommand & { parameters?: string };
type CommandWithExample = CommandDefinition & { example: string };

const convertCommand = {
  command: "convert",
  parameters: "<сумма> <из валюты> <в валюту>",
  description: "конвертация",
  example: "/convert 100 USD EUR",
};
const weatherCommand = {
  command: "weather",
  parameters: "<город>",
  description: "погода сейчас",
  example: "/weather Минск",
};
const jokeCommand = {
  command: "joke",
  parameters: "[категория]",
  description: "шутка",
  example: "/joke programming",
};
const dogCommand = {
  command: "dog",
  description: "случайное фото собаки",
  example: "/dog",
};

const commandDefinitions: readonly CommandDefinition[] = [
  { command: "start", description: "Показать примеры команд" },
  weatherCommand,
  convertCommand,
  jokeCommand,
  dogCommand,
];

export const commandsWithExamples: readonly CommandWithExample[] = [
  convertCommand,
  weatherCommand,
  jokeCommand,
  dogCommand,
];

export const botCommandMenu: readonly BotCommand[] = commandDefinitions.map((
  { command, parameters, description },
) => ({
  command,
  description: parameters ? `${description} · ${parameters}` : description,
}));
