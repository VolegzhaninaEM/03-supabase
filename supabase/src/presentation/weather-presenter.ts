import type { CurrentWeather } from "../adapters/weather-api-client.ts";

const example = "/weather Минск";
const usage = `Формат: /weather <город>\nНапример: ${example}`;

export const weatherPresenter = {
  missingCity(): string {
    return `🤔 Не указан город.\n${usage}`;
  },

  cityNotFound(city: string): string {
    return `❌ Не нашёл город «${city}».\n${usage}`;
  },

  unavailable(): string {
    return "⚠️ Сервис погоды сейчас недоступен, попробуй позже.";
  },

  currentWeather(weather: CurrentWeather): string {
    const { name, country, localTime, condition, temperature, feelsLike, windSpeed, humidity } = weather;
    return [
      `🌤 ${name}, ${country} (${localTime})`,
      `${condition}, ${temperature}°C (ощущается как ${feelsLike}°C)`,
      `Ветер ${windSpeed} км/ч, влажность ${humidity}%`,
    ].join("\n");
  },
};
