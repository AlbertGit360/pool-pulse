# DefiNote Pools

Live analytics for Solana liquidity pools: pool health at a glance and notes that keep a snapshot of the pool when you wrote them.

Built for the CoinGecko x Superteam **Long Tail** hackathon on Solana (December 2026).

## Status

Work in progress.

## How CoinGecko API is used

Onchain pool data (liquidity, volume, prices, trades) that drives the pool health score and note snapshots.

## How Solana is used

Analyzes Solana DEX pools (Raydium, Orca, Meteora and others) and links notes to Solana pool addresses.

## Run locally

```bash
npm install
cp .env.example .env.local   # then put your CoinGecko API key in .env.local
npm run dev
```

The CoinGecko key is used only on the server (`src/lib/coingecko.ts`) and is never sent to the browser.
`.env.local` is git-ignored, and a pre-commit hook (`npm run check:secrets`) blocks commits that contain a key.

Data by [CoinGecko API](https://www.coingecko.com/en/api).
