import "server-only";

// Server-only CoinGecko client. The API key is read from the environment on the server
// and never reaches the browser: do not import this file from a Client Component,
// and never expose the key through a NEXT_PUBLIC_ variable.

type Plan = "demo" | "pro";

const plan: Plan = process.env.COINGECKO_API_PLAN === "pro" ? "pro" : "demo";

const BASE =
  plan === "pro"
    ? "https://pro-api.coingecko.com/api/v3"
    : "https://api.coingecko.com/api/v3";

const KEY_HEADER = plan === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key";

export class CoinGeckoError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/**
 * GET a CoinGecko API path, e.g. cg("/simple/price", { ids: "solana", vs_currencies: "usd" }).
 * Responses are cached by Next.js for `revalidate` seconds to stay within rate limits.
 */
export async function cg<T>(
  path: string,
  params: Record<string, string | number | boolean | undefined> = {},
  revalidate = 60,
): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new CoinGeckoError("COINGECKO_API_KEY is not set", 500);

  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined) url.searchParams.set(k, String(v));
  }

  const res = await fetch(url, {
    headers: { accept: "application/json", [KEY_HEADER]: key },
    next: { revalidate },
  });
  if (!res.ok) {
    // Never include the request headers (they hold the key) in the error.
    throw new CoinGeckoError(`CoinGecko ${path} failed: HTTP ${res.status}`, res.status);
  }
  return (await res.json()) as T;
}
