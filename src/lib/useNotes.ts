"use client";

import { useSyncExternalStore } from "react";
import { loadNotes, type Note } from "./notes";

let cache: { raw: string | null; notes: Note[] } = { raw: null, notes: [] };

function snapshot(): Note[] {
  const raw = localStorage.getItem("pool-pulse:notes");
  if (raw !== cache.raw) cache = { raw, notes: loadNotes() };
  return cache.notes;
}

const empty: Note[] = [];

/** Notes from localStorage, re-rendered on change (this tab and others). */
export function useNotes(): Note[] {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("pool-pulse-notes", cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener("pool-pulse-notes", cb);
        window.removeEventListener("storage", cb);
      };
    },
    snapshot,
    () => empty,
  );
}
