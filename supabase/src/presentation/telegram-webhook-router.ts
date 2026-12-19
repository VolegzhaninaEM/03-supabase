import { convertUseCase } from "../application/convert-use-case.ts";
import { dogUseCase } from "../application/dog-use-case.ts";
import { jokeUseCase } from "../application/joke-use-case.ts";
import { startUseCase } from "../application/start-use-case.ts";
import { unknownCommandUseCase } from "../application/unknown-command-use-case.ts";
import { weatherUseCase } from "../application/weather-use-case.ts";
import { commandsWithExamples } from "./bot-command-menu.ts";

type TelegramMessage = {
  chat: { id: number | string; type?: string };
  text?: string;
  from?: { first_name?: string };
};

const commandPattern = /^\/(?<name>\w+)(?:@\w+)?(?:\s+(?<args>.*))?$/s;
const decimalAmount = /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/;

function parseConvertArgs(args: string) {
  const [amountText, from, to, ...extraArgs] = args.split(/\s+/);
  const amount = decimalAmount.test(amountText) ? Number(amountText.replace(",", ".")) : undefined;
  return { amount, from, to, hasExtraArgs: extraArgs.length > 0 };
}

export async function dispatchCommand(message: TelegramMessage): Promise<void> {
  const chatId = message.chat.id;
  const text = typeof message.text === "string" ? message.text.trim() : "";
  const command = commandPattern.exec(text === "/" ? "/start" : text)?.groups;
  const args = command?.args?.replace(/\s+/g, " ") ?? "";
  const name = command?.name.toLowerCase();
  const example = args === "" && message.chat.type === "private"
    ? commandsWithExamples.find(({ command }) => command === name)?.example
    : undefined;
  const draft = example ? { label: "Заполнить команду", text: example } : undefined;

  switch (name) {
    case "start":
      return await startUseCase.execute({ chatId, firstName: message.from?.first_name });
    case "weather":
      return await weatherUseCase.execute({ chatId, city: args, draft });
    case "convert":
      return await convertUseCase.execute({
        chatId,
        draft,
        ...parseConvertArgs(args),
      });
    case "joke": {
      const [category, extraArg] = args.split(" ");
      return await jokeUseCase.execute({ chatId, category, hasExtraArgs: extraArg !== undefined, draft });
    }
    case "dog":
      return await dogUseCase.execute({ chatId });
    default:
      return await unknownCommandUseCase.execute({ chatId });
  }
}
