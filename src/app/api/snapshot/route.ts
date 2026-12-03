import { analyze, SOLANA_ADDRESS } from "@/lib/analyze";

// GET /api/snapshot?address=<pool> — the pool's current snapshot and health, for "then vs now".
export async function GET(req: Request) {
  const address = new URL(req.url).searchParams.get("address") ?? "";
  if (!SOLANA_ADDRESS.test(address)) return Response.json({ error: "Not a Solana address" }, { status: 400 });
  try {
    const a = await analyze(address);
    return Response.json({ name: a.pool.name, snapshot: a.snapshot, grade: a.health.grade });
  } catch {
    return Response.json({ error: "Pool not found on CoinGecko" }, { status: 404 });
  }
}
