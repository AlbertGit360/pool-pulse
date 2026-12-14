/** Pool Pulse mark: a heartbeat line across a pool ring. Animated in CSS (globals.css, .pp-logo). */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg className="pp-logo" width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
      <defs>
        <linearGradient id="pp-g" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2dd4bf" />
          <stop offset="1" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="13.5" stroke="url(#pp-g)" strokeWidth="2.5" opacity="0.35" />
      <path
        className="pp-line"
        d="M4 17h6l2.5-6 4 12 3-9 1.8 3H28"
        stroke="url(#pp-g)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle className="pp-dot" cx="21.3" cy="17" r="2.4" fill="#2dd4bf" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2 text-lg font-semibold">
      <LogoMark />
      <span>
        Pool <span className="bg-gradient-to-r from-teal-300 to-sky-400 bg-clip-text text-transparent">Pulse</span>
      </span>
    </span>
  );
}
