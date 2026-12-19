import type { CommandContext } from "../telegram-types.ts";
import { CITY_NOT_FOUND, weatherApiClient } from "../adapters/weather-api-client.ts";
import { weatherPresenter } from "../presentation/weather-presenter.ts";
import { telegramDeliveryUseCase } from "./telegram-delivery-use-case.ts";

export const weatherUseCase = {
  async execute({ chatId, city, draft }: CommandContext & { city: string }) {
    const reply = await getWeatherReply(city);
    await telegramDeliveryUseCase.sendReply({ chatId, reply, draft });
  },
};

async function getWeatherReply(city: string) {
  if (!city) return weatherPresenter.missingCity();

  let weather;
  try {
    weather = await weatherApiClient.getCurrentWeather(city);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === CITY_NOT_FOUND) {
      return weatherPresenter.cityNotFound(city);
    }

    console.error(error instanceof Error ? error.message : String(error));
    return weatherPresenter.unavailable();
  }

  return weatherPresenter.currentWeather(weather);
}
