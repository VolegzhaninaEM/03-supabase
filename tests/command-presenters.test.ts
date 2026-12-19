import { equal, match } from "node:assert/strict";
import { jokePresenter } from "../supabase/src/presentation/joke-presenter.ts";
import { weatherPresenter } from "../supabase/src/presentation/weather-presenter.ts";

Deno.test("unknown city at the preview limit retains the full name", () => {
  const city = "я".repeat(100);
  equal(
    weatherPresenter.cityNotFound(city),
    `❌ Не нашёл город «${city}».\nФормат: /weather <город>\nНапример: /weather Минск`,
  );
});

Deno.test("a maximum-length weather command leaves room for the format hint", () => {
  const city = "я".repeat(4096 - "/weather ".length);
  const reply = weatherPresenter.cityNotFound(city);
  match(
    reply,
    /^❌ Не нашёл город «я{100}…»\.\nФормат: \/weather <город>\nНапример: \/weather Минск$/,
  );
});

Deno.test("city and category previews keep emoji intact at the boundary", () => {
  const prefix = "a".repeat(99);
  const value = prefix + "😀abc";
  for (
    const reply of [
      weatherPresenter.cityNotFound(value),
      jokePresenter.unknownCategory(value, ["pun"]),
    ]
  ) {
    equal(reply.split("«")[1].split("»")[0], prefix + "…");
  }
  match(
    jokePresenter.unknownCategory("a".repeat(98) + "😀x", ["pun"]),
    /«a{98}😀…»/,
  );
});
