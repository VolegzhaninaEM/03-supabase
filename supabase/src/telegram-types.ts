export type BotCommand = { command: string; description: string };
export type Draft = { label: string; text: string };

export type CommandContext = {
  chatId: number | string;
  draft?: Draft;
};

export type OutgoingReply = CommandContext & {
  reply: string | { photo: string };
};
