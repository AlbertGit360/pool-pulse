import "server-only";
import { cacheLife } from "next/cache";
import { cg } from "./coingecko";
import type { Candle, PoolRow, TokenInfo, TradeRow } from "./types";

interface JPool {
  attributes: Record<string, unknown> & { address: string; name: string };
  relationships?: Record<string, { data?: { id: string } }>;
}
interface JInc {
  id: string;
  type: string;
  attributes: Record<string, unknown>;
}
type Bucket = Record<string, unknown>;

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
};
const str = (v: unknown) => (typeof v === "string" ? v : null);
const httpsUrl = (v: unknown) => (typeof v === "string" && v.startsWith("https://") ? v : null);

function toRow(p: JPool, inc: JInc[] = []): PoolRow {
  const a = p.attributes;
  const rel = (k: string) => p.relationships?.[k]?.data?.id ?? "";
  const get = (k: string) => inc.find((x) => x.id === rel(k))?.attributes ?? {};
  const base = get("base_token");
  const quote = get("quote_token");
  const tx = (a.transactions ?? {}) as Record<string, Bucket>;
  const vol = (a.volume_usd ?? {}) as Bucket;
  const chg = (a.price_change_percentage ?? {}) as Bucket;
  const h24 = tx.h24 ?? {};
  return {
    address: a.address,
    name: a.name,
    dexId: rel("dex"),
    dexName: str(get("dex").name) ?? rel("dex"),
    baseAddress: rel("base_token").replace(/^solana_/, ""),
    baseSymbol: str(base.symbol) ?? a.name.split(" / ")[0],
    baseImage: httpsUrl(base.image_url),
    quoteSymbol: str(quote.symbol) ?? a.name.split(" / ")[1] ?? "",
    quoteAddress: rel("quote_token").replace(/^solana_/, ""),
    quotePriceUsd: n(a.quote_token_price_usd),
    basePriceInQuote: n(a.base_token_price_quote_token),
    priceUsd: n(a.base_token_price_usd) ?? 0,
    liquidityUsd: n(a.reserve_in_usd) ?? 0,
    fdvUsd: n(a.fdv_usd),
    marketCapUsd: n(a.market_cap_usd),
    createdAt: str(a.pool_created_at),
    volume: { h1: n(vol.h1) ?? 0, h6: n(vol.h6) ?? 0, h24: n(vol.h24) ?? 0 },
    change: { h1: n(chg.h1), h6: n(chg.h6), h24: n(chg.h24) },
    tx24: {
      buys: n(h24.buys) ?? 0,
      sells: n(h24.sells) ?? 0,
      buyers: n(h24.buyers) ?? 0,
      sellers: n(h24.sellers) ?? 0,
      traders: n(h24.unique_traders) ?? 0,
    },
  };
}

export interface PoolFilter {
  sort: string;
  dex?: string;
  minLiquidity?: number;
  minVolume?: number;
  maxAgeHours?: number;
  minAgeHours?: number;
  goodScore?: boolean;
  stocks?: boolean;
  page?: number;
}

export const SORTS: Record<string, string> = {
  h24_volume_usd_desc: "Volume 24h",
  reserve_in_usd_desc: "Liquidity",
  h24_tx_count_desc: "Transactions 24h",
  h6_trending: "Trending",
  pool_created_at_desc: "Newest",
  h24_price_change_percentage_desc: "Top gainers 24h",
};

/** Solana pools from the CoinGecko onchain megafilter. */
export async function searchPools(f: PoolFilter): Promise<PoolRow[]> {
  "use cache";
  cacheLife("minutes");
  const r = await cg<{ data: JPool[]; included?: JInc[] }>("/onchain/pools/megafilter", {
    networks: "solana",
    dexes: f.dex || undefined,
    sort: SORTS[f.sort] ? f.sort : "h24_volume_usd_desc",
    reserve_in_usd_min: f.minLiquidity || undefined,
    h24_volume_usd_min: f.minVolume || undefined,
    pool_created_hour_max: f.maxAgeHours || undefined,
    pool_created_hour_min: f.minAgeHours || undefined,
    checks: f.goodScore ? "good_gt_score" : undefined,
    quote_token_preset: f.stocks ? "rwa_stock" : undefined,
    include: "base_token,quote_token,dex",
    page: f.page ?? 1,
  });
  return r.data.map((p) => toRow(p, r.included));
}

