"use client";

import { useState } from "react";
import type { Snapshot } from "@/lib/health";
import { MAX_ANCHORED_TEXT, upsertNote } from "@/lib/notes";
import { useNotes } from "@/lib/useNotes";
import { NoteCard } from "./NoteCard";

export function PoolNotes({ pool, poolName, current }: { pool: string; poolName: string; current: Snapshot }) {
  const notes = useNotes().filter((n) => n.pool === pool);
  const [text, setText] = useState("");

  function save() {
    if (!text.trim()) return;
    upsertNote({ id: crypto.randomUUID(), pool, poolName, text: text.trim(), snap: { ...current, t: Math.floor(Date.now() / 1000) } });
    setText("");
  }

  return (
    <div className="space-y-3">
      <div className="card space-y-2">
        <div className="text-sm font-semibold">New note</div>
        <textarea
          className="input h-24 w-full resize-y"
          maxLength={1000}
          placeholder="Why are you watching this pool? Entry plan, range, risks…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex items-center justify-between text-xs opacity-70">
          <span>
            Saves a snapshot of today&apos;s numbers with the note. Anchoring on Solana makes the first {MAX_ANCHORED_TEXT} characters
            public.
          </span>
          <button className="btn" onClick={save} disabled={!text.trim()}>
            Save note + snapshot
          </button>
        </div>
      </div>
      {notes.map((n) => (
        <NoteCard key={n.id} note={n} now={current} />
      ))}
    </div>
  );
}
