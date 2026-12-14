import Image from "next/image";

// Attribution for the CoinGecko API data the whole site runs on, shown in the site footer.
// Wording and link follow the CoinGecko attribution guide: https://brand.coingecko.com/resources/attribution-guide
export function CoinGeckoAttribution({ className = "" }: { className?: string }) {
  return (
    <a
      href="https://www.coingecko.com/en/api/?utm_source=pool-pulse&utm_medium=referral"
      target="_blank"
      rel="noopener noreferrer"
      className={`group inline-flex items-center gap-2 text-xs opacity-80 hover:opacity-100 ${className}`}
    >
      <Image src="/coingecko.png" alt="CoinGecko" width={20} height={20} className="rounded-full" />
      <span>
        Data by <span className="underline">CoinGecko API</span>
      </span>
    </a>
  );
}
