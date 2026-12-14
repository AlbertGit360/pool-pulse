/** [time (unix s), open, high, low, close, volume USD] */
export type Candle = [number, number, number, number, number, number];

export interface PoolRow {
  address: string;
  name: string;
  dexId: string;
  dexName: string;
  baseAddress: string;
  baseSymbol: string;
  baseImage: string | null;
  quoteSymbol: string;
  quoteAddress: string;
  quotePriceUsd: number | null;
  /** Price of the base token in quote tokens. */
  basePriceInQuote: number | null;
  priceUsd: number;
  liquidityUsd: number;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  createdAt: string | null;
  volume: { h1: number; h6: number; h24: number };
  change: { h1: number | null; h6: number | null; h24: number | null };
  tx24: { buys: number; sells: number; buyers: number; sellers: number; traders: number };
}

export interface TradeRow {
  time: string;
  kind: "buy" | "sell";
  usd: number;
  priceUsd: number;
  trader: string;
  tx: string;
}

export interface TokenInfo {
  symbol: string;
  name: string;
  image: string | null;
  gtScore: number | null;
  holders: number | null;
  top10Pct: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  website: string | null;
  twitter: string | null;
  coingeckoId: string | null;
}
