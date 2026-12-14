import Link from "next/link";
import { Suspense } from "react";
import { walletPositions, type Position } from "@/lib/positions";
import { SOLANA_ADDRESS } from "@/lib/analyze";
import { gradeColor, usd } from "@/lib/format";
import { WalletForm } from "./WalletForm";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function PositionsPage(props: PageProps<"/positions">) {
  return (
    <div className="space-y-5">
      <section>
        <h1 className="text-3xl font-bold">My LP positions</h1>
        <p className="max-w-2xl opacity-75">
          Concentrated-liquidity positions a wallet holds on Raydium CLMM and Orca Whirlpools, read straight from Solana
          mainnet. Each one is checked against its range and its pool is scored with live CoinGecko data. Read-only: no
          signature, nothing leaves your wallet.
        </p>
      </section>
      <Suspense fallback={<p className="opacity-60">Loading…</p>}>
        <Body searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Body({ searchParams }: { searchParams: Promise<SP> }) {
  const wallet = one((await searchParams).wallet).trim();
  return (
    <>
      <WalletForm initial={wallet} />
      {wallet &&
        (SOLANA_ADDRESS.test(wallet) ? (
          <Suspense key={wallet} fallback={<p className="opacity-60">Reading positions from Solana and scoring their pools…</p>}>
            <Positions wallet={wallet} />
          </Suspense>
        ) : (
          <p className="text-rose-400">That is not a Solana address.</p>
        ))}
    </>
  );
}

const num = (n: number) =>
  !Number.isFinite(n) ? "—" : n === 0 ? "0" : n >= 1000 ? n.toLocaleString("en-US", { maximumFractionDigits: 0 }) : n >= 1 ? n.toFixed(4) : n.toPrecision(4);

/** What a liquidity provider should know about this position, in a sentence or two. */
function verdict(p: Position): { tone: string; text: string } {
  if (p.empty) return { tone: "opacity-60", text: "Empty: liquidity was withdrawn, the NFT is left over." };
  const h = p.analysis?.health;
  const sus = h?.suspicious.length;
  if (!p.inRange) {
    const side = p.priceNow < p.priceLower ? `below your range: it is all ${p.symbol0} now` : `above your range: it is all ${p.symbol1} now`;
    return { tone: "text-amber-300", text: `Out of range, earning no fees. The price is ${side}.` };
  }
  const width = (p.priceNow - p.priceLower) / (p.priceUpper - p.priceLower);
  const edge = width < 0.1 ? ` Close to the lower edge (${(width * 100).toFixed(0)}% into the range).` : width > 0.9 ? ` Close to the upper edge (${(width * 100).toFixed(0)}% into the range).` : "";
  if (sus) return { tone: "text-rose-300", text: `In range, but the pool's numbers look fake: ${h!.suspicious[0]}.` };
  if (h && h.score < 30) return { tone: "text-rose-300", text: `In range, earning fees, but the pool is ${h.grade.toLowerCase()} (health ${h.score.toFixed(0)}).${edge}` };
  return { tone: "text-emerald-300", text: `In range and earning fees.${edge}` };
}

async function Positions({ wallet }: { wallet: string }) {
  let list: Position[];
  try {
    list = await walletPositions(wallet);
  } catch {
    return <p className="text-rose-400">The Solana RPC did not answer. Try again in a moment.</p>;
  }
  if (!list.length)
    return <p className="card opacity-70">No Raydium CLMM or Orca Whirlpool positions in this wallet.</p>;

  const open = list.filter((p) => !p.empty);
  const total = open.reduce((s, p) => s + (p.valueUsd ?? 0), 0);
  const inRange = open.filter((p) => p.inRange);
  const inRangeValue = inRange.reduce((s, p) => s + (p.valueUsd ?? 0), 0);
  const scored = open.filter((p) => p.analysis && p.valueUsd);
  const health = scored.length
    ? scored.reduce((s, p) => s + p.analysis!.health.score * p.valueUsd!, 0) / scored.reduce((s, p) => s + p.valueUsd!, 0)
    : null;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="card">
          <div className="text-xs opacity-60">Open positions</div>
          <div className="font-mono text-2xl">{open.length}</div>
          <div className="text-xs opacity-60">{list.length - open.length} empty</div>
        </div>
        <div className="card">
          <div className="text-xs opacity-60">Value</div>
          <div className="font-mono text-2xl">{usd(total)}</div>
          <div className="text-xs opacity-60">at CoinGecko prices</div>
        </div>
        <div className="card">
          <div className="text-xs opacity-60">In range</div>
          <div className={`font-mono text-2xl ${inRange.length === open.length ? "text-emerald-400" : "text-amber-400"}`}>
            {inRange.length} of {open.length}
          </div>
          <div className="text-xs opacity-60">{total ? `${((inRangeValue / total) * 100).toFixed(0)}% of the value earns fees` : "—"}</div>
        </div>
        <div className="card">
          <div className="text-xs opacity-60">Pool health, value-weighted</div>
          <div className={`font-mono text-2xl ${health === null ? "" : gradeColor(health)}`}>{health === null ? "—" : health.toFixed(0)}</div>
          <div className="text-xs opacity-60">of the pools your liquidity sits in</div>
        </div>
      </div>

      <div className="space-y-3">
        {list.map((p) => {
          const a = p.analysis;
          const v = verdict(p);
          const pos = Math.max(0, Math.min(1, (p.priceNow - p.priceLower) / (p.priceUpper - p.priceLower)));
          return (
            <div key={p.nft} className={`card space-y-3 ${p.empty ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-center gap-3">
                {a?.pool.baseImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.pool.baseImage} alt="" className="h-8 w-8 rounded-full" />
                )}
                <div>
                  <Link href={`/pool/${p.pool}`} className="font-semibold hover:underline">
                    {a?.pool.name ?? `${p.symbol0} / ${p.symbol1}`}
                  </Link>
                  <div className="text-xs opacity-60">
                    {p.dex === "raydium" ? "Raydium CLMM" : "Orca Whirlpool"} · position NFT{" "}
                    <a className="underline" href={`https://solscan.io/token/${p.nft}`} target="_blank" rel="noopener noreferrer">
                      {p.nft.slice(0, 4)}…{p.nft.slice(-4)}
                    </a>
                  </div>
                </div>
                <span
                  className={`badge ${p.empty ? "opacity-60" : p.inRange ? "text-emerald-300" : "text-amber-300"}`}
                >
                  {p.empty ? "empty" : p.inRange ? "in range" : "out of range"}
                </span>
                {a && (
                  <span className="ml-auto text-right">
                    <span className={`font-mono text-2xl font-bold ${gradeColor(a.health.score)}`}>{a.health.score.toFixed(0)}</span>{" "}
                    <span className={`text-sm ${gradeColor(a.health.score)}`}>{a.health.suspicious.length ? "Suspicious" : a.health.grade}</span>
                    <span className="block text-xs opacity-60">pool health</span>
                  </span>
                )}
              </div>

              {!p.empty && (
                <div className="space-y-1">
                  <div className="relative h-2 rounded bg-white/5">
                    <div className="absolute inset-y-0 left-[10%] right-[10%] rounded bg-teal-500/30" />
                    <div
                      className={`absolute -top-1 h-4 w-1 rounded ${p.inRange ? "bg-emerald-400" : "bg-amber-400"}`}
                      style={{ left: `calc(${10 + pos * 80}% - 2px)`, ...(p.priceNow < p.priceLower ? { left: "2%" } : p.priceNow > p.priceUpper ? { left: "97%" } : {}) }}
                    />
                  </div>
                  <div className="flex justify-between font-mono text-xs opacity-70">
                    <span>{num(p.priceLower)}</span>
                    <span>
                      now {num(p.priceNow)} {p.symbol1} per {p.symbol0}
                    </span>
                    <span>{num(p.priceUpper)}</span>
                  </div>
                </div>
              )}

              <div className="grid gap-2 text-sm sm:grid-cols-4">
                <div>
                  <div className="text-xs opacity-60">Value</div>
                  <div className="font-mono">{p.valueUsd === null ? "—" : usd(p.valueUsd)}</div>
                </div>
                <div>
                  <div className="text-xs opacity-60">Holds</div>
                  <div className="font-mono text-xs">
                    {num(p.amount0)} {p.symbol0}
                    <br />
                    {num(p.amount1)} {p.symbol1}
                  </div>
                </div>
                <div>
                  <div className="text-xs opacity-60">Pool fee APR (0.25% tier est.)</div>
                  <div className="font-mono">{a ? `${a.health.feeAprPct.toFixed(0)}%` : "—"}</div>
                </div>
                <div>
                  <div className="text-xs opacity-60">Pool liquidity · 24h volume</div>
                  <div className="font-mono">{a ? `${usd(a.pool.liquidityUsd)} · ${usd(a.pool.volume.h24)}` : "—"}</div>
                </div>
              </div>
              <p className={`text-sm ${v.tone}`}>{v.text}</p>
            </div>
          );
        })}
      </div>
      <p className="text-xs opacity-60">
        Value counts the tokens in the range at CoinGecko prices; unclaimed fees and rewards are not included. Meteora DLMM and
        other DEXes are on the roadmap.
      </p>
    </div>
  );
}
