export const UNKNOWN_CURRENCY = "UNKNOWN_CURRENCY";

function responseError(
  status: number,
  code: typeof UNKNOWN_CURRENCY | "HTTP_ERROR" | "INVALID_RESPONSE",
  detail: string,
  options?: ErrorOptions,
) {
  return Object.assign(new Error(`Frankfurter responded with HTTP ${status}: ${detail}`, options), {
    status,
    code,
  });
}

export const frankfurterApiClient = {
  async getRate(from: string, to: string): Promise<{ date: string; rate: number }> {
    const url = `https://api.frankfurter.dev/v2/rate/${from}/${to}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      const message = typeof body?.message === "string"
        // deno-lint-ignore no-control-regex -- Strip control characters from provider errors.
        ? body.message.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, 300)
        : "";
      if (response.status === 422 || response.status === 404) {
        const currency = /^invalid currency:\s*([a-z]{3})(?:\s*,\s*\1)?$/i.exec(message)?.[1]?.toUpperCase();
        if (currency === from || currency === to) {
          const error = responseError(response.status, UNKNOWN_CURRENCY, message);
          throw Object.assign(error, { currency });
        }
      }
      const detail = message || response.statusText || "the rate request failed without an error message";
      throw responseError(response.status, "HTTP_ERROR", detail);
    }

    const body = await response.json().catch((cause) => {
      throw responseError(response.status, "INVALID_RESPONSE", "expected a JSON response", { cause });
    });
    const { date, rate } = body ?? {};
    if (!Number.isFinite(rate) || rate <= 0) {
      throw responseError(
        response.status,
        "INVALID_RESPONSE",
        'expected "rate" to be a finite positive number',
      );
    }
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw responseError(response.status, "INVALID_RESPONSE", 'expected "date" in YYYY-MM-DD format');
    }

    return { date, rate };
  },
};
