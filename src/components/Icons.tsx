export function CoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="#78350f" />
      <circle cx="12" cy="12" r="8.8" fill="#f59e0b" />
      <circle cx="12" cy="12" r="6.4" fill="#fde047" />
      <path d="M12 7.2v9.6M14.2 9.4c0-1-1-1.6-2.2-1.6s-2.2.6-2.2 1.6c0 2.1 4.4 1.3 4.4 3.5 0 1-1 1.6-2.2 1.6s-2.2-.6-2.2-1.6" stroke="#92400e" strokeWidth="1.9" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function FuelIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="4" y="6" width="14" height="15" rx="2.5" fill="#dc2626" stroke="#450a0a" strokeWidth="1.8" />
      <rect x="7" y="3" width="6" height="3.5" rx="1" fill="#fca5a5" stroke="#450a0a" strokeWidth="1.2" />
      <rect x="14.5" y="3.5" width="3.5" height="3" rx="0.8" fill="#facc15" stroke="#450a0a" strokeWidth="1.2" />
      <path d="M11 10.2c0 0 3.2 3.1 3.2 5a3.2 3.2 0 1 1-6.4 0c0-1.9 3.2-5 3.2-5z" fill="#fef2f2" />
    </svg>
  );
}

export function NitroIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M13.6 2L4.5 13.5h6.3L9.8 22l9.7-11.5h-6.4L13.6 2z" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M12.8 5.2L7.3 12.2h4.6l-.5 5.4 5.2-6.2h-4.6l.8-6.2z" fill="#e0f2fe" opacity="0.65" />
    </svg>
  );
}

export function BrandEmblem({ className = 'w-full max-w-[400px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 495 112" className={className} role="img" aria-label="PeakTorque">
      {/* Crisp offset drop shadow */}
      <g transform="translate(0, 5)" opacity="0.45">
        <path d="M14 78 L58 24 L84 54 L108 18 L152 78 Z" fill="#090d16" stroke="#090d16" strokeWidth="4" strokeLinejoin="round" />
        <path d="M10 86 Q76 68 158 86" fill="none" stroke="#090d16" strokeWidth="7" strokeLinecap="round" />
        <rect x="167" y="70" width="302" height="6" rx="3" fill="#090d16" />
      </g>
      <g>
        {/* Dynamic mountain crest & wheel track mark */}
        <path d="M14 78 L58 24 L84 54 L108 18 L152 78 Z" fill="#1e293b" stroke="#f8fafc" strokeWidth="4" strokeLinejoin="round" />
        <path d="M58 24 L74 44 L54 41 Z" fill="#fbbf24" />
        <path d="M108 18 L128 45 L100 41 L108 18 Z" fill="#f97316" />
        <path d="M10 86 Q76 68 158 86" fill="none" stroke="#ef4444" strokeWidth="7" strokeLinecap="round" />
        {/* Wordmark */}
        <text
          x="167"
          y="58"
          fontFamily="'Barlow Condensed', system-ui, sans-serif"
          fontSize="58"
          fontWeight="800"
          fontStyle="italic"
          letterSpacing="1"
          fill="#f8fafc"
          stroke="#0f172a"
          strokeWidth="6"
          style={{ paintOrder: 'stroke fill' }}
        >
          PEAK
        </text>
        <text
          x="292"
          y="58"
          fontFamily="'Barlow Condensed', system-ui, sans-serif"
          fontSize="58"
          fontWeight="800"
          fontStyle="italic"
          letterSpacing="1"
          fill="#fbbf24"
          stroke="#0f172a"
          strokeWidth="6"
          style={{ paintOrder: 'stroke fill' }}
        >
          TORQUE
        </text>
        <rect x="167" y="70" width="302" height="6" rx="3" fill="#ef4444" />
        <text
          x="168"
          y="96"
          fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
          fontSize="14"
          fontWeight="700"
          letterSpacing="3.4"
          fill="#e2e8f0"
          stroke="#0f172a"
          strokeWidth="3"
          style={{ paintOrder: 'stroke fill' }}
        >
          HILL CLIMB RACING
        </text>
      </g>
    </svg>
  );
}
