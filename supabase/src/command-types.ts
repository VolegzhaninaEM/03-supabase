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

export type Joke =
  | { type: "single"; text: string }
  | { type: "twopart"; setup: string; delivery: string };
