import "server-only";

// Server-only CoinGecko client. The API key is read from the environment on the server
// and never reaches the browser: do not import this file from a Client Component,
// and never expose the key through a NEXT_PUBLIC_ variable.
// Caching is done by the callers with "use cache" + cacheLife.

const plan = process.env.COINGECKO_API_PLAN === "pro" ? "pro" : "demo";
const BASE = plan === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
const KEY_HEADER = plan === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key";

export class CoinGeckoError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** GET a CoinGecko API path, e.g. cg("/simple/price", { ids: "solana", vs_currencies: "usd" }). */
export async function cg<T>(
  path: string,
  params: Record<string, string | number | boolean | undefined> = {},
): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new CoinGeckoError("COINGECKO_API_KEY is not set", 500);
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v));
  const res = await fetch(url, { headers: { accept: "application/json", [KEY_HEADER]: key } });
  if (!res.ok) throw new CoinGeckoError(`CoinGecko ${path} failed: HTTP ${res.status}`, res.status);
  return (await res.json()) as T;
}
