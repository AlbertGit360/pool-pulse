import "server-only";
import { Connection, PublicKey, type AccountInfo } from "@solana/web3.js";
import { analyze, type Analysis } from "./analyze";

// Concentrated-liquidity positions a wallet holds on Solana mainnet. Raydium CLMM and Orca Whirlpools
// both mint one NFT per position; the position's own account is a PDA of ["position", nft mint].
// Everything is read straight from the chain (read-only), then each pool is scored with CoinGecko data.

const MAINNET_RPC = process.env.SOLANA_MAINNET_RPC || "https://api.mainnet-beta.solana.com";
const TOKEN = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const TOKEN_2022 = new PublicKey("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");

type Dex = "raydium" | "orca";
const PROGRAMS: Record<Dex, PublicKey> = {
  raydium: new PublicKey("CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK"),
  orca: new PublicKey("whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc"),
};

// Byte offsets in the programs' account layouts (Anchor accounts, 8-byte discriminator first).
const POSITION = {
  raydium: { pool: 41, tickLower: 73, tickUpper: 77, liquidity: 81 }, // PersonalPositionState
  orca: { pool: 8, tickLower: 88, tickUpper: 92, liquidity: 72 }, // Position
};
const POOL = {
  raydium: { mint0: 73, mint1: 105, dec0: 233, dec1: 234, sqrtPrice: 253, tick: 269 }, // PoolState
  orca: { mint0: 101, mint1: 181, dec0: -1, dec1: -1, sqrtPrice: 65, tick: 81 }, // Whirlpool (decimals live in the mints)
};

export interface Position {
  nft: string;
  dex: Dex;
  pool: string;
  tickLower: number;
  tickUpper: number;
  tickCurrent: number;
  empty: boolean;
  inRange: boolean;
  /** Prices of token0 in token1, the way the DEX shows the range. */
  priceLower: number;
  priceUpper: number;
  priceNow: number;
  symbol0: string;
  symbol1: string;
  amount0: number;
  amount1: number;
  valueUsd: number | null;
  /** Share of the position's value in token0 (the rest is token1). */
  share0: number | null;
  analysis: Analysis | null;
}

const u128 = (d: Buffer, at: number) => Number(d.readBigUInt64LE(at)) + Number(d.readBigUInt64LE(at + 8)) * 2 ** 64;
const key = (d: Buffer, at: number) => new PublicKey(d.subarray(at, at + 32)).toBase58();

async function many(conn: Connection, keys: PublicKey[]): Promise<(AccountInfo<Buffer> | null)[]> {
  const out: (AccountInfo<Buffer> | null)[] = [];
  for (let i = 0; i < keys.length; i += 100) out.push(...(await conn.getMultipleAccountsInfo(keys.slice(i, i + 100))));
  return out;
}

/** Token amounts held by a concentrated-liquidity position (raw units). */
function amounts(liquidity: number, sqrtP: number, tickLower: number, tickUpper: number) {
  const sa = Math.pow(1.0001, tickLower / 2);
  const sb = Math.pow(1.0001, tickUpper / 2);
  if (sqrtP <= sa) return { a0: (liquidity * (sb - sa)) / (sa * sb), a1: 0 };
  if (sqrtP >= sb) return { a0: 0, a1: liquidity * (sb - sa) };
  return { a0: (liquidity * (sb - sqrtP)) / (sqrtP * sb), a1: liquidity * (sqrtP - sa) };
}

