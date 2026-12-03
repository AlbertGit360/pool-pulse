"use client";

import { useSyncExternalStore } from "react";
import { loadNotes, type Note } from "./notes";

let cache: { raw: string | null; notes: Note[] } = { raw: null, notes: [] };

function snapshot(): Note[] {
  const raw = localStorage.getItem("definote-pools:notes");
  if (raw !== cache.raw) cache = { raw, notes: loadNotes() };
  return cache.notes;
}

const empty: Note[] = [];

/** Notes from localStorage, re-rendered on change (this tab and others). */
export function useNotes(): Note[] {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("definote-notes", cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener("definote-notes", cb);
        window.removeEventListener("storage", cb);
      };
    },
    snapshot,
    () => empty,
  );
}
