"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Wallet address box; fills in the connected wallet with one click. Reading positions needs no signature. */
export function WalletForm({ initial }: { initial: string }) {
  const { publicKey } = useWallet();
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const go = (w: string) => w && router.push(`/positions?wallet=${encodeURIComponent(w.trim())}`);
  return (
    <form
      className="card flex flex-wrap items-end gap-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        go(value);
      }}
    >
      <label className="flex min-w-72 flex-1 flex-col gap-1">
        Wallet address (Solana mainnet)
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Paste any wallet address"
          className="input w-full font-mono"
        />
      </label>
      {publicKey && (
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            setValue(publicKey.toBase58());
            go(publicKey.toBase58());
          }}
        >
          Use connected wallet
        </button>
      )}
      <button className="btn">Check positions</button>
    </form>
  );
}
