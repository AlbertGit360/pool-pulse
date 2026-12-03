import "server-only";
import { getPool, hourlyCandles, tokenInfo } from "./pools";
import { poolHealth, snapshotOf, type Health, type Snapshot } from "./health";
import type { Candle, PoolRow, TokenInfo } from "./types";

export interface Analysis {
  pool: PoolRow;
  candles: Candle[];
  token: TokenInfo | null;
  health: Health;
  snapshot: Snapshot;
}

export async function analyzeRow(pool: PoolRow): Promise<Omit<Analysis, "candles"> & { candles: Candle[] }> {
  const [candles, token] = await Promise.all([hourlyCandles(pool.address).catch(() => []), tokenInfo(pool.baseAddress)]);
  const health = poolHealth(pool, candles, token);
  return { pool, candles, token, health, snapshot: snapshotOf(pool, health) };
}

export async function analyze(address: string): Promise<Analysis> {
  return analyzeRow(await getPool(address));
}

export const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
