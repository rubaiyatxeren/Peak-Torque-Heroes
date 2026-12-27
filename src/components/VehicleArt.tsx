import { POWER_META } from '../game/data';
import { VehicleDef } from '../game/types';

export function VehicleArt({ vehicle, className = 'w-full h-28' }: { vehicle: VehicleDef; className?: string }) {
  const wheelR =
    vehicle.silhouette === 'crawler' || vehicle.silhouette === 'monster'
      ? 23
      : vehicle.silhouette === 'mecha_rig' || vehicle.silhouette === 'tank'
      ? 22
      : vehicle.silhouette === 'truck' || vehicle.silhouette === 'cyber_truck'
      ? 20
      : vehicle.silhouette === 'cyber_gt' || vehicle.silhouette === 'drift_ev' || vehicle.silhouette === 'f1' || vehicle.silhouette === 'jet' || vehicle.silhouette === 'modern_car'
      ? 17
      : vehicle.silhouette === 'bike'
      ? 19
      : vehicle.silhouette === 'spaceship'
      ? 11
      : 18;
  const wheelY = 82;
  const powerColor = POWER_META[vehicle.defaultPower].color;

  return (
    <svg viewBox="0 0 220 112" className={className} aria-label={vehicle.name}>
      {/* Ground shadow */}
      <ellipse cx="110" cy="98" rx="76" ry="7" fill="rgba(0,0,0,0.32)" />
      {vehicle.glowColor && (
        <ellipse cx="110" cy="91" rx="64" ry="5" fill={vehicle.glowColor} opacity="0.32" />
      )}

      {/* Suspension springs (or plasma hover emitters for spaceships) */}
      {vehicle.silhouette === 'spaceship' ? (
        <g>
          <ellipse cx="64" cy="84" rx="18" ry="5" fill={vehicle.glowColor ?? '#38bdf8'} opacity="0.55" />
          <ellipse cx="156" cy="84" rx="18" ry="5" fill={vehicle.glowColor ?? '#38bdf8'} opacity="0.55" />
          <path d="M64 68 L64 84 M156 68 L156 84" stroke={vehicle.glowColor ?? '#38bdf8'} strokeWidth="4" strokeLinecap="round" opacity="0.7" />
        </g>
      ) : (
        <>
          <path d="M62 62 L58 82 M158 62 L162 82" stroke={vehicle.accentColor} strokeWidth="5" strokeLinecap="round" strokeDasharray="4 4" />
          <path d="M110 66 L58 82 M110 66 L162 82" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
        </>
      )}

      {/* Driver (for open-cockpit vehicles) */}
      {vehicle.silhouette !== 'cyber_gt' &&
        vehicle.silhouette !== 'mecha_rig' &&
        vehicle.silhouette !== 'tank' &&
        vehicle.silhouette !== 'cyber_truck' &&
        vehicle.silhouette !== 'jet' &&
        vehicle.silhouette !== 'modern_car' &&
        vehicle.silhouette !== 'spaceship' && (
        <g>
          <rect x="92" y="34" width="18" height="22" rx="4" fill="#1e293b" />
          <path d="M94 37 Q76 34 64 41" stroke={vehicle.scarfColor} strokeWidth="5" strokeLinecap="round" fill="none" />
          <circle cx="101" cy="24" r="11" fill={vehicle.helmetColor} stroke="#0f172a" strokeWidth="2.5" />
          <rect x="103" y="19" width="9" height="7" rx="3" fill="#0f172a" />
          <rect x="105" y="21" width="5" height="2.2" rx="1" fill="#7dd3fc" />
        </g>
      )}

      {/* Chassis */}
      {vehicle.silhouette === 'buggy' && (
        <g>
          <path d="M64 56 L78 14 L126 14 L148 48" stroke="#1e293b" strokeWidth="5" strokeLinejoin="round" fill="none" />
          <path d="M40 66 L46 46 L76 42 L92 53 L130 53 L176 45 L186 64 L172 72 L46 72 Z" fill={vehicle.bodyColor} stroke="#0f172a" strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M52 57 L176 53 L178 61 L50 64 Z" fill={vehicle.accentColor} />
          <circle cx="177" cy="54" r="4" fill="#fef08a" />
        </g>
      )}
      {vehicle.silhouette === 'truck' && (
        <g>
          <path d="M48 44 L80 20 L132 14 L152 46" stroke={vehicle.secondaryColor} strokeWidth="5" strokeLinejoin="round" fill="none" />
          <path d="M32 68 L36 42 L84 42 L90 52 L134 52 L182 44 L192 60 L184 72 L38 72 Z" fill={vehicle.bodyColor} stroke="#0f172a" strokeWidth="3.5" strokeLinejoin="round" />
          <rect x="88" y="54" width="44" height="12" rx="2" fill={vehicle.accentColor} />
          <text x="110" y="63" textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="800" fontFamily="'Barlow Condensed', sans-serif">47</text>
          <rect x="181" y="48" width="8" height="10" rx="1.5" fill="#fef9c3" />
        </g>
      )}
      {vehicle.silhouette === 'crawler' && (
        <g>
          <path d="M52 48 L66 14 L126 14 L148 48" stroke={vehicle.secondaryColor} strokeWidth="5.5" strokeLinejoin="round" fill="none" />
          <rect x="116" y="8" width="14" height="6" rx="2" fill="#fde047" />
          <rect x="38" y="42" width="146" height="32" rx="8" fill={vehicle.bodyColor} stroke="#064e3b" strokeWidth="3.5" />
          <path d="M44 62 L178 48 L180 57 L46 70 Z" fill={vehicle.accentColor} />
        </g>
      )}
      {vehicle.silhouette === 'rover' && (
        <g>
          <line x1="60" y1="48" x2="48" y2="14" stroke="#e2e8f0" strokeWidth="3.5" />
          <path d="M40 16 A9 9 0 0 1 56 12 Z" fill="#fbbf24" />
          <rect x="32" y="48" width="22" height="18" rx="4" fill="#1e293b" />
          <rect x="30" y="52" width="6" height="10" rx="1" fill="#38bdf8" />
          <path d="M46 70 L54 44 L140 42 L186 55 L182 70 Z" fill={vehicle.bodyColor} stroke="#0c4a6e" strokeWidth="3.5" strokeLinejoin="round" />
          <rect x="64" y="48" width="78" height="10" rx="2" fill="#0f172a" />
          <rect x="68" y="50" width="26" height="5" rx="1" fill="#e0f2fe" />
        </g>
      )}
      {vehicle.silhouette === 'drift_ev' && (
        <g>
          {/* Rear aero spoiler */}
          <path d="M42 46 L34 30 L52 32 L54 46" fill={vehicle.secondaryColor} stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
          {/* Sleek low-slung EV body */}
          <path
            d="M34 66 L44 46 L82 40 L124 44 L172 50 L192 62 L184 72 L38 72 Z"
            fill={vehicle.bodyColor}
            stroke="#0f172a"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path d="M48 61 L182 61" stroke={vehicle.accentColor} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M84 42 L118 46 L112 52 L78 52 Z" fill="#0f172a" opacity="0.85" />
          <polygon points="180,55 191,60 182,63" fill={vehicle.glowColor ?? '#22d3ee'} />
          <rect x="35" y="50" width="7" height="5" rx="1" fill="#f43f5e" />
        </g>
      )}
      {vehicle.silhouette === 'cyber_gt' && (
        <g>
          {/* Tall hypercar wing */}
          <path d="M38 48 L28 24 L54 27 L48 48" fill="#0f172a" stroke={vehicle.accentColor} strokeWidth="2" strokeLinejoin="round" />
          {/* Wedge hypercar hull */}
          <path
            d="M28 69 L38 48 L76 32 L128 32 L166 47 L196 58 L192 71 L34 71 Z"
            fill={vehicle.bodyColor}
            stroke="#0f172a"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Tinted fighter canopy */}
          <path d="M76 36 L124 36 L152 48 L66 48 Z" fill="#020617" stroke={vehicle.accentColor} strokeWidth="1.5" />
          <path d="M88 38 L108 38 L120 46 L80 46 Z" fill={vehicle.glowColor ?? '#38bdf8'} opacity="0.45" />
          {/* Neon racing stripe */}
          <path d="M40 58 L188 60" stroke={vehicle.accentColor} strokeWidth="3" strokeLinecap="round" />
          <polygon points="184,54 195,58 186,62" fill="#e0f2fe" />
          <rect x="29" y="52" width="8" height="4" rx="1" fill="#fb7185" />
        </g>
      )}
      {vehicle.silhouette === 'mecha_rig' && (
        <g>
          {/* Heavy armored exo-frame */}
          <path
            d="M32 70 L32 42 L58 26 L132 26 L160 40 L190 48 L194 68 L174 74 L40 74 Z"
            fill={vehicle.bodyColor}
            stroke="#0f172a"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {/* Reinforced visor cabin */}
          <path d="M78 32 L128 32 L144 45 L72 45 Z" fill="#0f172a" stroke={vehicle.accentColor} strokeWidth="2" />
          <rect x="86" y="36" width="38" height="6" rx="2" fill={vehicle.glowColor ?? '#a855f7'} opacity="0.85" />
          {/* Armor plates */}
          <rect x="44" y="50" width="46" height="14" rx="2" fill={vehicle.secondaryColor} stroke="#0f172a" strokeWidth="2" />
          <path d="M98 54 L182 54 L186 64 L98 64 Z" fill={vehicle.accentColor} />
          <rect x="180" y="46" width="10" height="8" rx="1.5" fill="#fef08a" />
        </g>
      )}
      {vehicle.silhouette === 'f1' && (
        <g>
          <rect x="26" y="34" width="10" height="32" rx="2" fill={vehicle.secondaryColor} stroke="#0f172a" strokeWidth="2" />
          <rect x="20" y="28" width="24" height="8" rx="2" fill={vehicle.accentColor} stroke="#0f172a" strokeWidth="2" />
          <path d="M30 70 L46 48 L88 42 L134 46 L198 62 L194 72 L30 72 Z" fill={vehicle.bodyColor} stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
          <path d="M52 58 L184 62" stroke={vehicle.accentColor} strokeWidth="3.5" strokeLinecap="round" />
        </g>
      )}
      {vehicle.silhouette === 'tank' && (
        <g>
          <path d="M30 72 L38 46 L184 46 L196 64 L188 74 Z" fill={vehicle.bodyColor} stroke="#0f172a" strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M68 46 L82 22 L138 22 L152 46 Z" fill={vehicle.secondaryColor} stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
          <rect x="144" y="29" width="54" height="9" rx="2" fill="#334155" stroke="#0f172a" strokeWidth="2" />
          <rect x="44" y="54" width="132" height="7" rx="2" fill={vehicle.accentColor} />
        </g>
      )}
      {vehicle.silhouette === 'cyber_truck' && (
        <g>
          <path d="M30 48 L108 18 L188 52 Z" fill={vehicle.secondaryColor} stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
          <path d="M28 72 L30 48 L108 32 L194 52 L192 72 Z" fill={vehicle.bodyColor} stroke="#0f172a" strokeWidth="3.5" strokeLinejoin="round" />
          <rect x="176" y="51" width="17" height="5" rx="1" fill={vehicle.accentColor} />
        </g>
      )}
      {vehicle.silhouette === 'jet' && (
        <g>
          <path d="M44 46 L22 18 L60 44 Z" fill={vehicle.secondaryColor} stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M32 68 L44 46 L124 40 L200 60 L186 71 Z" fill={vehicle.bodyColor} stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
          <ellipse cx="124" cy="46" rx="26" ry="9" fill="#22d3ee" stroke="#0f172a" strokeWidth="2" />
        </g>
      )}
      {vehicle.silhouette === 'monster' && (
        <g>
          <rect x="66" y="20" width="68" height="28" rx="6" fill={vehicle.secondaryColor} stroke="#0f172a" strokeWidth="3" />
          <rect x="114" y="13" width="18" height="7" rx="2" fill="#facc15" />
          <rect x="30" y="42" width="160" height="32" rx="7" fill={vehicle.bodyColor} stroke="#0f172a" strokeWidth="3.5" />
          <path d="M38 56 L184 48 L186 60 L40 66 Z" fill={vehicle.accentColor} />
        </g>
      )}
      {vehicle.silhouette === 'modern_car' && (
        <g>
          {/* Low-slung sculpted modern coupe/SUV body */}
          <path
            d="M28 69 L36 50 L68 38 L124 36 L162 49 L194 56 L192 71 L32 71 Z"
            fill={vehicle.bodyColor}
            stroke="#0f172a"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Sleek panoramic glass cabin */}
          <path
            d="M66 49 L80 40 L124 39 L146 49 Z"
            fill="#0b111c"
            stroke={vehicle.accentColor}
            strokeWidth="1.5"
          />
          <path d="M78 41 L108 41 L118 48 L72 48 Z" fill="#93c5fd" opacity="0.35" />
          {/* Side aero crease & LED lightbar */}
          <path d="M40 60 L182 58" stroke={vehicle.accentColor} strokeWidth="3" strokeLinecap="round" />
          <path d="M174 52 L193 56 L182 59" fill={vehicle.glowColor ?? '#e0f2fe'} />
          <rect x="29" y="53" width="9" height="4" rx="1.5" fill="#fb7185" />
          <path d="M36 50 L28 40 L44 43 L44 50" fill={vehicle.secondaryColor} stroke="#0f172a" strokeWidth="2" />
        </g>
      )}
      {vehicle.silhouette === 'bike' && (
        <g>
          {/* Swingarm & twin exhaust */}
          <path d="M58 80 L92 64 L134 62 L162 80" stroke="#334155" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M44 70 L90 66" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
          {/* Sculpted sportbike / cruiser frame */}
          <path
            d="M64 56 L82 48 L122 44 L154 46 L168 58 L146 66 L90 66 Z"
            fill={vehicle.bodyColor}
            stroke="#0f172a"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Front fairing & windscreen */}
          <path d="M138 46 L164 36 L172 52 L152 54 Z" fill={vehicle.secondaryColor} stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M144 42 L158 32 L164 39" fill="#38bdf8" opacity="0.5" stroke="#0f172a" strokeWidth="1.5" />
          <path d="M74 54 L148 52" stroke={vehicle.accentColor} strokeWidth="3" strokeLinecap="round" />
          <circle cx="171" cy="51" r="3.5" fill={vehicle.glowColor ?? '#fef08a'} />
          <rect x="61" y="54" width="6" height="4" rx="1" fill="#fb7185" />
        </g>
      )}
      {vehicle.silhouette === 'spaceship' && vehicle.id === 'quantum_ufo' && (
        <g>
          {/* Saucer dome */}
          <ellipse cx="110" cy="48" rx="40" ry="20" fill="#22d3ee" opacity="0.65" stroke="#0f172a" strokeWidth="2.5" />
          <ellipse cx="100" cy="41" rx="16" ry="6" fill="#e0f2fe" opacity="0.55" />
          {/* Saucer hull */}
          <ellipse cx="110" cy="60" rx="84" ry="15" fill={vehicle.bodyColor} stroke="#0f172a" strokeWidth="3.2" />
          <ellipse cx="110" cy="60" rx="76" ry="6" fill="none" stroke={vehicle.accentColor} strokeWidth="2.5" strokeDasharray="10 8" />
          {/* Rim beacons */}
          {[46, 78, 110, 142, 174].map((x) => (
            <circle key={x} cx={x} cy="62" r="3.2" fill={vehicle.glowColor ?? '#a855f7'} />
          ))}
        </g>
      )}
      {vehicle.silhouette === 'spaceship' && vehicle.id !== 'quantum_ufo' && (
        <g>
          {/* Thruster exhaust plume */}
          <polygon points="18,62 40,54 40,70" fill={vehicle.glowColor ?? '#38bdf8'} opacity="0.75" />
          {/* Delta tail fin */}
          <path d="M48 54 L26 24 L76 48 Z" fill={vehicle.secondaryColor} stroke="#0f172a" strokeWidth="2.8" strokeLinejoin="round" />
          {/* Main starfighter fuselage */}
          <path
            d="M34 62 L52 46 L132 42 L200 59 L186 70 L46 70 Z"
            fill={vehicle.bodyColor}
            stroke="#0f172a"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Canopy dome */}
          <path d="M98 44 L144 45 L154 54 L90 54 Z" fill="#0b111c" stroke={vehicle.accentColor} strokeWidth="1.8" />
          <path d="M108 46 L136 46 L142 52 L102 52 Z" fill={vehicle.glowColor ?? '#38bdf8'} opacity="0.55" />
          <path d="M48 61 L182 61" stroke={vehicle.accentColor} strokeWidth="3" strokeLinecap="round" />
        </g>
      )}

      {/* Compact Roof Weapon Pod */}
      <g transform="translate(132, 24)">
        <rect x="0" y="4" width="24" height="10" rx="3" fill="#0f172a" stroke={powerColor} strokeWidth="1.8" />
        <rect x="20" y="6.5" width="14" height="5" rx="1.5" fill="#334155" stroke="#0f172a" strokeWidth="1.2" />
        <circle cx="33" cy="9" r="2.6" fill={powerColor} />
      </g>

      {/* Wheels */}
      {[58, 162].map((cx) => (
        <g key={cx} transform={`translate(${cx}, ${wheelY})`}>
          <circle cx="0" cy="0" r={wheelR} fill="#111827" stroke={vehicle.glowColor ?? '#334155'} strokeWidth="2.5" />
          <circle cx="0" cy="0" r={wheelR * 0.56} fill="#e2e8f0" />
          <circle cx="0" cy="0" r={wheelR * 0.34} fill={vehicle.bodyColor} />
          <circle cx="0" cy="0" r={wheelR * 0.16} fill={vehicle.accentColor} />
        </g>
      ))}
    </svg>
  );
}