/** Solana pools matching a ticker, token name or address (CoinGecko onchain search), deepest first. */
export async function findPools(query: string): Promise<PoolRow[]> {
  "use cache";
  cacheLife("minutes");
  const r = await cg<{ data: JPool[]; included?: JInc[] }>("/onchain/search/pools", {
    query,
    network: "solana",
    include: "base_token,quote_token,dex",
  });
  const q = query.trim().toUpperCase();
  const rank = (p: PoolRow) =>
    p.baseSymbol.toUpperCase() === q || p.baseAddress === query.trim() || p.address === query.trim()
      ? 0
      : p.name.toUpperCase().split(" / ").includes(q)
        ? 1
        : 2;
  return r.data
    .map((p) => toRow(p, r.included))
    .filter((p) => p.liquidityUsd >= 1000)
    .sort((a, b) => rank(a) - rank(b) || b.liquidityUsd - a.liquidityUsd)
    .slice(0, 20);
}

export async function getPool(address: string): Promise<PoolRow> {
  "use cache";
  cacheLife("seconds");
  const r = await cg<{ data: JPool; included?: JInc[] }>(`/onchain/networks/solana/pools/${address}`, {
    include: "base_token,quote_token,dex",
  });
  return toRow(r.data, r.included);
}

/** Hourly USD candles of the base token, oldest first (up to ~41 days). */
export async function hourlyCandles(address: string): Promise<Candle[]> {
  "use cache";
  cacheLife("minutes");
  const r = await cg<{ data?: { attributes?: { ohlcv_list?: Candle[] } } }>(
    `/onchain/networks/solana/pools/${address}/ohlcv/hour`,
    { aggregate: 1, limit: 1000, currency: "usd", token: "base" },
  );
  return (r.data?.attributes?.ohlcv_list ?? []).filter((c) => c.every(Number.isFinite)).sort((a, b) => a[0] - b[0]);
}

export async function recentTrades(address: string): Promise<TradeRow[]> {
  "use cache";
  cacheLife("seconds");
  const r = await cg<{ data: { attributes: Record<string, unknown> }[] }>(
    `/onchain/networks/solana/pools/${address}/trades`,
  );
  return r.data.slice(0, 50).map(({ attributes: t }) => ({
    time: str(t.block_timestamp) ?? "",
    kind: t.kind === "sell" ? "sell" : "buy",
    usd: n(t.volume_in_usd) ?? 0,
    priceUsd: n(t.kind === "sell" ? t.price_from_in_usd : t.price_to_in_usd) ?? 0,
    trader: str(t.tx_from_address) ?? "",
    tx: str(t.tx_hash) ?? "",
  }));
}

export async function tokenInfo(address: string): Promise<TokenInfo | null> {
  "use cache";
  cacheLife("hours");
  try {
    const r = await cg<{ data: { attributes: Record<string, unknown> } }>(`/onchain/networks/solana/tokens/${address}/info`);
    const a = r.data.attributes;
    const holders = (a.holders ?? {}) as { count?: unknown; distribution_percentage?: Record<string, unknown> };
    return {
      symbol: str(a.symbol) ?? "",
      name: str(a.name) ?? "",
      image: httpsUrl(a.image_url),
      gtScore: n(a.gt_score),
      holders: n(holders.count),
      top10Pct: n(holders.distribution_percentage?.top_10),
      mintAuthority: str(a.mint_authority),
      freezeAuthority: str(a.freeze_authority),
      website: httpsUrl((a.websites as unknown[] | undefined)?.[0]),
      twitter: str(a.twitter_handle),
      coingeckoId: str(a.coingecko_coin_id),
    };
  } catch {
    return null;
  }
}
