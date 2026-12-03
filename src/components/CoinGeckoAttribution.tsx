// Required on every screen that shows CoinGecko data.
export function CoinGeckoAttribution({ className = "" }: { className?: string }) {
  return (
    <p className={`text-xs opacity-70 ${className}`}>
      Data by{" "}
      <a
        href="https://www.coingecko.com/en/api"
        target="_blank"
        rel="noopener noreferrer"
        className="underline"
      >
        CoinGecko API
      </a>
    </p>
  );
}
