import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import { WalletProviders } from "@/components/WalletProviders";
import { WalletButton } from "@/components/WalletButton";
import { Logo } from "@/components/Logo";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Pool Pulse",
  description:
    "Live analytics for Solana liquidity pools: pool health at a glance and notes that keep a snapshot of the pool when you wrote them.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <WalletProviders>
          <header className="border-b border-white/10">
            <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
              <Link href="/" aria-label="Pool Pulse home">
                <Logo />
              </Link>
              <Link href="/" className="opacity-80 hover:opacity-100">
                Pools
              </Link>
              <Link href="/positions" className="opacity-80 hover:opacity-100">
                My positions
              </Link>
              <Link href="/notes" className="opacity-80 hover:opacity-100">
                My notes
              </Link>
              <div className="ml-auto">
                <WalletButton />
              </div>
            </nav>
          </header>
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
          <footer className="border-t border-white/10">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs opacity-80">
              <span>Analytics, not financial advice. Notes are anchored on Solana devnet.</span>
              <CoinGeckoAttribution />
            </div>
          </footer>
        </WalletProviders>
      </body>
    </html>
  );
}
