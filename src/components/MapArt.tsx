import { MapDef } from '../game/types';

export function MapArt({ map, className = 'w-full h-28' }: { map: MapDef; className?: string }) {
  const gradId = `sky-${map.id}`;
  const sx = map.sunPos.x * 280;
  const sy = map.sunPos.y * 120;

  return (
    <svg viewBox="0 0 280 120" className={className} preserveAspectRatio="xMidYMid slice" aria-label={map.name}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={map.skyTop} />
          <stop offset="55%" stopColor={map.skyMid} />
          <stop offset="100%" stopColor={map.skyBottom} />
        </linearGradient>
      </defs>
      <rect width="280" height="120" fill={`url(#${gradId})`} />

      {map.weather === 'stars' && (
        <g fill="#ffffff">
          <circle cx="28" cy="18" r="1.4" opacity="0.85" />
          <circle cx="72" cy="12" r="1.1" opacity="0.7" />
          <circle cx="132" cy="24" r="1.6" opacity="0.9" />
          <circle cx="188" cy="14" r="1.2" opacity="0.75" />
          <circle cx="242" cy="28" r="1.4" opacity="0.8" />
          <circle cx="52" cy="36" r="15" fill="#2563eb" opacity="0.9" />
          <circle cx="48" cy="32" r="15" fill="#93c5fd" opacity="0.28" />
        </g>
      )}

      {/* Arctic Aurora ribbons */}
      {map.hasAurora && (
        <g fill="none" strokeLinecap="round" opacity="0.55">
          <path d="M-10 30 Q60 12 130 28 T290 18" stroke="#34d399" strokeWidth="10" />
          <path d="M10 38 Q95 20 175 34 T290 26" stroke="#38bdf8" strokeWidth="7" />
        </g>
      )}

      {/* Asgard Bifrost rainbow arch */}
      {map.hasBifrost && (
        <g fill="none" strokeLinecap="round" opacity="0.6">
          <path d="M20 112 Q140 -10 260 112" stroke="#f43f5e" strokeWidth="5" />
          <path d="M28 112 Q140 -2 252 112" stroke="#fbbf24" strokeWidth="4.5" />
          <path d="M36 112 Q140 6 244 112" stroke="#34d399" strokeWidth="4.5" />
          <path d="M44 112 Q140 14 236 112" stroke="#38bdf8" strokeWidth="4.5" />
          <path d="M52 112 Q140 22 228 112" stroke="#a855f7" strokeWidth="4" />
        </g>
      )}

      {/* Quantum Realm concentric energy rings */}
      {map.hasQuantumRings && (
        <g fill="none" opacity="0.65">
          <ellipse cx="140" cy="48" rx="88" ry="26" stroke="#22d3ee" strokeWidth="2.2" />
          <ellipse cx="140" cy="48" rx="62" ry="18" stroke="#e879f9" strokeWidth="2" />
          <ellipse cx="140" cy="48" rx="36" ry="11" stroke="#fde047" strokeWidth="1.8" />
        </g>
      )}

      {/* Mirror Dimension prism shards */}
      {map.hasMirrorShards && (
        <g opacity="0.45">
          <polygon points="36,12 86,28 56,56" fill="#34d399" stroke="#fde047" strokeWidth="1.2" />
          <polygon points="212,10 256,34 224,62" fill="#2dd4bf" stroke="#fde68a" strokeWidth="1.2" />
          <polygon points="118,14 152,22 132,48" fill="#10b981" stroke="#fbbf24" strokeWidth="1.1" />
        </g>
      )}

      {/* Sun / Synthwave Sun */}
      <circle cx={sx} cy={sy} r="24" fill={map.sunGlow} />
      <circle cx={sx} cy={sy} r="13" fill={map.sunColor} />
      {map.hasCitySkyline && (
        <g fill={map.skyMid} opacity="0.75">
          <rect x={sx - 18} y={sy + 2} width="36" height="2" />
          <rect x={sx - 18} y={sy + 7} width="36" height="2.4" />
        </g>
      )}

      {/* Neo Tokyo skyline */}
      {map.hasCitySkyline && (
        <g fill="#090d1a" opacity="0.9">
          <rect x="14" y="42" width="18" height="48" />
          <rect x="38" y="34" width="22" height="56" />
          <rect x="66" y="48" width="16" height="42" />
          <rect x="192" y="36" width="20" height="54" />
          <rect x="218" y="28" width="24" height="62" />
          <rect x="248" y="46" width="18" height="44" />
          <rect x="42" y="40" width="4" height="4" fill="#22d3ee" />
          <rect x="50" y="48" width="4" height="4" fill="#f472b6" />
          <rect x="222" y="36" width="4" height="4" fill="#a855f7" />
          <rect x="232" y="44" width="4" height="4" fill="#22d3ee" />
        </g>
      )}

      {/* Far & mid ridges */}
      <path d="M0 78 Q45 48 92 70 T184 62 T280 74 L280 120 L0 120 Z" fill={map.mountainFar} />
      <path d="M0 90 Q60 58 118 82 T232 70 T280 86 L280 120 L0 120 Z" fill={map.mountainMid} />

      {/* Volcanic lava glow at horizon */}
      {map.hasLavaGlow && (
        <ellipse cx="140" cy="96" rx="140" ry="20" fill="#f97316" opacity="0.28" />
      )}

      {/* Jungle palm silhouettes */}
      {map.propKind === 'jungle' && (
        <g stroke="#064e3b" fill="none" strokeLinecap="round" strokeWidth="3">
          <path d="M40 88 Q36 68 44 54" />
          <path d="M44 54 Q30 48 22 56 M44 54 Q40 42 54 44 M44 54 Q58 50 62 60" strokeWidth="2.5" />
          <path d="M236 86 Q242 66 234 52" />
          <path d="M234 52 Q218 46 212 56 M234 52 Q232 40 248 44 M234 52 Q250 48 254 58" strokeWidth="2.5" />
        </g>
      )}

      {/* Creepy brutal flora, dead trees & walking horror silhouette */}
      {map.propKind === 'creepy' && (
        <g>
          {/* Distant slender walking creature */}
          <g stroke="#09090b" fill="#09090b" opacity="0.72" strokeLinecap="round">
            <line x1="138" y1="78" x2="133" y2="54" strokeWidth="2.5" />
            <line x1="145" y1="78" x2="148" y2="54" strokeWidth="2.5" />
            <ellipse cx="141" cy="46" rx="6" ry="9" />
            <circle cx="143" cy="34" r="4.2" />
            <circle cx="144.5" cy="33.5" r="1.2" fill={map.strataColor} stroke="none" />
          </g>
          {/* Gnarled dead oak left */}
          <g stroke="#18181b" fill="none" strokeLinecap="round">
            <path d="M36 92 Q32 72 40 50" strokeWidth="5" />
            <path d="M38 68 L22 54 L16 44 M40 58 L54 46 L62 36" strokeWidth="2.4" />
          </g>
          {/* Snapping carnivorous flytrap right */}
          <g transform="translate(232, 62)">
            <path d="M0 28 Q-8 12 0 0" stroke="#14532d" strokeWidth="4" fill="none" />
            <path d="M-12 -2 A12 11 0 0 1 12 -6 Z" fill="#15803d" stroke="#052e16" strokeWidth="1.5" />
            <path d="M-11 2 A12 10 0 0 0 12 0 Z" fill="#991b1b" stroke="#052e16" strokeWidth="1.5" />
            <polygon points="-6,-2 -3,3 0,-2 3,3 6,-2" fill="#fef9c3" />
          </g>
          {/* Bleached bone rib arch */}
          <g stroke="#d6d3d1" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.8">
            <path d="M84 90 Q78 72 90 66" />
            <path d="M95 88 Q90 70 102 64" />
          </g>
        </g>
      )}

      {/* Foreground rolling hill track */}
      <path d="M0 92 Q50 76 105 94 T215 80 T280 96 L280 120 L0 120 Z" fill={map.dirtMid} />
      <path d="M0 92 Q50 76 105 94 T215 80 T280 96" fill="none" stroke={map.topColor} strokeWidth="7" strokeLinecap="round" />
      <path d="M0 90 Q50 74 105 92 T215 78 T280 94" fill="none" stroke={map.topHighlight} strokeWidth="2" opacity="0.88" />

      {/* Lava cracks in volcanic soil */}
      {map.hasLavaGlow && (
        <g fill="none" stroke="#fb923c" strokeWidth="2" opacity="0.7">
          <path d="M42 108 L64 100 L88 112" />
          <path d="M180 106 L204 98 L230 112" />
        </g>
      )}

      {/* Pickups & subtle hazard accent */}
      <circle cx="152" cy="70" r="5" fill="#facc15" stroke="#78350f" strokeWidth="1.5" />
      <circle cx="168" cy="64" r="5" fill="#facc15" stroke="#78350f" strokeWidth="1.5" />
      <circle cx="184" cy="62" r="5" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="1.5" />
      <rect x="228" y="68" width="10" height="12" rx="2" fill="#dc2626" stroke="#450a0a" strokeWidth="1.5" />
      {/* Mini boost chevron on track */}
      <path d="M84 89 L91 84 L96 89" fill="none" stroke="#22d3ee" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Weather preview accents */}
      {map.weather === 'petals' && (
        <g fill="#f9a8d4" opacity="0.85">
          <ellipse cx="48" cy="28" rx="4" ry="2" transform="rotate(24 48 28)" />
          <ellipse cx="118" cy="42" rx="3.5" ry="1.8" transform="rotate(-18 118 42)" />
          <ellipse cx="212" cy="30" rx="4" ry="2" transform="rotate(32 212 30)" />
        </g>
      )}
      {(map.weather === 'spores' || map.weather === 'fireflies') && (
        <g fill="#bef264" opacity="0.85">
          <circle cx="62" cy="54" r="2.2" />
          <circle cx="144" cy="44" r="1.8" />
          <circle cx="226" cy="58" r="2.4" />
        </g>
      )}
      {(map.weather === 'rain' || map.weather === 'neon_rain') && (
        <g stroke={map.weather === 'neon_rain' ? '#67e8f9' : '#e2e8f0'} strokeWidth="1.2" opacity="0.5">
          <line x1="56" y1="18" x2="50" y2="34" />
          <line x1="126" y1="26" x2="120" y2="42" />
          <line x1="208" y1="14" x2="202" y2="30" />
        </g>
      )}
    </svg>
  );
}
