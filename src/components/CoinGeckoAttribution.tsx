// Attribution required next to every data set from the CoinGecko API.
// Wording and link follow the CoinGecko attribution guide: https://brand.coingecko.com/resources/attribution-guide
export function CoinGeckoAttribution({ className = "" }: { className?: string }) {
  return (
    <p className={`text-xs opacity-70 ${className}`}>
      Powered by{" "}
      <a
        href="https://www.coingecko.com/en/api/?utm_source=definote-pools&utm_medium=referral"
        target="_blank"
        rel="noopener noreferrer"
        className="underline"
      >
        Coingecko API
      </a>
    </p>
  );
}
