"use client";

import { useState } from "react";

const TIERS = [0.01, 0.05, 0.25, 0.3, 1, 2];

/** Fee APR estimate with a user-chosen fee tier (CoinGecko does not report pool fee tiers). */
export function FeeApr({ volume24h, liquidity }: { volume24h: number; liquidity: number }) {
  const [tier, setTier] = useState(0.25);
  const apr = liquidity > 0 ? ((volume24h * (tier / 100) * 365) / liquidity) * 100 : 0;
  return (
    <div className="space-y-1">
      <div className="text-xs opacity-60">Est. fee APR</div>
      <div className="font-mono text-2xl">{apr > 99999 ? ">99999" : apr.toFixed(0)}%</div>
      <div className="flex flex-wrap gap-1">
        {TIERS.map((t) => (
          <button key={t} onClick={() => setTier(t)} className={`rounded px-1.5 py-0.5 text-xs ${t === tier ? "bg-teal-500 text-black" : "bg-white/5"}`}>
            {t}%
          </button>
        ))}
      </div>
      <div className="text-xs opacity-50">24h volume × fee tier × 365 ÷ liquidity. Before impermanent loss.</div>
    </div>
  );
}
