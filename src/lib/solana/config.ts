// Public Solana settings (safe for the browser). Notes are written to devnet: no real money moves.
export const SOLANA_CLUSTER = "devnet";
export const SOLANA_RPC = process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.devnet.solana.com";
export const MEMO_PROGRAM = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
export const MEMO_PREFIX = "poolpulse:v1:";

export const explorerAddress = (a: string) => `https://explorer.solana.com/address/${a}?cluster=${SOLANA_CLUSTER}`;
export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=${SOLANA_CLUSTER}`;
