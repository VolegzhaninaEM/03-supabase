function env(name: string): string | undefined {
  return typeof Deno === "undefined" ? process.env[name] : Deno.env.get(name);
}

export const config = Object.freeze({
  telegramToken: env("TELEGRAM_BOT_TOKEN") || env("TELEGRAM_TOKEN"),
  telegramWebhookSecret: env("TELEGRAM_WEBHOOK_SECRET"),
  weatherApiKey: env("WEATHER_API_KEY"),
  publicUrl: env("PUBLIC_URL"),
});
