import Link from "next/link";
import { Suspense } from "react";
import { searchPools, SORTS, type PoolFilter } from "@/lib/pools";
import { analyzeRow } from "@/lib/analyze";
import { age, gradeColor, pct, price, tone, usd } from "@/lib/format";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";

const DEXES: [string, string][] = [
  ["", "All DEXes"],
  ["raydium", "Raydium"],
  ["raydium-clmm", "Raydium CLMM"],
  ["orca", "Orca"],
  ["meteora", "Meteora DLMM"],
  ["meteora-damm-v2", "Meteora DAMM v2"],
  ["pumpswap", "PumpSwap"],
];

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function toFilter(sp: SP): PoolFilter {
  return {
    sort: one(sp.sort) || "h24_volume_usd_desc",
    dex: one(sp.dex) || undefined,
    minLiquidity: Number(one(sp.liq)) || undefined,
    minVolume: Number(one(sp.vol)) || undefined,
    maxAgeHours: Number(one(sp.maxage)) || undefined,
    goodScore: one(sp.good) === "1",
    stocks: one(sp.stocks) === "1",
    page: Math.max(1, Math.min(10, Number(one(sp.page)) || 1)),
  };
}

export default function Home(props: PageProps<"/">) {
  return (
    <div className="space-y-5">
      <section>
        <h1 className="text-3xl font-bold">Solana pools, health first.</h1>
        <p className="max-w-2xl opacity-75">
          Every pool gets a 0–100 health score from live CoinGecko onchain data: liquidity, real activity, turnover, price
          stability, age and token safety. Open a pool to see why, and leave a note that freezes its numbers.
        </p>
      </section>
      <Suspense fallback={<p className="opacity-60">Loading filters…</p>}>
        <Filters searchParams={props.searchParams} />
      </Suspense>
      <Suspense fallback={<p className="opacity-60">Scoring pools with CoinGecko data…</p>}>
        <PoolTable searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Filters({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const f = toFilter(sp);
  return (
    <form className="card flex flex-wrap items-end gap-3 text-sm" action="/">
      <label className="flex flex-col gap-1">
        Sort
        <select name="sort" defaultValue={f.sort} className="input">
          {Object.entries(SORTS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        DEX
        <select name="dex" defaultValue={f.dex ?? ""} className="input">
          {DEXES.map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        Min liquidity $
        <input name="liq" type="number" min={0} step={1000} defaultValue={f.minLiquidity ?? 10000} className="input w-32" />
      </label>
      <label className="flex flex-col gap-1">
        Min volume 24h $
        <input name="vol" type="number" min={0} step={1000} defaultValue={f.minVolume ?? ""} className="input w-32" />
      </label>
      <label className="flex flex-col gap-1">
        Max age (hours)
        <input name="maxage" type="number" min={0} defaultValue={f.maxAgeHours ?? ""} className="input w-28" />
      </label>
      <label className="flex items-center gap-2 pb-2">
        <input type="checkbox" name="good" value="1" defaultChecked={f.goodScore} /> GT score ≥ 75
      </label>
      <label className="flex items-center gap-2 pb-2">
        <input type="checkbox" name="stocks" value="1" defaultChecked={f.stocks} /> Tokenized stocks
      </label>
      <button className="btn">Apply</button>
    </form>
  );
}

async function PoolTable({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const f = toFilter(sp);
  if (f.minLiquidity === undefined && !one(sp.liq)) f.minLiquidity = 10000;
  let rows;
  try {
    rows = await Promise.all((await searchPools(f)).map(analyzeRow));
  } catch {
    return <p className="text-rose-400">CoinGecko did not answer. Try again in a moment.</p>;
  }
  if (!rows.length) return <p className="opacity-70">No pools match these filters.</p>;
  const qs = (page: number) => {
    const p = new URLSearchParams(Object.entries(sp).map(([k, v]) => [k, one(v)]));
    p.set("page", String(page));
    return `/?${p}`;
  };
  return (
    <div className="space-y-2">
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="text-left text-xs opacity-60">
            <tr className="[&>th]:px-3 [&>th]:py-2">
              <th>Pool</th>
              <th>Health</th>
              <th>Price</th>
              <th>24h</th>
              <th>Liquidity</th>
              <th>Volume 24h</th>
              <th>Fee APR*</th>
              <th>Traders 24h</th>
              <th>Age</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ pool: p, health: h }) => (
              <tr key={p.address} className="border-t border-white/5 hover:bg-white/[0.03] [&>td]:px-3 [&>td]:py-2">
                <td>
                  <Link href={`/pool/${p.address}`} className="flex items-center gap-2 hover:underline">
                    {p.baseImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.baseImage} alt="" className="h-6 w-6 rounded-full" />
                    ) : (
                      <span className="h-6 w-6 rounded-full bg-white/10" />
                    )}
                    <span>
                      <span className="font-medium">{p.name}</span>
                      <span className="block text-xs opacity-50">{p.dexName}</span>
                    </span>
                  </Link>
                </td>
                <td>
                  <span className={`font-mono font-semibold ${gradeColor(h.score)}`}>{h.score.toFixed(0)}</span>{" "}
                  <span className="text-xs opacity-60">{h.grade}</span>
                </td>
                <td className="font-mono">{price(p.priceUsd)}</td>
                <td className={`font-mono ${tone(p.change.h24)}`}>{pct(p.change.h24)}</td>
                <td className="font-mono">{usd(p.liquidityUsd)}</td>
                <td className="font-mono">{usd(p.volume.h24)}</td>
                <td className="font-mono">{h.feeAprPct > 9999 ? ">9999%" : `${h.feeAprPct.toFixed(0)}%`}</td>
                <td className="font-mono">{p.tx24.traders.toLocaleString("en-US")}</td>
                <td>{age(p.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between text-xs opacity-70">
        <span>*Estimated from 24h volume with a 0.25% fee tier. Change the tier on the pool page.</span>
        <span className="flex items-center gap-3">
          {f.page! > 1 && (
            <Link className="btn-ghost" href={qs(f.page! - 1)}>
              ← Prev
            </Link>
          )}
          <span>Page {f.page}</span>
          {rows.length === 20 && (
            <Link className="btn-ghost" href={qs(f.page! + 1)}>
              Next →
            </Link>
          )}
          <CoinGeckoAttribution />
        </span>
      </div>
    </div>
  );
}