export async function walletPositions(wallet: string): Promise<Position[]> {
  const owner = new PublicKey(wallet);
  const conn = new Connection(MAINNET_RPC, "confirmed");

  // 1. Every NFT-like token the wallet holds (amount 1, 0 decimals), in both token programs.
  const lists = await Promise.all([TOKEN, TOKEN_2022].map((programId) => conn.getParsedTokenAccountsByOwner(owner, { programId })));
  const mints = lists
    .flatMap((l) => l.value.map((x) => x.account.data.parsed.info))
    .filter((i) => i.tokenAmount.decimals === 0 && i.tokenAmount.amount === "1")
    .map((i) => new PublicKey(i.mint as string));
  if (!mints.length) return [];

  // 2. For each NFT, the would-be position account in each program; the ones that exist are positions.
  const candidates = mints.flatMap((m) =>
    (Object.keys(PROGRAMS) as Dex[]).map((dex) => ({
      dex,
      nft: m.toBase58(),
      pda: PublicKey.findProgramAddressSync([Buffer.from("position"), m.toBuffer()], PROGRAMS[dex])[0],
    })),
  );
  const accs = await many(conn, candidates.map((c) => c.pda));
  const found = candidates
    .map((c, i) => ({ ...c, acc: accs[i] }))
    .filter((c) => c.acc && c.acc.owner.equals(PROGRAMS[c.dex]))
    .map(({ dex, nft, acc }) => {
      const o = POSITION[dex];
      const d = acc!.data;
      return {
        dex,
        nft,
        pool: key(d, o.pool),
        tickLower: d.readInt32LE(o.tickLower),
        tickUpper: d.readInt32LE(o.tickUpper),
        liquidity: u128(d, o.liquidity),
      };
    });
  if (!found.length) return [];

  // 3. The pools: current tick and price, token mints and decimals.
  const poolKeys = [...new Set(found.map((f) => f.pool))];
  const poolAccs = await many(conn, poolKeys.map((k) => new PublicKey(k)));
  const pools = new Map<string, { mint0: string; mint1: string; dec0: number; dec1: number; sqrtP: number; tick: number }>();
  const needDecimals = new Set<string>();
  poolKeys.forEach((k, i) => {
    const a = poolAccs[i];
    const dex = found.find((f) => f.pool === k)!.dex;
    if (!a) return;
    const o = POOL[dex];
    const d = a.data;
    const p = {
      mint0: key(d, o.mint0),
      mint1: key(d, o.mint1),
      dec0: o.dec0 >= 0 ? d.readUInt8(o.dec0) : -1,
      dec1: o.dec1 >= 0 ? d.readUInt8(o.dec1) : -1,
      sqrtP: u128(d, o.sqrtPrice) / 2 ** 64,
      tick: d.readInt32LE(o.tick),
    };
    if (p.dec0 < 0) needDecimals.add(p.mint0).add(p.mint1);
    pools.set(k, p);
  });
  if (needDecimals.size) {
    const list = [...needDecimals];
    const mintAccs = await many(conn, list.map((m) => new PublicKey(m)));
    const dec = new Map(list.map((m, i) => [m, mintAccs[i]?.data.readUInt8(44) ?? 0])); // SPL mint: decimals at byte 44
    for (const p of pools.values()) if (p.dec0 < 0) Object.assign(p, { dec0: dec.get(p.mint0) ?? 0, dec1: dec.get(p.mint1) ?? 0 });
  }

  // 4. CoinGecko: score each pool and price its tokens.
  const analyses = new Map<string, Analysis | null>();
  await Promise.all(poolKeys.map(async (k) => analyses.set(k, await analyze(k).catch(() => null))));

  return found
    .filter((f) => pools.has(f.pool))
    .map((f) => {
      const p = pools.get(f.pool)!;
      const a = analyses.get(f.pool) ?? null;
      const scale = Math.pow(10, p.dec0 - p.dec1);
      const { a0, a1 } = amounts(f.liquidity, p.sqrtP, f.tickLower, f.tickUpper);
      const amount0 = a0 / Math.pow(10, p.dec0);
      const amount1 = a1 / Math.pow(10, p.dec1);
      const row = a?.pool;
      const usdOf = (mint: string) =>
        !row ? null : row.baseAddress === mint ? row.priceUsd : row.quoteAddress === mint ? row.quotePriceUsd : null;
      const symOf = (mint: string, i: number) =>
        !row ? (i ? "token1" : "token0") : row.baseAddress === mint ? row.baseSymbol : row.quoteAddress === mint ? row.quoteSymbol : mint.slice(0, 4);
      const u0 = usdOf(p.mint0);
      const u1 = usdOf(p.mint1);
      const v0 = u0 === null ? null : amount0 * u0;
      const v1 = u1 === null ? null : amount1 * u1;
      const valueUsd = v0 === null || v1 === null ? null : v0 + v1;
      return {
        nft: f.nft,
        dex: f.dex,
        pool: f.pool,
        tickLower: f.tickLower,
        tickUpper: f.tickUpper,
        tickCurrent: p.tick,
        empty: f.liquidity === 0,
        inRange: f.liquidity > 0 && p.tick >= f.tickLower && p.tick < f.tickUpper,
        priceLower: Math.pow(1.0001, f.tickLower) * scale,
        priceUpper: Math.pow(1.0001, f.tickUpper) * scale,
        priceNow: p.sqrtP ** 2 * scale,
        symbol0: symOf(p.mint0, 0),
        symbol1: symOf(p.mint1, 1),
        amount0,
        amount1,
        valueUsd,
        share0: valueUsd ? (v0 ?? 0) / valueUsd : null,
        analysis: a,
      };
    })
    .sort((x, y) => Number(x.empty) - Number(y.empty) || (y.valueUsd ?? 0) - (x.valueUsd ?? 0));
}
