interface VayuNetraLogoProps {
  className?: string;
}

export function VayuNetraLogo({ className = 'w-9 h-9' }: VayuNetraLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="vnBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="55%" stopColor="#0f2933" />
          <stop offset="100%" stopColor="#064e3b" />
        </linearGradient>
        <linearGradient id="vnLeaf" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
        <linearGradient id="vnWave" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#2dd4bf" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill="url(#vnBg)" />
      <circle
        cx="256"
        cy="256"
        r="196"
        fill="none"
        stroke="#14b8a6"
        strokeOpacity="0.28"
        strokeWidth="6"
      />
      <path
        d="M168 312 C164 206 232 132 356 124 C350 242 288 314 168 312 Z"
        fill="url(#vnLeaf)"
        fillOpacity="0.95"
      />
      <path
        d="M164 316 C214 274 268 220 332 150"
        fill="none"
        stroke="#0f172a"
        strokeWidth="12"
        strokeLinecap="round"
        strokeOpacity="0.55"
      />
      <path
        d="M108 336 C168 300 226 368 294 334 C332 315 362 316 392 330"
        fill="none"
        stroke="url(#vnWave)"
        strokeWidth="22"
        strokeLinecap="round"
      />
      <path
        d="M132 384 C194 352 246 408 320 378 C350 366 376 368 402 378"
        fill="none"
        stroke="#38bdf8"
        strokeWidth="18"
        strokeLinecap="round"
        strokeOpacity="0.9"
      />
    </svg>
  );
}
