import { config } from "../config.ts";

export const CITY_NOT_FOUND = "CITY_NOT_FOUND";
const CITY_NOT_FOUND_CODE = 1006;
const errorDetails = new Map([
  [1002, "API key is missing or invalid"],
  [1003, "location query is missing"],
  [1005, "request URL is invalid"],
  [CITY_NOT_FOUND_CODE, "no location matches the query"],
  [2006, "API key is invalid"],
  [2007, "monthly request quota exceeded"],
  [2008, "API key is disabled"],
  [2009, "API key has no access to this resource"],
  [2010, "API key restrictions block this request"],
  [2011, "API key reached its monthly request cap"],
  [2012, "request rate limit exceeded"],
  [9999, "internal WeatherAPI error"],
]);

function responseError(status: number, code: string, detail: string, providerCode?: number) {
  const providerDetail = providerCode === undefined ? "" : ` (WeatherAPI code ${providerCode})`;
  return Object.assign(new Error(`WeatherAPI responded with HTTP ${status}${providerDetail}: ${detail}`), {
    status,
    code,
    providerCode,
  });
}

function validateFields(
  fields: Record<string, unknown>,
  isValid: (value: unknown) => boolean,
  expected: string,
  status: number,
) {
  const invalidFields = Object.keys(fields).filter((field) => !isValid(fields[field]));
  if (invalidFields.length) {
    throw responseError(status, "INVALID_RESPONSE", `expected ${expected} in ${invalidFields.join(", ")}`);
  }
}

export type CurrentWeather = {
  name: string;
  country: string;
  localTime: string;
  condition: string;
  temperature: number;
  feelsLike: number;
  windSpeed: number;
  humidity: number;
};

export const weatherApiClient = {
  async getCurrentWeather(city: string): Promise<CurrentWeather> {
    if (!config.weatherApiKey) {
      throw Object.assign(new Error("WeatherAPI is unconfigured: WEATHER_API_KEY is missing"), {
        code: "MISSING_API_KEY",
      });
    }

    const url = new URL("https://api.weatherapi.com/v1/current.json");
    url.search = new URLSearchParams({ key: config.weatherApiKey, q: city, lang: "ru" }).toString();
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) }).catch((error) => {
      const timedOut = error.name === "TimeoutError";
      throw Object.assign(
        new Error(timedOut ? "WeatherAPI request timed out" : "WeatherAPI network request failed"),
        {
          code: timedOut ? "TIMEOUT" : "NETWORK_ERROR",
        },
      );
    });
    const data = await response.json().catch((error) => {
      if (error.name === "AbortError" || error.name === "TimeoutError") {
        throw responseError(response.status, "TIMEOUT", "timed out while reading the response body");
      }
      if (error.name !== "SyntaxError") {
        throw responseError(response.status, "RESPONSE_READ_ERROR", "unable to read the response body");
      }
      const code = response.ok ? "INVALID_RESPONSE" : "HTTP_ERROR";
      throw responseError(response.status, code, "expected a JSON response body");
    });

    if (!response.ok) {
      const providerCode = Number.isInteger(data?.error?.code) ? data.error.code : undefined;
      const code = providerCode === CITY_NOT_FOUND_CODE ? CITY_NOT_FOUND : "HTTP_ERROR";
      const detail = errorDetails.get(providerCode) ?? "current weather request failed";
      throw responseError(response.status, code, detail, providerCode);
    }

    const { name, country, localtime: localTime } = data?.location ?? {};
    const { condition, temp_c: temperature, feelslike_c: feelsLike, wind_kph: windSpeed, humidity } =
      data?.current ?? {};
    validateFields(
      {
        "location.name": name,
        "location.country": country,
        "location.localtime": localTime,
        "current.condition.text": condition?.text,
      },
      (value) => typeof value === "string" && value.trim().length > 0,
      "non-empty text",
      response.status,
    );
    validateFields(
      {
        "current.temp_c": temperature,
        "current.feelslike_c": feelsLike,
        "current.wind_kph": windSpeed,
        "current.humidity": humidity,
      },
      Number.isFinite,
      "finite numbers",
      response.status,
    );

    return {
      name,
      country,
      localTime,
      condition: condition.text,
      temperature,
      feelsLike,
      windSpeed,
      humidity,
    };
  },
};
