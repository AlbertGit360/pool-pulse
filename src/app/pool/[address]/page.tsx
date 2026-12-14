import { Suspense } from "react";
import { notFound } from "next/navigation";
import { analyze, SOLANA_ADDRESS } from "@/lib/analyze";
import { recentTrades } from "@/lib/pools";
import { age, gradeColor, pct, price, tone, usd } from "@/lib/format";
import { explorerAddress } from "@/lib/solana/config";
import { CandleChart } from "@/components/CandleChart";
import { FeeApr } from "@/components/FeeApr";
import { PoolNotes } from "@/components/PoolNotes";

export default function PoolPage(props: PageProps<"/pool/[address]">) {
  return (
    <Suspense fallback={<p className="opacity-60">Analyzing the pool with CoinGecko data…</p>}>
      <Pool params={props.params} />
    </Suspense>
  );
}

const solscanTx = (tx: string) => `https://solscan.io/tx/${tx}`;

async function Pool({ params }: { params: PageProps<"/pool/[address]">["params"] }) {
  const { address } = await params;
  if (!SOLANA_ADDRESS.test(address)) notFound();
  const a = await analyze(address).catch(() => null);
  if (!a) notFound();
  const { pool: p, health: h, token: t } = a;
  const trades = await recentTrades(address).catch(() => []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-4">
        {p.baseImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.baseImage} alt="" className="h-12 w-12 rounded-full" />
        )}
        <div>
          <h1 className="text-3xl font-bold">{p.name}</h1>
          <div className="text-sm opacity-70">
            {p.dexName} · pool age {age(p.createdAt)} ·{" "}
            <a className="underline" href={`https://solscan.io/account/${p.address}`} target="_blank" rel="noopener noreferrer">
              {p.address.slice(0, 6)}…{p.address.slice(-6)}
            </a>
          </div>
        </div>
        <div className="ml-auto text-right">
          <div className="font-mono text-2xl">{price(p.priceUsd)}</div>
          <div className="space-x-2 font-mono text-sm">
            <span className={tone(p.change.h1)}>1h {pct(p.change.h1)}</span>
            <span className={tone(p.change.h24)}>24h {pct(p.change.h24)}</span>
          </div>
        </div>
      </div>

      {h.suspicious.length > 0 && (
        <div className="card border-rose-500/40 bg-rose-500/5 text-sm">
          <div className="font-semibold text-rose-300">⚠ Suspicious pool: these numbers cannot be right for a real pool</div>
          <ul className="mt-1 list-disc pl-5 opacity-80">
            {h.suspicious.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <p className="mt-1 text-xs opacity-60">
            Likely fake liquidity or wash trading. The health score is capped at 10 whatever the parts below say.
          </p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-4">
        <div className="card">
          <div className="text-xs opacity-60">Health</div>
          <div className={`font-mono text-4xl font-bold ${gradeColor(h.score)}`}>{h.score.toFixed(0)}</div>
          <div className={`text-sm ${gradeColor(h.score)}`}>{h.grade}</div>
        </div>
        <div className="card">
          <div className="text-xs opacity-60">Liquidity</div>
          <div className="font-mono text-2xl">{usd(p.liquidityUsd)}</div>
          <div className="text-xs opacity-60">FDV {usd(p.fdvUsd)}</div>
        </div>
        <div className="card">
          <div className="text-xs opacity-60">Volume 24h</div>
          <div className="font-mono text-2xl">{usd(p.volume.h24)}</div>
          <div className="text-xs opacity-60">
            {p.tx24.buys.toLocaleString("en-US")} buys · {p.tx24.sells.toLocaleString("en-US")} sells
          </div>
        </div>
        <div className="card">
          <FeeApr volume24h={p.volume.h24} liquidity={p.liquidityUsd} />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <div className="card">
            <div className="mb-2 flex justify-between text-sm">
              <span className="font-semibold">Price, hourly (USD)</span>
            </div>
            <CandleChart candles={a.candles} />
          </div>

          <div className="card space-y-3">
            <div className="flex justify-between text-sm">
              <span className="font-semibold">Why {h.score.toFixed(0)}?</span>
              <span className="text-xs opacity-60">weighted average of the parts below</span>
            </div>
            {h.parts.map((x) => (
              <div key={x.key} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span>
                    {x.label} <span className="text-xs opacity-50">×{x.weight}</span>
                  </span>
                  <span className="text-xs opacity-80">{x.value}</span>
                </div>
                <div className="h-2 rounded bg-white/5">
                  <div
                    className={`h-2 rounded ${x.score === null ? "" : x.score >= 70 ? "bg-emerald-500" : x.score >= 40 ? "bg-amber-400" : "bg-rose-500"}`}
                    style={{ width: `${x.score ?? 0}%` }}
                  />
                </div>
                <div className="text-xs opacity-50">
                  {x.score === null ? "No data, left out of the score. " : `${x.score.toFixed(0)}/100. `}
                  {x.why}
                </div>
              </div>
            ))}
            {h.suspicious.length > 0 ? (
              <p className="text-xs text-rose-300">The numbers above look fake, so the score is capped at 10.</p>
            ) : (p.tx24.traders < 20 || p.volume.h24 / Math.max(p.liquidityUsd, 1) < 0.005) && (
              <p className="text-xs text-amber-400">Almost nobody trades this pool, so its score is capped at 30.</p>
            )}
          </div>

          <div className="card">
            <div className="mb-2 flex justify-between text-sm">
              <span className="font-semibold">Latest trades</span>
            </div>
            <div className="max-h-80 overflow-auto">
              <table className="w-full text-xs">
                <tbody className="font-mono">
                  {trades.map((x) => (
                    <tr key={x.tx + x.kind} className="border-t border-white/5">
                      <td className="py-1 opacity-60">{new Date(x.time).toLocaleTimeString()}</td>
                      <td className={x.kind === "buy" ? "text-emerald-400" : "text-rose-400"}>{x.kind}</td>
                      <td>{usd(x.usd)}</td>
                      <td>{price(x.priceUsd)}</td>
                      <td>
                        <a className="underline opacity-60" href={solscanTx(x.tx)} target="_blank" rel="noopener noreferrer">
                          {x.trader.slice(0, 4)}…{x.trader.slice(-4)}
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="card space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="font-semibold">Token {t?.symbol ?? p.baseSymbol}</span>
              <a className="text-xs underline opacity-60" href={explorerAddress(p.baseAddress).replace("?cluster=devnet", "")} target="_blank" rel="noopener noreferrer">
                explorer
              </a>
            </div>
            {t ? (
              <dl className="grid grid-cols-2 gap-y-1 text-xs">
                <dt className="opacity-60">Holders</dt>
                <dd className="font-mono">{t.holders?.toLocaleString("en-US") ?? "—"}</dd>
                <dt className="opacity-60">Top 10 hold</dt>
                <dd className="font-mono">{t.top10Pct === null ? "—" : `${t.top10Pct.toFixed(1)}%`}</dd>
                <dt className="opacity-60">Mint authority</dt>
                <dd className={t.mintAuthority === "no" ? "text-emerald-400" : "text-amber-400"}>{t.mintAuthority ?? "—"}</dd>
                <dt className="opacity-60">Freeze authority</dt>
                <dd className={t.freezeAuthority === "no" ? "text-emerald-400" : "text-amber-400"}>{t.freezeAuthority ?? "—"}</dd>
                <dt className="opacity-60">CoinGecko GT score</dt>
                <dd className="font-mono">{t.gtScore === null ? "—" : t.gtScore.toFixed(0)}</dd>
              </dl>
            ) : (
              <p className="text-xs opacity-60">No token info on CoinGecko.</p>
            )}
          </div>
          <div>
            <div className="mb-2 text-lg font-semibold">Notes</div>
            <PoolNotes pool={p.address} poolName={p.name} current={a.snapshot} />
          </div>
        </div>
      </div>
    </div>
  );
}
