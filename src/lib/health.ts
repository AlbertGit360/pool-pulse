// Pool health score: 0–100, a weighted sum of simple, explainable parts.
// Everything comes from CoinGecko onchain data. The formula is shown on the pool page.

import type { Candle, PoolRow, TokenInfo } from "./types";

export interface HealthPart {
  key: string;
  label: string;
  weight: number; // weights add up to 100
  score: number | null; // 0–100, null = no data (its weight is spread over the others)
  value: string; // the measured number, human-readable
  why: string;
}

export interface Health {
  score: number;
  grade: "Healthy" | "Fair" | "Risky" | "Dangerous";
  parts: HealthPart[];
  feeAprPct: number;
  volatilityPct: number | null;
  ageDays: number | null;
  /** Numbers that cannot be right for a real pool (fake liquidity, wash trading). Such pools score at most 10. */
  suspicious: string[];
  /** Context worth a badge: very new pool, extreme fee APR estimate. */
  badges: ("new" | "extreme-apr")[];
}

/** Checks for numbers a real, organically traded pool cannot have. */
export function suspicionOf(p: PoolRow): string[] {
  const out: string[] = [];
  const tr = p.tx24.traders;
  const turnover = p.liquidityUsd > 0 ? p.volume.h24 / p.liquidityUsd : 0;
  if (p.fdvUsd && p.fdvUsd > 0 && p.liquidityUsd > p.fdvUsd * 1.5)
    out.push(`liquidity (${usd(p.liquidityUsd)}) is larger than the token's whole FDV (${usd(p.fdvUsd)})`);
  if (p.liquidityUsd > 1e9 && tr < 500) out.push(`${usd(p.liquidityUsd)} of liquidity but only ${tr} traders a day`);
  if (p.volume.h24 > 1e6 && tr > 0 && p.volume.h24 / tr > 250_000)
    out.push(`${usd(p.volume.h24)} of volume from ${tr} wallets, about ${usd(p.volume.h24 / tr)} each`);
  if (turnover > 200) out.push(`volume is ${turnover.toFixed(0)}× its liquidity in a day`);
  return out;
}

