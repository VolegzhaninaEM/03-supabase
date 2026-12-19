const randomImageUrl = "https://dog.ceo/api/breeds/image/random";
const requestTimeoutMs = 8_000;

export const dogApiClient = {
  async getRandomImage(): Promise<string> {
    const response = await fetch(randomImageUrl, { signal: AbortSignal.timeout(requestTimeoutMs) });
    if (!response.ok) throw new Error(`Dog CEO returned HTTP ${response.status}`);

    const { message, status } = await response.json();
    if (status !== "success" || typeof message !== "string") {
      throw new Error("Dog CEO did not return an image");
    }

    const imageUrl = new URL(message);
    if (imageUrl.protocol !== "https:") throw new Error("Dog CEO returned an invalid image URL");

    return imageUrl.href;
  },
};
