export function usd(n: number | null | undefined) {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (Math.abs(n) >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (Math.abs(n) >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (Math.abs(n) >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n.toFixed(2)}`;
}

export function price(n: number) {
  if (!n) return "$0";
  return n >= 1 ? `$${n.toLocaleString("en-US", { maximumFractionDigits: 4 })}` : `$${n.toPrecision(4)}`;
}

export function pct(n: number | null | undefined, digits = 1) {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return `${n > 0 ? "+" : ""}${n.toFixed(digits)}%`;
}

export const tone = (n: number | null | undefined) => (!n ? "" : n > 0 ? "text-emerald-400" : "text-rose-400");

export function age(iso: string | null, now = Date.now()) {
  if (!iso) return "—";
  const h = (now - Date.parse(iso)) / 3600e3;
  if (h < 48) return `${Math.max(0, h).toFixed(0)}h`;
  if (h < 24 * 60) return `${(h / 24).toFixed(0)}d`;
  return `${(h / 24 / 30).toFixed(0)}mo`;
}

export const gradeColor = (score: number) =>
  score >= 70 ? "text-emerald-400" : score >= 50 ? "text-lime-300" : score >= 30 ? "text-amber-400" : "text-rose-400";
