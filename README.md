# Pool Pulse

Live analytics for Solana liquidity pools: a 0–100 health score for every pool, and notes that keep a snapshot of the pool from the moment you wrote them, optionally anchored on Solana.

Built for the CoinGecko x Superteam **Long Tail** hackathon on Solana (December 2026). Track: **Analytics**.

**Live (Solana devnet for notes): https://pool-pulse-eta.vercel.app**

**Built during the hackathon.** All code in this repository was written in the hackathon build window, starting 3 December 2026; the commit history shows it.

## What it does

1. **Pools** (`/`): search any Solana pool by ticker, token name or address, or browse pools from the CoinGecko megafilter, sortable by volume, liquidity, transactions, trend, age or gainers, filterable by DEX, minimum liquidity and volume, pool age, GT score and tokenized stocks. Every row is scored; chips above the table count and filter pools by grade, and badges mark brand-new pools and fee APR estimates driven by one day of hype volume.
2. **Suspicious pools**: pools whose numbers cannot be real (see below) are taken out of the table into a separate list with the reason, and their page carries a warning.
3. **My positions** (`/positions`): paste any wallet (or use the connected one) to see its concentrated-liquidity positions on **Raydium CLMM** and **Orca Whirlpools**, read straight from Solana mainnet. For each position: in range or out of range (and on which side), where the price sits inside the range, the tokens it holds and their value at CoinGecko prices, and the health of the pool it sits in, with a one-line verdict. On top: total value, how much of it earns fees, and value-weighted pool health. Read-only, no signature.
4. **Pool page** (`/pool/<address>`): hourly candles with volume, latest trades, token facts (holders, top-10 share, mint and freeze authority, GT score), an estimated LP fee APR with a selectable fee tier, and the health score broken down part by part.
5. **Notes**: write a note on a pool; it freezes the pool's price, liquidity, volume, traders, fee APR and health at that moment. Every note shows **then vs now**.
6. **Anchor on Solana**: one click writes the note and its snapshot into a Memo transaction on Solana devnet, signed by your wallet. The block time proves when you wrote it and what the numbers were. `/notes` can restore all your anchored notes from the chain on any device.

## Health score

A weighted average of seven parts, each 0–100. The formula and every input are shown on the pool page (`src/lib/health.ts`).

| Part | Weight | 0 | 100 |
|---|---|---|---|
| Liquidity depth | 25 | $10K | $10M (log scale) |
| Turnover (24h volume ÷ liquidity) | 15 | idle (<0.005×) or extreme (>50×) | 0.1–3× a day |
| Real activity (unique traders 24h) | 15 | 20 | 20,000 |
| Buyer / seller balance | 10 | 90/10 | 50/50 |
| Price stability (7d hourly volatility) | 10 | 40%/day | 2%/day |
| Pool age | 10 | 1 day | 6 months |
| Token safety (authorities, top-10 share, GT score) | 15 | | |

A pool with fewer than 20 traders a day or almost no volume is capped at 30, however deep its liquidity looks. Parts without data are left out and their weight is spread over the rest.
Grades: Healthy ≥ 70, Fair ≥ 50, Risky ≥ 30, Dangerous below.

**Suspicious pools.** Some pools report numbers that a real, organically traded pool cannot have. Pool Pulse flags a pool when any of these hold, caps its score at 10 and lists it apart, with the reason:

| Check | Why it cannot be real |
|---|---|
| Liquidity above 1.5× the token's FDV | the pool would hold more value than the token's whole supply |
| Over $1B of liquidity with fewer than 500 traders a day | deep real pools attract thousands of traders |
| Over $250K of 24h volume per unique trader (on $1M+ volume) | a handful of wallets trading back and forth (wash trading) |
| 24h volume above 200× liquidity | the same money cycled through a thin pool |

Example from the live list: a Meteora pool reporting $719B of liquidity and $1.65B of volume from a single trader.

## Screenshots

![pools](docs/screenshots/1-pools.png)

![pool health](docs/screenshots/2-pool-health.png)

![suspicious pool](docs/screenshots/3-suspicious.png)

![search](docs/screenshots/4-search.png)

![my positions](docs/screenshots/5-positions.png)

## How CoinGecko API is used

All calls go through the server (`src/lib/coingecko.ts`), the key never reaches the browser.

| Endpoint | Used for |
|---|---|
| `GET /onchain/pools/megafilter` | the pool list, sorting and filters |
| `GET /onchain/search/pools?network=solana` | search by ticker, token name or address |
| `GET /onchain/networks/solana/pools/{address}` | pool header, liquidity, volume, transactions |
| `GET /onchain/networks/solana/pools/{address}/ohlcv/hour` | price chart and volatility |
| `GET /onchain/networks/solana/pools/{address}/trades` | latest trades |
| `GET /onchain/networks/solana/tokens/{address}/info` | holders, authorities, GT score for token safety |

Every number on screen, the health score and every note snapshot come from CoinGecko. Every page carries a "Data by CoinGecko API" attribution with the CoinGecko logo in the site footer, as the hackathon rules require, linked per the [CoinGecko attribution guide](https://brand.coingecko.com/resources/attribution-guide).

## How Solana is used

- **LP positions are read from Solana mainnet.** Raydium CLMM and Orca Whirlpools mint an NFT for each position. Pool Pulse lists the wallet's NFTs (SPL Token and Token-2022), derives each position account (PDA `["position", nft mint]` in each program), decodes its pool, tick range and liquidity, then reads the pool's current tick and price to compute the tokens held and whether the range is active (`src/lib/positions.ts`).
- The product analyzes Solana DEX pools (Raydium, Orca, Meteora, PumpSwap and others).
- Notes are anchored with the **Memo program** on Solana devnet from the user's wallet (Phantom, Solflare, any Wallet Standard wallet). The memo holds the pool, the snapshot and up to 200 characters of the note.
- `/notes` rebuilds a wallet's notes from its memo transactions (`getSignaturesForAddress`), so the chain is the storage. No database.

## Roadmap

- **Alerts**: watch a pool and get a message when its health grade changes or it turns suspicious.
- **Health history**: store the score over time and chart it next to the price.
- **More DEXes in My positions**: Meteora DLMM, Raydium CPMM and AMM LP tokens, unclaimed fees and rewards.
- **LP planner**: compare pools of the same pair by fee APR, depth and volatility for a given deposit.
- **Mainnet anchoring** of notes, so a public analyst can build a verifiable track record.

## Run locally

```bash
npm install
cp .env.example .env.local   # put your CoinGecko API key in .env.local
npm run dev                  # http://localhost:3000
```

| Variable | Meaning |
|---|---|
| `COINGECKO_API_KEY` | CoinGecko API key (server only) |
| `COINGECKO_API_PLAN` | `demo` or `pro` (the megafilter needs a paid plan) |
| `NEXT_PUBLIC_SOLANA_RPC` | optional, devnet RPC for notes, defaults to `https://api.devnet.solana.com` |
| `SOLANA_MAINNET_RPC` | optional, mainnet RPC for reading LP positions, defaults to `https://api.mainnet-beta.solana.com` |

To anchor notes, switch your wallet to **devnet** and get free devnet SOL at https://faucet.solana.com.

`.env.local` is git-ignored, and a pre-commit hook (`npm run check:secrets`) blocks commits that contain a key.

Data by [CoinGecko API](https://www.coingecko.com/en/api/).
