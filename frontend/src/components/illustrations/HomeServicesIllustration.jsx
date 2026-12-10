// Decorative illustration (no data): a home, the services ProntoGo covers, and an offer arriving on a phone.
export default function HomeServicesIllustration({ className = "" }) {
  return (
    <svg viewBox="0 0 480 400" className={className} role="img" aria-label="A home with plumbing, electrical, AC and repair services, and an offer arriving on a phone">
      <defs>
        <linearGradient id="hs-roof" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8fe3c6" />
          <stop offset="1" stopColor="#34c796" />
        </linearGradient>
        <linearGradient id="hs-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e9f0f9" />
        </linearGradient>
        <linearGradient id="hs-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d4f2e5" />
          <stop offset="1" stopColor="#b0e3cf" />
        </linearGradient>
        <filter id="hs-shadow" x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#020617" floodOpacity="0.35" />
        </filter>
      </defs>

      {/* glow + ground */}
      <circle cx="230" cy="210" r="160" fill="#ffffff" opacity="0.06" />
      <circle cx="230" cy="210" r="115" fill="#ffffff" opacity="0.06" />
      <ellipse cx="225" cy="338" rx="170" ry="16" fill="#020617" opacity="0.25" />

      {/* house */}
      <g filter="url(#hs-shadow)">
        <rect x="120" y="190" width="210" height="146" rx="10" fill="url(#hs-wall)" />
        <path d="M100 200 L225 96 L350 200 Z" fill="url(#hs-roof)" strokeLinejoin="round" />
        <rect x="290" y="112" width="22" height="48" rx="3" fill="#087a5b" />
        <rect x="200" y="262" width="50" height="74" rx="6" fill="#087a5b" />
        <circle cx="240" cy="300" r="3.5" fill="#fbbf24" />
        <rect x="140" y="222" width="44" height="40" rx="6" fill="url(#hs-glass)" />
        <path d="M162 222 V262 M140 242 H184" stroke="#ffffff" strokeWidth="3" />
        <rect x="266" y="222" width="44" height="40" rx="6" fill="url(#hs-glass)" />
        <path d="M288 222 V262 M266 242 H310" stroke="#ffffff" strokeWidth="3" />
      </g>

      {/* service badges */}
      <g>
        <circle cx="86" cy="128" r="30" fill="#ffffff" />
        <path d="M86 108 C86 108 72 125 72 134 a14 14 0 0 0 28 0 C100 125 86 108 86 108 Z" fill="#5fd6ad" />
        <circle cx="81" cy="134" r="4" fill="#ffffff" opacity="0.7" />
      </g>
      <g>
        <circle cx="388" cy="96" r="30" fill="#fbbf24" />
        <path d="M393 76 L374 101 H387 L382 117 L402 91 H389 Z" fill="#ffffff" />
      </g>
      <g>
        <circle cx="64" cy="262" r="26" fill="#34c796" />
        <g stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round">
          <path d="M64 246 V278 M50 254 L78 270 M78 254 L50 270" />
        </g>
      </g>
      <g>
        <circle cx="224" cy="52" r="24" fill="#ffffff" opacity="0.95" />
        <path d="M232 42 a8 8 0 0 0 -10 10 l-12 12 a3.5 3.5 0 0 0 5 5 l12 -12 a8 8 0 0 0 10 -10 l-5 5 -4 -1 -1 -4 Z" fill="#087a5b" />
      </g>

      {/* phone with an offer card */}
      <g filter="url(#hs-shadow)">
        <rect x="336" y="170" width="118" height="200" rx="20" fill="#13213d" />
        <rect x="343" y="178" width="104" height="184" rx="14" fill="#ffffff" />
        <rect x="378" y="184" width="34" height="5" rx="2.5" fill="#e2e8f0" />
        <rect x="352" y="200" width="86" height="58" rx="10" fill="#e2f4ec" />
        <circle cx="366" cy="216" r="8" fill="#34c796" />
        <path d="M362.5 216 l2.5 2.5 l4.5 -5" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="379" y="211" width="50" height="5" rx="2.5" fill="#087a5b" />
        <rect x="379" y="220" width="34" height="4" rx="2" fill="#b0e3cf" />
        <rect x="360" y="236" width="70" height="14" rx="7" fill="#34c796" />
        <rect x="352" y="268" width="86" height="34" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
        <rect x="360" y="278" width="44" height="5" rx="2.5" fill="#94a3b8" />
        <rect x="360" y="287" width="28" height="4" rx="2" fill="#cbd5e1" />
        <rect x="352" y="310" width="86" height="34" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
        <rect x="360" y="320" width="50" height="5" rx="2.5" fill="#94a3b8" />
        <rect x="360" y="329" width="30" height="4" rx="2" fill="#cbd5e1" />
      </g>

      {/* sparkles */}
      <g fill="#ffffff">
        <circle cx="150" cy="70" r="3" opacity="0.7" />
        <circle cx="430" cy="160" r="2.5" opacity="0.6" />
        <circle cx="40" cy="190" r="2" opacity="0.5" />
        <circle cx="300" cy="44" r="2" opacity="0.6" />
      </g>
    </svg>
  );
}