const clamp = (x: number) => Math.max(0, Math.min(100, x));
/** Maps value to 0–100 on a log scale between lo (0) and hi (100). */
const logScore = (v: number, lo: number, hi: number) =>
  v <= 0 ? 0 : clamp(((Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) * 100);

const usd = (x: number) =>
  x >= 1e12 ? `$${(x / 1e12).toFixed(2)}T` : x >= 1e9 ? `$${(x / 1e9).toFixed(2)}B` : x >= 1e6 ? `$${(x / 1e6).toFixed(2)}M` : x >= 1e3 ? `$${(x / 1e3).toFixed(1)}K` : `$${x.toFixed(0)}`;

/** Std. dev. of hourly log returns over the last `hours`, as a daily % (×√24). */
export function dailyVolatility(candles: Candle[], hours = 168): number | null {
  const c = candles.slice(-hours - 1).map((x) => x[4]).filter((x) => x > 0);
  if (c.length < 24) return null;
  const r = c.slice(1).map((x, i) => Math.log(x / c[i]));
  const m = r.reduce((s, x) => s + x, 0) / r.length;
  const sd = Math.sqrt(r.reduce((s, x) => s + (x - m) ** 2, 0) / (r.length - 1));
  return sd * Math.sqrt(24) * 100;
}

/** Estimated LP fee APR from 24h volume: volume × fee tier × 365 / liquidity. */
export const feeApr = (p: PoolRow, feeTierPct: number) =>
  p.liquidityUsd > 0 ? ((p.volume.h24 * (feeTierPct / 100) * 365) / p.liquidityUsd) * 100 : 0;

export function poolHealth(p: PoolRow, candles: Candle[], token: TokenInfo | null, feeTierPct = 0.25, now = Date.now()): Health {
  const turnover = p.liquidityUsd > 0 ? p.volume.h24 / p.liquidityUsd : 0;
  const vol = dailyVolatility(candles);
  const ageDays = p.createdAt ? (now - Date.parse(p.createdAt)) / 86400e3 : null;
  const tr = p.tx24;
  const side = tr.buyers + tr.sellers > 0 ? tr.buyers / (tr.buyers + tr.sellers) : null;

  // Turnover: 0.1–3× a day is a working pool. Very low = idle liquidity; very high vs liquidity = thin pool / wash risk.
  let turnoverScore: number;
  if (turnover <= 0) turnoverScore = 0;
  else if (turnover < 0.1) turnoverScore = logScore(turnover, 0.005, 0.1);
  else if (turnover <= 3) turnoverScore = 100;
  else turnoverScore = clamp(100 - logScore(turnover, 3, 50));

  // Token safety: authorities, holder concentration, CoinGecko GT score.
  let safety: number | null = null;
  let safetyValue = "no token data";
  if (token) {
    let s = 100;
    const flags: string[] = [];
    if (token.mintAuthority && token.mintAuthority !== "no") {
      s -= 35;
      flags.push("mint authority on");
    }
    if (token.freezeAuthority && token.freezeAuthority !== "no") {
      s -= 35;
      flags.push("freeze authority on");
    }
    if (token.top10Pct !== null && token.top10Pct > 50) {
      s -= Math.min(30, (token.top10Pct - 50) * 0.75);
      flags.push(`top 10 hold ${token.top10Pct.toFixed(0)}%`);
    }
    if (token.gtScore !== null) s = s * 0.7 + token.gtScore * 0.3;
    safety = clamp(s);
    safetyValue = flags.length ? flags.join(", ") : `no red flags${token.gtScore !== null ? `, GT score ${token.gtScore.toFixed(0)}` : ""}`;
  }

  const parts: HealthPart[] = [
    {
      key: "liquidity",
      label: "Liquidity depth",
      weight: 25,
      score: logScore(p.liquidityUsd, 10_000, 10_000_000),
      value: usd(p.liquidityUsd),
      why: "Deeper pools move less on each trade and are harder to drain. $10K scores 0, $10M scores 100 (log scale).",
    },
    {
      key: "turnover",
      label: "Turnover",
      weight: 15,
      score: turnoverScore,
      value: `${turnover.toFixed(2)}× liquidity per day`,
      why: "24h volume ÷ liquidity. 0.1–3× is a pool that earns fees; far below is idle, far above suggests a thin or wash-traded pool.",
    },
    {
      key: "traders",
      label: "Real activity",
      weight: 15,
      score: logScore(tr.traders, 20, 20_000),
      value: `${tr.traders.toLocaleString("en-US")} unique traders / 24h`,
      why: "Many different wallets trading is harder to fake than volume. 20 scores 0, 20K scores 100.",
    },
    {
      key: "balance",
      label: "Buyer / seller balance",
      weight: 10,
      score: side === null ? null : clamp(100 - Math.abs(side - 0.5) * 250),
      value: side === null ? "no trades" : `${(side * 100).toFixed(0)}% buyers`,
      why: "A one-sided crowd (everyone buying or everyone exiting) is unstable. 50/50 scores 100, 90/10 scores 0.",
    },
    {
      key: "volatility",
      label: "Price stability",
      weight: 10,
      score: vol === null ? null : clamp(100 - logScore(vol, 2, 40)),
      value: vol === null ? "not enough candles" : `${vol.toFixed(1)}% daily volatility (7d)`,
      why: "Volatility drives impermanent loss for LPs. 2% a day or less scores 100, 40% or more scores 0.",
    },
    {
      key: "age",
      label: "Pool age",
      weight: 10,
      score: ageDays === null ? null : logScore(ageDays * 24, 24, 24 * 180),
      value: ageDays === null ? "unknown" : ageDays < 2 ? `${(ageDays * 24).toFixed(0)} hours` : `${ageDays.toFixed(0)} days`,
      why: "Older pools have survived more. 1 day scores 0, 6 months scores 100.",
    },
    {
      key: "safety",
      label: "Token safety",
      weight: 15,
      score: safety,
      value: safetyValue,
      why: "Mint or freeze authority still on, high top-10 holder share and a low CoinGecko GT score all lower this.",
    },
  ];

  const known = parts.filter((x) => x.score !== null);
  const w = known.reduce((s, x) => s + x.weight, 0);
  let score = w ? known.reduce((s, x) => s + (x.score as number) * x.weight, 0) / w : 0;
  // A pool nobody trades is not healthy however deep it looks: its liquidity may be stale or fake.
  if (tr.traders < 20 || turnover < 0.005) score = Math.min(score, 30);
  // Impossible numbers: whatever the parts say, this pool's data cannot be trusted.
  const suspicious = suspicionOf(p);
  if (suspicious.length) score = Math.min(score, 10);
  const grade = score >= 70 ? "Healthy" : score >= 50 ? "Fair" : score >= 30 ? "Risky" : "Dangerous";

  const apr = feeApr(p, feeTierPct);
  const badges: Health["badges"] = [];
  if (ageDays !== null && ageDays < 2) badges.push("new");
  if (apr > 1000) badges.push("extreme-apr");
  return { score, grade, parts, feeAprPct: apr, volatilityPct: vol, ageDays, suspicious, badges };
}

/** The numbers a note freezes: compact, so it fits in a Solana memo. */
export interface Snapshot {
  t: number; // unix seconds
  price: number;
  liq: number;
  vol24: number;
  traders: number;
  score: number;
  apr: number;
}

export function snapshotOf(p: PoolRow, h: Health, now = Date.now()): Snapshot {
  return {
    t: Math.floor(now / 1000),
    price: Number(p.priceUsd.toPrecision(6)),
    liq: Math.round(p.liquidityUsd),
    vol24: Math.round(p.volume.h24),
    traders: p.tx24.traders,
    score: Math.round(h.score),
    apr: Math.round(h.feeAprPct * 10) / 10,
  };
}
