"use client";

import { Connection, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import type { WalletContextState } from "@solana/wallet-adapter-react";
import type { Snapshot } from "./health";
import { MEMO_PREFIX, MEMO_PROGRAM, SOLANA_RPC } from "./solana/config";

export interface Note {
  id: string;
  pool: string;
  poolName: string;
  text: string;
  snap: Snapshot;
  tx?: string; // Solana memo transaction, if anchored
  owner?: string;
}

const KEY = "pool-pulse:notes";
export const MAX_ANCHORED_TEXT = 200;

export function loadNotes(): Note[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function saveNotes(notes: Note[]) {
  localStorage.setItem(KEY, JSON.stringify(notes));
  window.dispatchEvent(new Event("pool-pulse-notes"));
}

export function upsertNote(n: Note) {
  const all = loadNotes().filter((x) => x.id !== n.id && !(n.tx && x.tx === n.tx));
  saveNotes([n, ...all]);
}

export function deleteNote(id: string) {
  saveNotes(loadNotes().filter((x) => x.id !== id));
}

/** Memo payload: prefix + compact JSON. Public on-chain, so the note text is limited. */
export function memoPayload(n: Note): string {
  return MEMO_PREFIX + JSON.stringify({ p: n.pool, n: n.poolName.slice(0, 40), s: n.snap, x: n.text.slice(0, MAX_ANCHORED_TEXT) });
}

/** Anchor a note on Solana devnet with the Memo program, signed by the user's wallet. */
export async function anchorNote(wallet: WalletContextState, n: Note): Promise<string> {
  if (!wallet.publicKey) throw new Error("Connect a wallet first");
  const conn = new Connection(SOLANA_RPC, "confirmed");
  const ix = new TransactionInstruction({
    programId: new PublicKey(MEMO_PROGRAM),
    keys: [{ pubkey: wallet.publicKey, isSigner: true, isWritable: false }],
    data: new TextEncoder().encode(memoPayload(n)) as Buffer,
  });
  // Take the blockhash before sending, so confirmation waits on the transaction's own expiry.
  const bh = await conn.getLatestBlockhash();
  const tx = new Transaction({ feePayer: wallet.publicKey, ...bh }).add(ix);
  const sig = await wallet.sendTransaction(tx, conn);
  await conn.confirmTransaction({ signature: sig, ...bh }, "confirmed");
  return sig;
}

/** Read back every note this wallet anchored: the wallet's memo transactions with our prefix. */
export async function notesFromChain(owner: PublicKey): Promise<Note[]> {
  const conn = new Connection(SOLANA_RPC, "confirmed");
  const sigs = await conn.getSignaturesForAddress(owner, { limit: 500 });
  const out: Note[] = [];
  for (const s of sigs) {
    // The RPC returns the memo text as "[len] text"; ours always starts with the prefix.
    const memo = s.memo ?? "";
    const i = memo.indexOf(MEMO_PREFIX);
    if (i < 0 || s.err) continue;
    try {
      const j = JSON.parse(memo.slice(i + MEMO_PREFIX.length));
      if (typeof j.p !== "string" || typeof j.s?.t !== "number") continue;
      out.push({ id: s.signature, pool: j.p, poolName: String(j.n ?? ""), text: String(j.x ?? ""), snap: j.s, tx: s.signature, owner: owner.toBase58() });
    } catch {
      // not one of ours
    }
  }
  return out;
}
