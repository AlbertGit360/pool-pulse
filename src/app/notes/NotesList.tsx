"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import type { Snapshot } from "@/lib/health";
import { notesFromChain, upsertNote } from "@/lib/notes";
import { useNotes } from "@/lib/useNotes";
import { NoteCard } from "@/components/NoteCard";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";

export function NotesList() {
  const notes = useNotes();
  const wallet = useWallet();
  const modal = useWalletModal();
  const [now, setNow] = useState<Record<string, Snapshot | null>>({});
  const [msg, setMsg] = useState("");

  const pools = [...new Set(notes.map((n) => n.pool))].sort().join(",");
  useEffect(() => {
    if (!pools) return;
    let alive = true;
    Promise.all(
      pools.split(",").map(async (p) => {
        const r = await fetch(`/api/snapshot?address=${p}`).catch(() => null);
        const j = r?.ok ? await r.json() : null;
        return [p, j?.snapshot ?? null] as const;
      }),
    ).then((pairs) => alive && setNow(Object.fromEntries(pairs)));
    return () => {
      alive = false;
    };
  }, [pools]);

  async function restore() {
    if (!wallet.publicKey) return modal.setVisible(true);
    setMsg("Reading your memo transactions from Solana devnet…");
    try {
      const found = await notesFromChain(wallet.publicKey);
      found.forEach(upsertNote);
      setMsg(`Found ${found.length} anchored note${found.length === 1 ? "" : "s"} for this wallet.`);
    } catch {
      setMsg("Could not read from Solana devnet. Try again.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-ghost" onClick={restore}>
          ⛓ Load my anchored notes from Solana
        </button>
        <span className="text-sm opacity-70">{msg}</span>
        <span className="ml-auto">
          <CoinGeckoAttribution />
        </span>
      </div>
      {notes.length === 0 ? (
        <p className="opacity-70">
          No notes yet. Open a <Link href="/" className="underline">pool</Link> and write one.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {notes.map((n) => (
            <NoteCard key={n.id} note={n} now={n.pool in now ? now[n.pool] : null} showPool />
          ))}
        </div>
      )}
    </div>
  );
}
