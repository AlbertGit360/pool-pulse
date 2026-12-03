import type { Snapshot } from "@/lib/health";
import { pct, price, tone, usd } from "@/lib/format";

const rows: [keyof Snapshot, string, (n: number) => string][] = [
  ["price", "Price", price],
  ["liq", "Liquidity", usd],
  ["vol24", "Volume 24h", usd],
  ["traders", "Traders 24h", (n) => n.toLocaleString("en-US")],
  ["apr", "Fee APR (est.)", (n) => `${n.toFixed(0)}%`],
  ["score", "Health", (n) => n.toFixed(0)],
];

export function ThenNow({ then, now }: { then: Snapshot; now: Snapshot | null }) {
  return (
    <table className="w-full text-xs">
      <thead className="opacity-60">
        <tr>
          <th className="text-left font-normal"></th>
          <th className="text-right font-normal">Then</th>
          <th className="text-right font-normal">Now</th>
          <th className="text-right font-normal">Change</th>
        </tr>
      </thead>
      <tbody className="font-mono">
        {rows.map(([k, label, f]) => {
          const a = then[k];
          const b = now?.[k];
          const ch = b !== undefined && a ? ((b - a) / Math.abs(a)) * 100 : null;
          return (
            <tr key={k}>
              <td className="font-sans opacity-70">{label}</td>
              <td className="text-right">{f(a)}</td>
              <td className="text-right">{b === undefined ? "…" : f(b)}</td>
              <td className={`text-right ${tone(ch)}`}>{k === "score" && b !== undefined ? `${b - a >= 0 ? "+" : ""}${b - a}` : pct(ch)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
