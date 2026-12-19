import { commandsWithExamples } from "./bot-command-menu.ts";

export const unknownCommandPresenter = {
  hint(): string {
    const commandHelp = commandsWithExamples
      .map(({ command, parameters, description, example }) =>
        parameters
          ? `/${command} ${parameters} - ${description}, например ${example}`
          : `/${command} - ${description}`
      )
      .join("\n");
    return `Рад буду помочь, выбери команду:\n${commandHelp}`;
  },
};
