import { commandsWithExamples } from "./bot-command-menu.ts";

export const startPresenter = {
  greeting(firstName?: string): string {
    const name = typeof firstName === "string" ? firstName.trim() : "";
    const greeting = name ? `👋 Привет, ${name}!` : "👋 Привет!";
    const examples = commandsWithExamples.map(({ example }) => example).join("\n");
    const capabilities = "конвертировать валюты, показывать погоду, шутить и присылать фото собак";
    return `${greeting} Я умею ${capabilities}.\nПопробуй, например:\n${examples}`;
  },
};
