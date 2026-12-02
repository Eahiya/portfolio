// Original helmet livery for #13 — side profile, facing right.
export function Helmet({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 440 340" className={className} role="img" aria-label="Eahiya's #13 race helmet">
      <defs>
        <linearGradient id="h-shell" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff2a1a" />
          <stop offset="0.55" stopColor="#d40000" />
          <stop offset="1" stopColor="#7a0000" />
        </linearGradient>
        <radialGradient id="h-shine" cx="0.38" cy="0.22" r="0.55">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.35" stopColor="#ffffff" stopOpacity="0.12" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="h-visor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2b2b33" />
          <stop offset="0.5" stopColor="#0b0b0e" />
          <stop offset="1" stopColor="#1a1a20" />
        </linearGradient>
        <linearGradient id="h-glare" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id="h-clip">
          <path d="M70 250 C50 170 90 70 200 50 C300 32 375 90 385 165 L392 220 C395 250 380 272 350 278 L150 290 C105 292 78 278 70 250 Z" />
        </clipPath>
        <clipPath id="h-visor-clip">
          <path d="M214 128 C270 116 342 122 382 150 L388 197 C332 192 270 194 222 201 C204 186 202 146 214 128 Z" />
        </clipPath>
      </defs>

      {/* ground shadow */}
      <ellipse cx="230" cy="318" rx="150" ry="12" fill="#141417" opacity="0.18" />

      {/* rear spoiler */}
      <path d="M92 118 L58 104 L62 124 L96 138 Z" fill="#141417" />

      {/* shell */}
      <path
        d="M70 250 C50 170 90 70 200 50 C300 32 375 90 385 165 L392 220 C395 250 380 272 350 278 L150 290 C105 292 78 278 70 250 Z"
        fill="url(#h-shell)"
      />

      <g clipPath="url(#h-clip)">
        {/* livery: carbon band + white pinstripes */}
        <path d="M40 230 C40 150 100 75 210 62 C290 52 350 82 392 128 L392 150 C350 104 292 78 214 86 C118 98 66 160 66 236 Z" fill="#141417" />
        <path d="M66 236 C66 160 118 98 214 86 C292 78 350 104 392 150" fill="none" stroke="#f5f3ef" strokeWidth="5" />
        <path d="M40 230 C40 150 100 75 210 62 C290 52 350 82 392 128" fill="none" stroke="#f5f3ef" strokeWidth="3" />
        {/* lower chevron stripe */}
        <path d="M60 262 L360 246 L392 232 L392 246 L362 262 L64 280 Z" fill="#141417" />
        <path d="M60 262 L360 246 L392 232" fill="none" stroke="#f5f3ef" strokeWidth="3" />
        {/* shine */}
        <rect x="0" y="0" width="440" height="340" fill="url(#h-shine)" />
      </g>

      {/* visor */}
      <path d="M214 128 C270 116 342 122 382 150 L388 197 C332 192 270 194 222 201 C204 186 202 146 214 128 Z" fill="url(#h-visor)" />
      <g clipPath="url(#h-visor-clip)">
        <rect x="-120" y="100" width="70" height="120" fill="url(#h-glare)" transform="skewX(-25)">
          <animate attributeName="x" values="-160;520;520" keyTimes="0;0.45;1" dur="4.5s" repeatCount="indefinite" />
        </rect>
        <path d="M222 140 C270 130 330 134 370 152" fill="none" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="3" />
      </g>
      {/* visor seal + top strip */}
      <path d="M214 128 C270 116 342 122 382 150" fill="none" stroke="#141417" strokeWidth="6" strokeLinecap="round" />
      <path d="M222 201 C270 194 332 192 388 197" fill="none" stroke="#141417" strokeWidth="5" strokeLinecap="round" />
      <circle cx="220" cy="165" r="9" fill="#141417" stroke="#f5f3ef" strokeWidth="2" />

      {/* chin vents */}
      {[0, 1, 2].map((i) => (
        <rect key={i} x={330 + i * 14} y={214} width="8" height="22" rx="3" fill="#141417" />
      ))}

      {/* number roundel */}
      <circle cx="148" cy="188" r="40" fill="#f5f3ef" />
      <circle cx="148" cy="188" r="40" fill="none" stroke="#141417" strokeWidth="4" />
      <text x="148" y="205" textAnchor="middle" fontSize="48" fontWeight="900" fill="#141417" style={{ fontFamily: "var(--font-display)" }}>
        13
      </text>

      {/* name */}
      <text x="250" y="262" fontSize="15" fontWeight="700" letterSpacing="4" fill="#f5f3ef" style={{ fontFamily: "var(--font-mono)" }}>
        EAHIYA
      </text>

      {/* rim */}
      <path d="M78 262 C95 285 128 290 160 289 L348 277" fill="none" stroke="#141417" strokeWidth="9" strokeLinecap="round" />
    </svg>
  );
}
