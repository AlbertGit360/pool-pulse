"use client";

import { useState } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import type { Snapshot } from "@/lib/health";
import { anchorNote, deleteNote, upsertNote, type Note } from "@/lib/notes";
import { explorerTx } from "@/lib/solana/config";
import { ThenNow } from "./ThenNow";

export function NoteCard({ note, now, showPool = false }: { note: Note; now: Snapshot | null; showPool?: boolean }) {
  const wallet = useWallet();
  const modal = useWalletModal();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function anchor() {
    if (!wallet.connected) return modal.setVisible(true);
    setBusy(true);
    setError("");
    try {
      const tx = await anchorNote(wallet, note);
      upsertNote({ ...note, tx, owner: wallet.publicKey?.toBase58() });
    } catch (e) {
      const m = (e as Error).message ?? "";
      setError(/reject|cancel|denied/i.test(m) ? "Cancelled in the wallet." : /insufficient|debit|lamports|no record/i.test(m) ? "Not enough devnet SOL. Get some at faucet.solana.com." : m.slice(0, 160));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs opacity-70">
        <span>
          {showPool && (
            <Link href={`/pool/${note.pool}`} className="mr-2 font-semibold underline">
              {note.poolName}
            </Link>
          )}
          {new Date(note.snap.t * 1000).toLocaleString()}
        </span>
        {note.tx ? (
          <a href={explorerTx(note.tx)} target="_blank" rel="noopener noreferrer" className="text-teal-400 underline">
            ⛓ anchored on Solana
          </a>
        ) : (
          <span>saved in this browser</span>
        )}
      </div>
      <p className="whitespace-pre-wrap text-sm">{note.text}</p>
      <ThenNow then={note.snap} now={now} />
      <div className="flex gap-2 text-xs">
        {!note.tx && (
          <button className="btn-ghost" onClick={anchor} disabled={busy}>
            {busy ? "Confirm in wallet…" : "Anchor on Solana (devnet)"}
          </button>
        )}
        <button className="btn-ghost" onClick={() => deleteNote(note.id)}>
          {note.tx ? "Hide here" : "Delete"}
        </button>
      </div>
      {error && <p className="text-xs text-rose-400">{error}</p>}
    </div>
  );
}
