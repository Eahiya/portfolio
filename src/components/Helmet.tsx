// Original helmet livery for #13 — side profile, facing right.
// Anatomy: domed shell, integrated rear spoiler, wraparound visor on a pivot,
// forward chin bar with vents, neck roll. All shapes hand-drawn in one viewBox.

const SHELL =
  "M116 290 C78 262 64 204 72 146 C86 74 160 26 254 26 C338 26 400 72 420 128 C430 150 434 176 436 200 C444 222 452 252 440 276 C430 294 404 302 378 298 C344 294 306 270 256 268 C200 266 156 292 112 290 Z";
const VISOR =
  "M244 134 C300 116 382 112 428 126 C438 148 442 176 439 202 C390 208 320 208 266 206 C246 198 236 158 244 134 Z";
const EYEPORT =
  "M258 142 C310 126 378 122 420 134 C428 154 430 176 428 194 C384 198 322 198 274 197 C258 188 252 160 258 142 Z";

export function Helmet({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 340" className={className} role="img" aria-label="Eahiya's #13 race helmet">
      <defs>
        {/* body colour: lit from top-left */}
        <radialGradient id="h-body" cx="0.36" cy="0.18" r="0.95">
          <stop offset="0" stopColor="#ff3b2a" />
          <stop offset="0.38" stopColor="#e00a00" />
          <stop offset="0.75" stopColor="#b00000" />
          <stop offset="1" stopColor="#5e0000" />
        </radialGradient>
        <linearGradient id="h-shine" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.7" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="h-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.38" />
        </linearGradient>
        <linearGradient id="h-visor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a3a44" />
          <stop offset="0.45" stopColor="#0d0d11" />
          <stop offset="1" stopColor="#24242b" />
        </linearGradient>
        <linearGradient id="h-irid" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#d40000" stopOpacity="0" />
          <stop offset="0.6" stopColor="#ff6a3d" stopOpacity="0.18" />
          <stop offset="1" stopColor="#ffd28a" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id="h-glare" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="h-carbon" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2a31" />
          <stop offset="1" stopColor="#0e0e11" />
        </linearGradient>
        <pattern id="h-weave" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#141417" />
          <rect width="3" height="3" fill="#1f1f25" />
          <rect x="3" y="3" width="3" height="3" fill="#1f1f25" />
        </pattern>
        <clipPath id="h-clip">
          <path d={SHELL} />
        </clipPath>
        <clipPath id="h-visor-clip">
          <path d={VISOR} />
        </clipPath>
      </defs>

      {/* ground shadow */}
      <ellipse cx="256" cy="322" rx="170" ry="11" fill="#141417" opacity="0.16" />

      {/* rear spoiler (behind shell) */}
      <path d="M116 66 C100 70 78 80 58 92 L62 102 C82 92 102 86 122 84 Z" fill="url(#h-carbon)" />
      <path d="M58 92 L62 102" stroke="#d40000" strokeWidth="4" strokeLinecap="round" />

      {/* shell */}
      <path d={SHELL} fill="url(#h-body)" />

      <g clipPath="url(#h-clip)">
        {/* lower carbon sweep: chin bar along the jaw to the nape */}
        <path d="M60 248 C150 240 250 236 330 226 C382 220 418 212 452 200 L452 320 L60 320 Z" fill="url(#h-weave)" />
        <path d="M60 248 C150 240 250 236 330 226 C382 220 418 212 452 200" fill="none" stroke="#f5f3ef" strokeWidth="3.5" />
        <path d="M60 256 C150 248 250 244 330 234 C382 228 418 220 452 208" fill="none" stroke="#d40000" strokeWidth="3" />

        {/* pinstripes over the dome */}
        <path d="M88 124 C114 68 182 42 254 42 C322 42 374 74 402 118" fill="none" stroke="#f5f3ef" strokeWidth="3" />
        <path d="M96 132 C122 82 184 56 254 56 C318 56 364 86 390 124" fill="none" stroke="#141417" strokeWidth="2" opacity="0.55" />

        {/* form shading + top shine */}
        <path d={SHELL} fill="url(#h-shade)" />
        <path d="M112 90 C152 52 216 36 282 38 C228 48 178 72 136 112 Z" fill="url(#h-shine)" opacity="0.85" />

        {/* front rim light */}
        <path d="M440 214 C448 236 450 258 440 276" fill="none" stroke="#fff" strokeOpacity="0.3" strokeWidth="3" />
      </g>

      {/* top air intakes */}
      <path d="M322 38 L346 46 L342 53 L318 45 Z" fill="#141417" />
      <path d="M358 54 L378 66 L373 72 L353 61 Z" fill="#141417" />

      {/* eye-port rubber + visor */}
      <path d={EYEPORT} fill="#0a0a0c" />
      <path d={VISOR} fill="url(#h-visor)" />
      <g clipPath="url(#h-visor-clip)">
        <path d={VISOR} fill="url(#h-irid)" />
        <path d="M254 146 C310 128 380 124 430 138" fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="3" />
        <rect x="-140" y="100" width="64" height="130" fill="url(#h-glare)" transform="skewX(-25)">
          <animate attributeName="x" values="-160;560;560" keyTimes="0;0.45;1" dur="4.5s" repeatCount="indefinite" />
        </rect>
      </g>
      {/* visor top seal (brow gasket) */}
      <path d="M242 136 C300 116 384 110 430 124" fill="none" stroke="#141417" strokeWidth="7" strokeLinecap="round" />
      {/* tear-off tab */}
      <path d="M434 198 L448 200 L447 211 L432 209 Z" fill="#f5f3ef" opacity="0.9" />

      {/* visor pivot plate */}
      <circle cx="250" cy="170" r="15" fill="#141417" />
      <circle cx="250" cy="170" r="9" fill="#2a2a31" stroke="#f5f3ef" strokeWidth="1.5" />
      <circle cx="250" cy="170" r="2.5" fill="#d40000" />

      {/* chin-bar vents */}
      {[0, 1, 2].map((i) => (
        <path key={i} d={`M${410 + i * 10} ${226 + i * 3} l6 0 l-3 26 l-6 0 Z`} fill="#0a0a0c" />
      ))}

      {/* number roundel */}
      <g>
        <circle cx="170" cy="150" r="42" fill="#f5f3ef" />
        <circle cx="170" cy="150" r="42" fill="none" stroke="#141417" strokeWidth="4" />
        <circle cx="170" cy="150" r="35" fill="none" stroke="#d40000" strokeWidth="1.5" />
        <text x="170" y="168" textAnchor="middle" fontSize="50" fontWeight="900" fill="#141417" style={{ fontFamily: "var(--font-display)" }}>
          13
        </text>
      </g>

      {/* name on the jaw */}
      <text
        x="140"
        y="268"
        fontSize="12"
        fontWeight="700"
        letterSpacing="5"
        fill="#f5f3ef"
        transform="rotate(-3 140 268)"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        EAHIYA
      </text>

      {/* neck roll */}
      <path d="M120 288 C160 290 200 266 256 268 C306 270 344 294 376 296" fill="none" stroke="#0a0a0c" strokeWidth="11" strokeLinecap="round" />
      <path d="M126 284 C164 284 202 262 256 263 C304 265 342 288 372 291" fill="none" stroke="#3a3a44" strokeWidth="2" />
    </svg>
  );
}
