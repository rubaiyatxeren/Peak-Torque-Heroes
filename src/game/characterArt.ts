import { CharacterDef } from './characters';

/**
 * Draws a crisp, instantly recognizable stylized superhero/villain bust.
 * Shared across:
 *  - Live vehicle cockpit (drawDriver)
 *  - CharactersModal canvas portrait cards
 *  - Crash sequence injured driver head/torso details
 */
export function drawCharacterBust(
  ctx: CanvasRenderingContext2D,
  ch: CharacterDef,
  x: number,
  y: number,
  scale: number,
  time: number,
  opts: {
    headAngle?: number;
    speedRatio?: number;
    drawTorso?: boolean;
    drawCape?: boolean;
    injured?: boolean;
  } = {}
): void {
  const s = scale;
  const spd = opts.speedRatio ?? 0.25;
  const headAngle = opts.headAngle ?? 0;
  const drawTorso = opts.drawTorso ?? true;
  const drawCape = opts.drawCape ?? true;
  const headR = s * 0.34 * (ch.headScale ?? 1);

  ctx.save();
  ctx.translate(x, y);

  // Flowing cape / coat behind torso
  if (drawCape && ch.capeColor) {
    const wave = Math.sin(time * (7 + spd * 11)) * s * (0.09 + spd * 0.14);
    ctx.fillStyle = ch.capeColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.5, s * 0.055);
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, s * 0.18);
    ctx.quadraticCurveTo(
      -s * (0.62 + spd * 0.45),
      s * 0.22 + wave,
      -s * (0.95 + spd * 0.65),
      s * 0.62 - wave * 0.5
    );
    ctx.quadraticCurveTo(
      -s * 0.52,
      s * 0.72 + wave * 0.4,
      -s * 0.12,
      s * 0.56
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Subtle rim fold sheen across flowing cape
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = Math.max(1, s * 0.03);
    ctx.beginPath();
    ctx.moveTo(-s * 0.18, s * 0.25);
    ctx.quadraticCurveTo(-s * (0.52 + spd * 0.35), s * 0.3 + wave * 0.7, -s * (0.82 + spd * 0.5), s * 0.55 - wave * 0.35);
    ctx.stroke();
  }

  // Subtle back accessory (shield, katanas, quiver, sprout)
  if (ch.accessory === 'katanas') {
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(2, s * 0.075);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.32, s * 0.45);
    ctx.lineTo(s * 0.12, -s * 0.26);
    ctx.moveTo(-s * 0.02, s * 0.45);
    ctx.lineTo(-s * 0.42, -s * 0.24);
    ctx.stroke();
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = Math.max(2.6, s * 0.09);
    ctx.beginPath();
    ctx.moveTo(s * 0.05, -s * 0.15);
    ctx.lineTo(s * 0.14, -s * 0.3);
    ctx.moveTo(-s * 0.34, -s * 0.12);
    ctx.lineTo(-s * 0.44, -s * 0.28);
    ctx.stroke();
  } else if (ch.accessory === 'quiver') {
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(-s * 0.32, -s * 0.05, s * 0.16, s * 0.48);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(-s * 0.34, -s * 0.16, s * 0.06, s * 0.14);
    ctx.fillRect(-s * 0.24, -s * 0.14, s * 0.06, s * 0.12);
  } else if (ch.accessory === 'shield') {
    ctx.save();
    ctx.translate(-s * 0.3, s * 0.34);
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.2, s * 0.045);
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (ch.accessory === 'leaf') {
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.ellipse(-s * 0.28, s * 0.18, s * 0.14, s * 0.06, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Torso suit with 3D cel-shading & shoulder armor highlights
  if (drawTorso) {
    const tw = ch.id === 'hulk' || ch.id === 'the_thing' || ch.id === 'thanos' ? s * 0.64 : s * 0.5;
    // Subtle shoulder pauldrons for heroic silhouette
    ctx.fillStyle = ch.suitAccent;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.2, s * 0.045);
    ctx.beginPath();
    ctx.ellipse(-tw * 0.44, s * 0.3, s * 0.13, s * 0.1, -0.3, 0, Math.PI * 2);
    ctx.ellipse(tw * 0.44, s * 0.3, s * 0.13, s * 0.1, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fast layered 3D cel-shaded torso (no per-frame gradient allocations)
    ctx.fillStyle = ch.suitColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.5, s * 0.055);
    ctx.beginPath();
    ctx.roundRect(-tw * 0.5, s * 0.2, tw, s * 0.56, s * 0.15);
    ctx.fill();
    // Bottom-right ambient occlusion shadow bevel
    ctx.fillStyle = 'rgba(2, 6, 23, 0.36)';
    ctx.beginPath();
    ctx.roundRect(-tw * 0.42, s * 0.5, tw * 0.9, s * 0.25, s * 0.1);
    ctx.fill();
    // Top-left rim highlight & armor collar sheen
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.roundRect(-tw * 0.4, s * 0.23, tw * 0.56, s * 0.13, s * 0.06);
    ctx.fill();
    // Crisp dark outline stroke on top
    ctx.strokeStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-tw * 0.5, s * 0.2, tw, s * 0.56, s * 0.15);
    ctx.stroke();

    // Accent chest detail
    if (ch.id === 'mr_fantastic' || ch.id === 'invisible_woman' || ch.id === 'the_thing') {
      // Classic F4 emblem disc
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, s * 0.42, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0284c7';
      ctx.font = `900 ${Math.max(7, Math.round(s * 0.18))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('4', 0, s * 0.43);
    } else if (ch.id === 'captain_america') {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, s * 0.41, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-tw * 0.36, s * 0.56, tw * 0.72, s * 0.08);
    } else if (ch.id === 'black_widow') {
      // Red hourglass emblem
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(-s * 0.06, s * 0.32);
      ctx.lineTo(s * 0.06, s * 0.32);
      ctx.lineTo(0, s * 0.42);
      ctx.lineTo(s * 0.06, s * 0.52);
      ctx.lineTo(-s * 0.06, s * 0.52);
      ctx.lineTo(0, s * 0.42);
      ctx.closePath();
      ctx.fill();
    } else if (ch.id === 'dr_doom') {
      // Cloak clasps
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(-s * 0.14, s * 0.28, s * 0.065, 0, Math.PI * 2);
      ctx.arc(s * 0.14, s * 0.28, s * 0.065, 0, Math.PI * 2);
      ctx.fill();
    } else if (ch.id === 'thor') {
      // Armor discs
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(-s * 0.12, s * 0.35, s * 0.065, 0, Math.PI * 2);
      ctx.arc(s * 0.12, s * 0.35, s * 0.065, 0, Math.PI * 2);
      ctx.fill();
    } else if (ch.id === 'spider_man') {
      // Blue side panels + black spider emblem
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(-tw * 0.5, s * 0.25, tw * 0.22, s * 0.45);
      ctx.fillRect(tw * 0.28, s * 0.25, tw * 0.22, s * 0.45);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.43, s * 0.07, s * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(1, s * 0.03);
      ctx.beginPath();
      ctx.moveTo(-s * 0.14, s * 0.34);
      ctx.lineTo(s * 0.14, s * 0.52);
      ctx.moveTo(s * 0.14, s * 0.34);
      ctx.lineTo(-s * 0.14, s * 0.52);
      ctx.stroke();
    } else if (ch.id === 'batman') {
      // Yellow oval + bat emblem
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.42, s * 0.15, s * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090d1a';
      ctx.beginPath();
      ctx.moveTo(-s * 0.11, s * 0.42);
      ctx.lineTo(-s * 0.04, s * 0.37);
      ctx.lineTo(0, s * 0.41);
      ctx.lineTo(s * 0.04, s * 0.37);
      ctx.lineTo(s * 0.11, s * 0.42);
      ctx.lineTo(s * 0.03, s * 0.46);
      ctx.lineTo(0, s * 0.43);
      ctx.lineTo(-s * 0.03, s * 0.46);
      ctx.closePath();
      ctx.fill();
    } else if (ch.id === 'superman') {
      // Red/gold diamond crest
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = Math.max(1.6, s * 0.05);
      ctx.beginPath();
      ctx.moveTo(-s * 0.1, s * 0.34);
      ctx.lineTo(s * 0.1, s * 0.34);
      ctx.lineTo(s * 0.15, s * 0.42);
      ctx.lineTo(0, s * 0.56);
      ctx.lineTo(-s * 0.15, s * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.font = `900 ${Math.max(7, Math.round(s * 0.16))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', 0, s * 0.43);
    } else if (ch.id === 'aquaman') {
      // Scaled Atlantis armor chevron
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-tw * 0.42, s * 0.5, tw * 0.84, s * 0.08);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(-tw * 0.42, s * 0.58, tw * 0.84, s * 0.16);
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = Math.max(1, s * 0.025);
      ctx.beginPath();
      ctx.arc(-s * 0.09, s * 0.38, s * 0.06, 0, Math.PI);
      ctx.arc(s * 0.09, s * 0.38, s * 0.06, 0, Math.PI);
      ctx.stroke();
    } else if (ch.id === 'wonder_woman') {
      // Gold W breastplate + belt
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = Math.max(1.8, s * 0.055);
      ctx.beginPath();
      ctx.moveTo(-s * 0.18, s * 0.33);
      ctx.lineTo(-s * 0.08, s * 0.44);
      ctx.lineTo(0, s * 0.36);
      ctx.lineTo(s * 0.08, s * 0.44);
      ctx.lineTo(s * 0.18, s * 0.33);
      ctx.stroke();
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(-tw * 0.48, s * 0.54, tw * 0.96, s * 0.2);
    } else if (ch.id === 'the_flash') {
      // White circle + golden lightning bolt
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, s * 0.42, s * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(s * 0.03, s * 0.33);
      ctx.lineTo(-s * 0.05, s * 0.42);
      ctx.lineTo(s * 0.01, s * 0.42);
      ctx.lineTo(-s * 0.04, s * 0.52);
      ctx.lineTo(s * 0.06, s * 0.4);
      ctx.lineTo(0, s * 0.4);
      ctx.closePath();
      ctx.fill();
    } else if (ch.id === 'iron_man') {
      // Glowing triangular Arc Reactor + gold chest plates
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-tw * 0.38, s * 0.26, tw * 0.76, s * 0.14);
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = Math.max(1.8, s * 0.055);
      ctx.beginPath();
      ctx.moveTo(-s * 0.11, s * 0.36);
      ctx.lineTo(s * 0.11, s * 0.36);
      ctx.lineTo(0, s * 0.53);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (ch.id === 'doctor_strange') {
      // Eye of Agamotto pendant + red sash
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.38, s * 0.12, s * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(0, s * 0.38, s * 0.055, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-tw * 0.42, s * 0.54, tw * 0.84, s * 0.09);
    } else if (ch.id === 'scarlet_witch') {
      // Glowing crimson corset seams
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = Math.max(1.5, s * 0.045);
      ctx.beginPath();
      ctx.moveTo(-s * 0.16, s * 0.28);
      ctx.lineTo(0, s * 0.54);
      ctx.lineTo(s * 0.16, s * 0.28);
      ctx.stroke();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(0, s * 0.38, s * 0.065, 0, Math.PI * 2);
      ctx.fill();
    } else if (ch.id === 'black_panther') {
      // Silver vibranium tooth necklace
      ctx.fillStyle = '#e2e8f0';
      for (let t = -2; t <= 2; t++) {
        ctx.beginPath();
        ctx.moveTo(t * s * 0.075 - s * 0.025, s * 0.27);
        ctx.lineTo(t * s * 0.075 + s * 0.025, s * 0.27);
        ctx.lineTo(t * s * 0.075, s * 0.38);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-tw * 0.34, s * 0.5);
      ctx.lineTo(tw * 0.34, s * 0.5);
      ctx.stroke();
    } else if (ch.id === 'captain_marvel') {
      // Gold Hala 8-point star crest
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(0, s * 0.28);
      ctx.lineTo(s * 0.06, s * 0.38);
      ctx.lineTo(s * 0.16, s * 0.42);
      ctx.lineTo(s * 0.06, s * 0.46);
      ctx.lineTo(0, s * 0.56);
      ctx.lineTo(-s * 0.06, s * 0.46);
      ctx.lineTo(-s * 0.16, s * 0.42);
      ctx.lineTo(-s * 0.06, s * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-tw * 0.46, s * 0.24, tw * 0.92, s * 0.08);
    } else if (ch.id === 'winter_soldier') {
      // Iconic silver Vibranium cyber arm strip + red star
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-tw * 0.5, s * 0.22, tw * 0.26, s * 0.52);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(-tw * 0.37, s * 0.37, s * 0.06, 0, Math.PI * 2);
      ctx.fill();
    } else if (ch.id === 'vision') {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(0, s * 0.26);
      ctx.lineTo(s * 0.14, s * 0.42);
      ctx.lineTo(0, s * 0.58);
      ctx.lineTo(-s * 0.14, s * 0.42);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = ch.suitAccent;
      ctx.fillRect(-tw * 0.34, s * 0.34, tw * 0.68, s * 0.1);
    }
  }

  // Orbiting special auras (Ten Rings, Dr. Doom mystic orbs, Magneto orbs, Invisible Woman aurora)
  if (ch.accessory === 'rings') {
    for (let i = 0; i < 3; i++) {
      const a = time * 4 + (i * Math.PI * 2) / 3;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = Math.max(2, s * 0.065);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * s * 0.48, s * 0.35 + Math.sin(a) * s * 0.16, s * 0.1, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (ch.accessory === 'magic_orbs') {
    for (let i = 0; i < 2; i++) {
      const a = time * 3.5 + i * Math.PI;
      ctx.fillStyle = ch.powerColor;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * s * 0.5, s * 0.12 + Math.sin(a) * s * 0.18, s * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (ch.accessory === 'claws') {
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(1.6, s * 0.048);
    ctx.lineCap = 'round';
    for (let c = 0; c < 3; c++) {
      const ox = s * 0.25;
      const oy = s * (0.34 + c * 0.09);
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + s * 0.36, oy - s * 0.08);
      ctx.stroke();
    }
  } else if (ch.accessory === 'hammer') {
    // Mjolnir tucked forward
    ctx.save();
    ctx.translate(s * 0.32, s * 0.35);
    ctx.rotate(-0.45);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-s * 0.03, 0, s * 0.06, s * 0.24);
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-s * 0.14, -s * 0.14, s * 0.28, s * 0.18);
    ctx.strokeRect(-s * 0.14, -s * 0.14, s * 0.28, s * 0.18);
    ctx.restore();
  } else if (ch.accessory === 'trident') {
    // Golden Atlantis trident
    ctx.save();
    ctx.translate(s * 0.34, s * 0.12);
    ctx.rotate(0.22);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(2, s * 0.06);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, s * 0.48);
    ctx.lineTo(0, -s * 0.36);
    ctx.moveTo(-s * 0.14, -s * 0.14);
    ctx.lineTo(-s * 0.14, -s * 0.38);
    ctx.moveTo(s * 0.14, -s * 0.14);
    ctx.lineTo(s * 0.14, -s * 0.38);
    ctx.moveTo(-s * 0.14, -s * 0.14);
    ctx.lineTo(s * 0.14, -s * 0.14);
    ctx.stroke();
    ctx.restore();
  } else if (ch.accessory === 'lasso') {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = Math.max(2, s * 0.06);
    ctx.beginPath();
    ctx.ellipse(s * 0.28, s * 0.44, s * 0.16, s * 0.11, 0.2, 0, Math.PI * 2);
    ctx.stroke();
  } else if (ch.accessory === 'web') {
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = Math.max(1.4, s * 0.042);
    ctx.beginPath();
    ctx.moveTo(s * 0.22, s * 0.36);
    ctx.lineTo(s * 0.62, s * 0.18);
    ctx.moveTo(s * 0.22, s * 0.42);
    ctx.lineTo(s * 0.58, s * 0.36);
    ctx.stroke();
  } else if (ch.accessory === 'batarang') {
    ctx.save();
    ctx.translate(s * 0.36, s * 0.34);
    ctx.rotate(-0.25);
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.2, 0);
    ctx.lineTo(-s * 0.06, -s * 0.09);
    ctx.lineTo(0, -s * 0.03);
    ctx.lineTo(s * 0.06, -s * 0.09);
    ctx.lineTo(s * 0.2, 0);
    ctx.lineTo(s * 0.05, s * 0.06);
    ctx.lineTo(0, s * 0.02);
    ctx.lineTo(-s * 0.05, s * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (ch.accessory === 'mandala') {
    // Rotating golden Eldritch shield ring
    ctx.save();
    ctx.translate(s * 0.36, s * 0.36);
    ctx.rotate(time * 3.5);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = Math.max(1.8, s * 0.052);
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fb923c';
    ctx.strokeRect(-s * 0.14, -s * 0.14, s * 0.28, s * 0.28);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-s * 0.14, -s * 0.14, s * 0.28, s * 0.28);
    ctx.restore();
  } else if (ch.accessory === 'gauntlet') {
    // Golden Infinity Gauntlet with glowing gems
    ctx.save();
    ctx.translate(s * 0.38, s * 0.36);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-s * 0.12, -s * 0.12, s * 0.26, s * 0.26, s * 0.06);
    ctx.fill();
    ctx.stroke();
    const gems = ['#a855f7', '#38bdf8', '#ef4444', '#f97316', '#22c55e', '#fde047'];
    gems.forEach((gc, idx) => {
      ctx.fillStyle = gc;
      ctx.beginPath();
      ctx.arc(-s * 0.07 + (idx % 3) * s * 0.07, -s * 0.04 + Math.floor(idx / 3) * s * 0.1, s * 0.032, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  } else if (ch.accessory === 'scepter') {
    // Loki's golden Chitauri scepter
    ctx.save();
    ctx.translate(s * 0.34, s * 0.12);
    ctx.rotate(0.2);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(2, s * 0.055);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.48);
    ctx.lineTo(0, -s * 0.32);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, -s * 0.26, s * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Head group
  ctx.save();
  ctx.rotate(-headAngle);

  // Subtle aura behind head for radiant heroes
  if (ch.glowColor) {
    ctx.fillStyle = ch.glowColor;
    ctx.globalAlpha = 0.2 + Math.sin(time * 5) * 0.07;
    ctx.beginPath();
    ctx.arc(0, 0, headR * 1.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Back hair layer for long / ponytail characters
  if (ch.hairStyle === 'long' && ch.hairColor) {
    const hw = Math.sin(time * 8) * s * 0.06 * (0.5 + spd);
    ctx.fillStyle = ch.hairColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.2, s * 0.045);
    ctx.beginPath();
    ctx.moveTo(-headR * 0.8, -headR * 0.35);
    ctx.quadraticCurveTo(-headR * 1.35, headR * 0.55 + hw, -headR * 0.95, headR * 1.55);
    ctx.lineTo(headR * 0.35, headR * 1.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (ch.hairStyle === 'ponytail' && ch.hairColor) {
    const hw = Math.sin(time * 9) * s * 0.08 * (0.4 + spd);
    ctx.fillStyle = ch.hairColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.2, s * 0.04);
    ctx.beginPath();
    ctx.moveTo(-headR * 0.72, -headR * 0.15);
    ctx.quadraticCurveTo(-headR * 1.55, headR * 0.15 + hw, -headR * 1.85, headR * 0.78 - hw * 0.5);
    ctx.quadraticCurveTo(-headR * 1.25, headR * 0.55, -headR * 0.72, headR * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Dr. Doom's iconic dark green hood
  if (ch.hairStyle === 'hood') {
    ctx.fillStyle = ch.suitColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.8, s * 0.065);
    ctx.beginPath();
    ctx.arc(-headR * 0.05, 0, headR * 1.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#052e16';
    ctx.beginPath();
    ctx.arc(headR * 0.08, 0, headR * 1.0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Base face / head sphere with fast layered 3D cel-shading & rim highlight
  const headBase = ch.id === 'dr_doom' ? '#94a3b8' : ch.skinColor;
  ctx.fillStyle = headBase;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.6, s * 0.06);
  ctx.beginPath();
  ctx.arc(0, 0, headR, 0, Math.PI * 2);
  ctx.fill();
  // Soft lower-right ambient occlusion crescent (fast single arc, zero gradient allocation)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.beginPath();
  ctx.arc(0, 0, headR * 0.96, 0.22, Math.PI * 0.92);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, 0, headR, 0, Math.PI * 2);
  ctx.stroke();

  // Soft glossy top-left rim highlight for vibrant realistic polish
  ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.beginPath();
  ctx.ellipse(-headR * 0.3, -headR * 0.4, headR * 0.3, headR * 0.14, -0.45, 0, Math.PI * 2);
  ctx.fill();

  // Specific character head styling
  if (ch.hairStyle === 'flame') {
    const fl = 1 + Math.sin(time * 16) * 0.14;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(-headR * 0.92, -headR * 0.06);
    ctx.quadraticCurveTo(-headR * 0.56, -headR * 1.75 * fl, 0, -headR * 1.48 * fl);
    ctx.quadraticCurveTo(headR * 0.48, -headR * 1.82 * fl, headR * 0.92, -headR * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, -headR * 0.58, headR * 0.48, 0, Math.PI * 2);
    ctx.fill();
    if (ch.id === 'ghost_rider') {
      // Sculpted blazing skull eye sockets & bone jaw teeth
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.ellipse(-headR * 0.28, -headR * 0.04, headR * 0.18, headR * 0.21, 0.15, 0, Math.PI * 2);
      ctx.ellipse(headR * 0.28, -headR * 0.04, headR * 0.18, headR * 0.21, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(-headR * 0.26, -headR * 0.04, headR * 0.08, 0, Math.PI * 2);
      ctx.arc(headR * 0.26, -headR * 0.04, headR * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.moveTo(0, headR * 0.14);
      ctx.lineTo(-headR * 0.09, headR * 0.34);
      ctx.lineTo(headR * 0.09, headR * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = Math.max(1.2, s * 0.036);
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * headR * 0.16, headR * 0.48);
        ctx.lineTo(i * headR * 0.16, headR * 0.72);
        ctx.stroke();
      }
    }
  } else if (ch.id === 'kratos') {
    // Bold crimson Spartan war-paint stripe down left eye & thick dark beard
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-headR * 0.56, -headR * 0.85);
    ctx.lineTo(-headR * 0.24, -headR * 0.88);
    ctx.lineTo(-headR * 0.16, headR * 0.62);
    ctx.lineTo(-headR * 0.46, headR * 0.56);
    ctx.closePath();
    ctx.fill();
    // Thick Spartan beard
    ctx.fillStyle = '#18181b';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = Math.max(1.1, s * 0.03);
    ctx.beginPath();
    ctx.moveTo(-headR * 0.78, headR * 0.16);
    ctx.quadraticCurveTo(-headR * 0.86, headR * 1.05, 0, headR * 1.18);
    ctx.quadraticCurveTo(headR * 0.86, headR * 1.05, headR * 0.78, headR * 0.16);
    ctx.quadraticCurveTo(0, headR * 0.52, -headR * 0.78, headR * 0.16);
    ctx.fill();
    ctx.stroke();
  } else if (ch.hairStyle === 'rock') {
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = Math.max(1.4, s * 0.045);
    ctx.beginPath();
    ctx.moveTo(-headR * 0.8, -headR * 0.2);
    ctx.lineTo(headR * 0.85, -headR * 0.12);
    ctx.moveTo(-headR * 0.2, -headR * 0.9);
    ctx.lineTo(-headR * 0.08, headR * 0.9);
    ctx.moveTo(headR * 0.35, -headR * 0.8);
    ctx.lineTo(headR * 0.25, headR * 0.7);
    ctx.stroke();
  } else if (ch.hairStyle === 'bark') {
    // Groot wooden crown spikes
    ctx.fillStyle = '#713f12';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-headR * 0.85, -headR * 0.4);
    ctx.lineTo(-headR * 0.55, -headR * 1.25);
    ctx.lineTo(-headR * 0.15, -headR * 0.9);
    ctx.lineTo(headR * 0.15, -headR * 1.32);
    ctx.lineTo(headR * 0.55, -headR * 0.95);
    ctx.lineTo(headR * 0.85, -headR * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (ch.hairStyle === 'antennae') {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.5, s * 0.05);
    ctx.beginPath();
    ctx.moveTo(-headR * 0.25, -headR * 0.82);
    ctx.quadraticCurveTo(-headR * 0.4, -headR * 1.55, headR * 0.15, -headR * 1.45);
    ctx.moveTo(headR * 0.25, -headR * 0.82);
    ctx.quadraticCurveTo(headR * 0.55, -headR * 1.55, headR * 0.9, -headR * 1.35);
    ctx.stroke();
    ctx.fillStyle = '#5eead4';
    ctx.beginPath();
    ctx.arc(headR * 0.15, -headR * 1.45, headR * 0.12, 0, Math.PI * 2);
    ctx.arc(headR * 0.9, -headR * 1.35, headR * 0.12, 0, Math.PI * 2);
    ctx.fill();
  } else if (ch.hairStyle === 'cowl_ears') {
    // Wolverine / Rocket pointed ears/wings
    ctx.fillStyle = ch.maskColor ?? '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-headR * 0.72, -headR * 0.2);
    ctx.lineTo(-headR * 1.05, -headR * 1.25);
    ctx.lineTo(-headR * 0.15, -headR * 0.75);
    ctx.lineTo(headR * 0.2, -headR * 0.82);
    ctx.lineTo(headR * 0.92, -headR * 1.28);
    ctx.lineTo(headR * 0.72, -headR * 0.18);
    ctx.closePath();
    ctx.fill();
    if (ch.id === 'wolverine') {
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(headR * 0.22, headR * 0.48, headR * 0.56, 0.1, Math.PI - 0.1);
      ctx.fill();
    }
  } else if (ch.hairStyle === 'winged_helm') {
    // Captain America navy helmet + "A" + wings
    ctx.fillStyle = ch.maskColor ?? '#1e3a8a';
    ctx.beginPath();
    ctx.arc(0, -headR * 0.12, headR * 1.02, Math.PI * 0.95, Math.PI * 2.08);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = `900 ${Math.max(8, Math.round(headR * 0.75))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A', headR * 0.25, -headR * 0.45);
    // Tiny white wing
    ctx.beginPath();
    ctx.moveTo(-headR * 0.45, -headR * 0.25);
    ctx.lineTo(-headR * 1.05, -headR * 0.65);
    ctx.lineTo(-headR * 0.65, -headR * 0.1);
    ctx.closePath();
    ctx.fill();
  } else if (ch.hairStyle === 'helmet') {
    ctx.fillStyle = ch.maskColor ?? ch.suitColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.5, s * 0.055);
    ctx.beginPath();
    ctx.arc(0, 0, headR * 1.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (ch.id === 'deadpool') {
      // Iconic black eye patches
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.ellipse(-headR * 0.05, -headR * 0.1, headR * 0.24, headR * 0.34, 0.25, 0, Math.PI * 2);
      ctx.ellipse(headR * 0.56, -headR * 0.1, headR * 0.22, headR * 0.34, -0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (ch.id === 'magneto') {
      ctx.fillStyle = ch.suitColor;
      ctx.beginPath();
      ctx.arc(0, -headR * 0.18, headR * 1.08, Math.PI * 0.9, Math.PI * 2.1);
      ctx.fill();
      ctx.fillStyle = ch.skinColor;
      ctx.beginPath();
      ctx.arc(headR * 0.28, headR * 0.25, headR * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else if (ch.id === 'classic') {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(headR * 0.1, -headR * 0.35, headR * 0.85, headR * 0.58, headR * 0.22);
      ctx.fill();
    }
  } else if (ch.hairStyle === 'spiky' && ch.hairColor) {
    ctx.fillStyle = ch.hairColor;
    ctx.beginPath();
    ctx.moveTo(-headR * 0.92, -headR * 0.22);
    ctx.lineTo(-headR * 0.72, -headR * 1.18);
    ctx.lineTo(-headR * 0.18, -headR * 0.9);
    ctx.lineTo(headR * 0.12, -headR * 1.25);
    ctx.lineTo(headR * 0.55, -headR * 0.9);
    ctx.lineTo(headR * 0.95, -headR * 0.2);
    ctx.closePath();
    ctx.fill();
  } else if (ch.hairStyle === 'silver_temples') {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -headR * 0.22, headR * 1.0, Math.PI * 0.92, Math.PI * 2.08);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-headR * 0.85, -headR * 0.28, headR * 0.32, headR * 0.42);
  } else if (ch.hairStyle === 'spider_mask') {
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.5, s * 0.05);
    ctx.beginPath();
    ctx.arc(0, 0, headR * 1.03, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Subtle webbing lines
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = Math.max(1, s * 0.024);
    ctx.beginPath();
    ctx.moveTo(-headR, 0);
    ctx.lineTo(headR, 0);
    ctx.moveTo(0, -headR);
    ctx.lineTo(0, headR);
    ctx.moveTo(-headR * 0.7, -headR * 0.7);
    ctx.lineTo(headR * 0.7, headR * 0.7);
    ctx.moveTo(headR * 0.7, -headR * 0.7);
    ctx.lineTo(-headR * 0.7, headR * 0.7);
    ctx.stroke();
    // Big white angular Spider-Man lenses
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.5, s * 0.05);
    ctx.beginPath();
    ctx.moveTo(-headR * 0.22, -headR * 0.08);
    ctx.quadraticCurveTo(-headR * 0.06, -headR * 0.42, headR * 0.18, -headR * 0.16);
    ctx.quadraticCurveTo(-headR * 0.02, -headR * 0.02, -headR * 0.22, -headR * 0.08);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(headR * 0.28, -headR * 0.12);
    ctx.quadraticCurveTo(headR * 0.56, -headR * 0.44, headR * 0.84, -headR * 0.14);
    ctx.quadraticCurveTo(headR * 0.56, 0, headR * 0.28, -headR * 0.12);
    ctx.fill();
    ctx.stroke();
  } else if (ch.hairStyle === 'bat_cowl') {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-headR * 0.86, -headR * 0.1);
    ctx.lineTo(-headR * 0.74, -headR * 1.38);
    ctx.lineTo(-headR * 0.24, -headR * 0.84);
    ctx.lineTo(headR * 0.22, -headR * 0.86);
    ctx.lineTo(headR * 0.68, -headR * 1.38);
    ctx.lineTo(headR * 0.9, -headR * 0.1);
    ctx.arc(0, 0, headR * 1.02, -0.1, Math.PI + 0.1, false);
    ctx.closePath();
    ctx.fill();
    // Exposed jaw
    ctx.fillStyle = ch.skinColor;
    ctx.beginPath();
    ctx.arc(headR * 0.26, headR * 0.46, headR * 0.52, 0.08, Math.PI - 0.08);
    ctx.fill();
  } else if (ch.hairStyle === 'speed_cowl') {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(0, -headR * 0.08, headR * 1.03, Math.PI * 0.86, Math.PI * 2.16);
    ctx.lineTo(headR * 0.95, headR * 0.28);
    ctx.lineTo(headR * 0.52, headR * 0.16);
    ctx.lineTo(-headR * 0.52, headR * 0.2);
    ctx.closePath();
    ctx.fill();
    // Golden ear lightning wings
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-headR * 0.48, -headR * 0.08);
    ctx.lineTo(-headR * 1.12, -headR * 0.62);
    ctx.lineTo(-headR * 0.66, -headR * 0.12);
    ctx.lineTo(-headR * 0.95, -headR * 0.34);
    ctx.lineTo(-headR * 0.56, headR * 0.06);
    ctx.closePath();
    ctx.fill();
  } else if (ch.hairStyle === 'tiara') {
    // Flowing dark hair + Wonder Woman gold tiara with red star
    ctx.fillStyle = ch.hairColor ?? '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-headR * 0.9, -headR * 0.28);
    ctx.quadraticCurveTo(-headR * 1.45, headR * 0.45, -headR * 1.0, headR * 1.5);
    ctx.lineTo(headR * 0.3, headR * 1.1);
    ctx.lineTo(headR * 0.92, -headR * 0.24);
    ctx.arc(0, -headR * 0.2, headR * 1.02, 0, Math.PI, true);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-headR * 0.85, -headR * 0.36);
    ctx.lineTo(headR * 0.22, -headR * 0.78);
    ctx.lineTo(headR * 0.92, -headR * 0.36);
    ctx.lineTo(headR * 0.86, -headR * 0.18);
    ctx.lineTo(headR * 0.22, -headR * 0.46);
    ctx.lineTo(-headR * 0.82, -headR * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(headR * 0.22, -headR * 0.54, headR * 0.11, 0, Math.PI * 2);
    ctx.fill();
  } else if (ch.hairStyle === 'aqua_crown') {
    // Long flowing wavy mane + beard
    ctx.fillStyle = ch.hairColor ?? '#92400e';
    ctx.beginPath();
    ctx.moveTo(-headR * 0.88, -headR * 0.3);
    ctx.quadraticCurveTo(-headR * 1.42, headR * 0.45, -headR * 0.9, headR * 1.45);
    ctx.lineTo(headR * 0.35, headR * 1.05);
    ctx.lineTo(headR * 0.88, -headR * 0.26);
    ctx.arc(0, -headR * 0.22, headR * 1.02, 0, Math.PI, true);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(headR * 0.22, headR * 0.48, headR * 0.56, 0.05, Math.PI - 0.05);
    ctx.fill();
    // Subtle gold Atlantean circlet
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-headR * 0.86, -headR * 0.46, headR * 1.72, headR * 0.14);
  } else if (ch.hairColor && (ch.hairStyle === 'short' || ch.hairStyle === 'long' || ch.hairStyle === 'ponytail')) {
    ctx.fillStyle = ch.hairColor;
    ctx.beginPath();
    ctx.arc(0, -headR * 0.22, headR * 1.0, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
    // Superman iconic spit-curl
    if (ch.id === 'superman') {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(2, s * 0.06);
      ctx.beginPath();
      ctx.arc(headR * 0.28, -headR * 0.36, headR * 0.16, 0.2, Math.PI * 1.4);
      ctx.stroke();
    }
    // Rogue's iconic bold white front streak!
    if (ch.id === 'rogue') {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(headR * 0.45, -headR * 0.58, headR * 0.26, headR * 0.14, -0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (ch.hairStyle === 'iron_mask') {
    // Iron Man sleek crimson dome + gold faceplate
    ctx.fillStyle = '#b91c1c';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.5, s * 0.055);
    ctx.beginPath();
    ctx.arc(0, 0, headR * 1.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.roundRect(-headR * 0.12, -headR * 0.62, headR * 0.98, headR * 1.18, headR * 0.28);
    ctx.fill();
    ctx.stroke();
    // Glowing cyan slit eyes with shadowBlur glow
    ctx.save();
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 6;
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(-headR * 0.02, -headR * 0.18, headR * 0.34, headR * 0.14);
    ctx.fillRect(headR * 0.42, -headR * 0.18, headR * 0.34, headR * 0.14);
    ctx.restore();
  } else if (ch.hairStyle === 'scarlet_crown') {
    // Flowing auburn hair + floating crimson M tiara
    ctx.fillStyle = ch.hairColor ?? '#7c2d12';
    ctx.beginPath();
    ctx.moveTo(-headR * 0.92, -headR * 0.28);
    ctx.quadraticCurveTo(-headR * 1.45, headR * 0.5, -headR * 0.95, headR * 1.5);
    ctx.lineTo(headR * 0.35, headR * 1.1);
    ctx.lineTo(headR * 0.92, -headR * 0.26);
    ctx.arc(0, -headR * 0.22, headR * 1.02, 0, Math.PI, true);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e11d48';
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-headR * 0.72, -headR * 0.28);
    ctx.lineTo(-headR * 0.45, -headR * 1.2);
    ctx.lineTo(headR * 0.05, -headR * 0.62);
    ctx.lineTo(headR * 0.55, -headR * 1.22);
    ctx.lineTo(headR * 0.85, -headR * 0.28);
    ctx.lineTo(headR * 0.55, -headR * 0.5);
    ctx.lineTo(headR * 0.05, -headR * 0.35);
    ctx.lineTo(-headR * 0.45, -headR * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (ch.hairStyle === 'loki_horns') {
    // Dark slicked hair + towering curved golden horns
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, -headR * 0.22, headR * 1.02, Math.PI * 0.88, Math.PI * 2.12);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#713f12';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-headR * 0.5, -headR * 0.55);
    ctx.quadraticCurveTo(-headR * 1.2, -headR * 1.55, -headR * 0.1, -headR * 1.85);
    ctx.quadraticCurveTo(-headR * 0.55, -headR * 1.25, -headR * 0.15, -headR * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(headR * 0.22, -headR * 0.62);
    ctx.quadraticCurveTo(headR * 1.15, -headR * 1.6, headR * 0.45, -headR * 1.9);
    ctx.quadraticCurveTo(headR * 0.68, -headR * 1.28, headR * 0.56, -headR * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gold brow band
    ctx.fillRect(-headR * 0.86, -headR * 0.5, headR * 1.72, headR * 0.18);
  } else if (ch.hairStyle === 'panther_cowl') {
    // Sleek obsidian vibranium cowl with cat ears & violet kinetic lines
    ctx.fillStyle = '#0b1120';
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, headR * 1.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0b1120';
    ctx.beginPath();
    ctx.moveTo(-headR * 0.72, -headR * 0.55);
    ctx.lineTo(-headR * 0.6, -headR * 1.28);
    ctx.lineTo(-headR * 0.15, -headR * 0.88);
    ctx.moveTo(headR * 0.15, -headR * 0.88);
    ctx.lineTo(headR * 0.6, -headR * 1.28);
    ctx.lineTo(headR * 0.72, -headR * 0.55);
    ctx.fill();
    ctx.stroke();
  } else if (ch.hairStyle === 'ant_helm') {
    // Metallic silver-crimson helmet with antennae & red lenses
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.5, s * 0.055);
    ctx.beginPath();
    ctx.arc(0, 0, headR * 1.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(-headR * 0.85, -headR * 0.35, headR * 1.7, headR * 0.25);
    ctx.beginPath();
    ctx.roundRect(headR * 0.02, -headR * 0.28, headR * 0.85, headR * 0.42, headR * 0.18);
    ctx.fill();
    ctx.stroke();
    // Side antennae
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-headR * 0.78, -headR * 0.1);
    ctx.lineTo(-headR * 1.12, -headR * 0.92);
    ctx.stroke();
  }

  // Vision glowing Mind Stone diamond on forehead
  if (ch.id === 'vision') {
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(headR * 0.32, -headR * 0.62);
    ctx.lineTo(headR * 0.48, -headR * 0.46);
    ctx.lineTo(headR * 0.32, -headR * 0.3);
    ctx.lineTo(headR * 0.16, -headR * 0.46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Thanos sculpted chin ridges
  if (ch.id === 'thanos') {
    ctx.strokeStyle = '#4c1d95';
    ctx.lineWidth = Math.max(1.2, s * 0.038);
    for (let g = -1; g <= 1; g++) {
      ctx.beginPath();
      ctx.moveTo(headR * (0.28 + g * 0.18), headR * 0.36);
      ctx.lineTo(headR * (0.28 + g * 0.18), headR * 0.86);
      ctx.stroke();
    }
  }

  // Winter Soldier dark tactical lower mask
  if (ch.id === 'winter_soldier') {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(headR * 0.18, headR * 0.42, headR * 0.56, 0.05, Math.PI - 0.05);
    ctx.fill();
  }

  // Thor golden beard
  if (ch.id === 'thor') {
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.arc(headR * 0.22, headR * 0.45, headR * 0.55, 0.05, Math.PI - 0.05);
    ctx.fill();
  }

  // Dr. Doom iron faceplate details
  if (ch.id === 'dr_doom') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(headR * 0.05, headR * 0.35, headR * 0.58, headR * 0.14);
    ctx.fillStyle = '#475569';
    for (let g = 0; g < 4; g++) {
      ctx.fillRect(headR * (0.1 + g * 0.14), headR * 0.3, headR * 0.06, headR * 0.24);
    }
  }

  // Visor (Cyclops, Star-Lord, Hawkeye)
  if (ch.visorColor) {
    ctx.fillStyle = ch.visorColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.2, s * 0.04);
    ctx.beginPath();
    ctx.roundRect(-headR * 0.08, -headR * 0.28, headR * 1.0, headR * 0.28, headR * 0.1);
    ctx.fill();
    ctx.stroke();
  } else if (opts.injured) {
    // Injured X-eyes
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.5, s * 0.05);
    const drawX = (ex: number, ey: number) => {
      const es = headR * 0.16;
      ctx.beginPath();
      ctx.moveTo(ex - es, ey - es);
      ctx.lineTo(ex + es, ey + es);
      ctx.moveTo(ex + es, ey - es);
      ctx.lineTo(ex - es, ey + es);
      ctx.stroke();
    };
    drawX(headR * 0.1, -headR * 0.08);
    drawX(headR * 0.55, -headR * 0.08);
  } else if (ch.hairStyle !== 'spider_mask' && ch.hairStyle !== 'iron_mask') {
    // Expressive glowing / stylized eyes with glint
    ctx.fillStyle = ch.eyeColor;
    ctx.beginPath();
    ctx.ellipse(headR * 0.08, -headR * 0.12, headR * 0.14, headR * 0.11, 0, 0, Math.PI * 2);
    ctx.ellipse(headR * 0.55, -headR * 0.12, headR * 0.14, headR * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(headR * 0.05, -headR * 0.16, headR * 0.045, 0, Math.PI * 2);
    ctx.arc(headR * 0.52, -headR * 0.16, headR * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
}

/**
 * Draws the complete standing superhero outside the vehicle (title showcase)
 * or mid-animation while boarding into the driver seat on Race Now.
 * Reuses drawCharacterBust for the exact iconic head/torso/cape silhouette!
 */
export function drawStandingCharacter(
  ctx: CanvasRenderingContext2D,
  ch: CharacterDef,
  activity: string,
  footX: number,
  footY: number,
  scale: number,
  time: number,
  opts: {
    angle?: number;
    scaleX?: number;
    scaleY?: number;
    alpha?: number;
    isBoarding?: boolean;
    boardingPhase?: 'approach' | 'airborne' | 'seat';
    boardingStyle?: 'jump' | 'fly' | 'dash' | 'teleport';
    portalAlpha?: number;
  } = {}
): void {
  const s = scale * (ch.id === 'hulk' || ch.id === 'the_thing' || ch.id === 'thanos' ? 1.18 : 1.0);
  const isBoarding = Boolean(opts.isBoarding);
  const phase = opts.boardingPhase ?? 'approach';
  const style = opts.boardingStyle ?? 'jump';
  const alpha = opts.alpha ?? 1;
  const isHover =
    !isBoarding &&
    (activity === 'hover_repulsor' || activity === 'superman_hover' || activity === 'magic_portal');
  const hoverLift = isHover ? s * (0.28 + Math.sin(time * 3.6) * 0.1) : 0;
  const breathe = !isBoarding ? Math.sin(time * 3.2) * s * 0.04 : 0;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(footX, footY);

  // Subtle ground shadow directly underneath feet (shrinks slightly when hovering)
  if (!isBoarding || phase === 'approach') {
    ctx.save();
    const shScale = isHover ? 0.72 : 1;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 2, s * 0.42 * shScale, Math.max(3, s * 0.12 * shScale), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Mystic teleport portal ring behind character (Doctor Strange / Dr. Doom / Loki)
  if ((opts.portalAlpha ?? 0) > 0.02) {
    const pAlpha = opts.portalAlpha ?? 0;
    ctx.save();
    ctx.globalAlpha = pAlpha;
    ctx.translate(0, -s * 0.92);
    ctx.strokeStyle = ch.powerColor;
    ctx.lineWidth = Math.max(2.5, s * 0.085);
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.68, s * 1.05, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([s * 0.14, s * 0.1]);
    ctx.lineDashOffset = -time * s * 1.8;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = Math.max(1.5, s * 0.045);
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.54, s * 0.86, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Apply hover lift, lean angle, and squash/stretch
  ctx.translate(0, -hoverLift);
  ctx.rotate(opts.angle ?? 0);
  ctx.scale(opts.scaleX ?? 1, opts.scaleY ?? 1);

  // Speed-force golden afterimage ghost (The Flash)
  if ((!isBoarding && activity === 'speed_vibrations') || (isBoarding && style === 'dash')) {
    const jitterX = Math.sin(time * 42) * s * 0.07;
    ctx.save();
    ctx.globalAlpha = alpha * 0.34;
    ctx.translate(-s * 0.24 + jitterX, 0);
    drawCharacterBust(ctx, ch, 0, -s * 1.15, s, time, { drawTorso: true, drawCape: false });
    ctx.restore();
  }

  // Ground-based signature idle VFX underneath/around boots
  if (!isBoarding) {
    if (activity === 'hover_repulsor') {
      // Twin glowing boot thruster cones
      const flameH = s * (0.34 + Math.sin(time * 26) * 0.09);
      for (const lx of [-s * 0.16, s * 0.16]) {
        const g = ctx.createLinearGradient(lx, -s * 0.02, lx, flameH);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.35, ch.powerColor);
        g.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(lx - s * 0.09, -s * 0.02);
        ctx.lineTo(lx + s * 0.09, -s * 0.02);
        ctx.lineTo(lx, flameH);
        ctx.closePath();
        ctx.fill();
      }
    } else if (activity === 'water_swirl') {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = Math.max(2, s * 0.075);
      const waveA = time * 4;
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.06, s * (0.62 + Math.sin(waveA) * 0.08), s * 0.18, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#bae6fd';
      for (let i = 0; i < 5; i++) {
        const ang = waveA + i * 1.25;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * s * 0.58, -s * (0.15 + ((time * 1.4 + i * 0.3) % 1) * 0.85), Math.max(2, s * 0.05), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (activity === 'smash_flex') {
      const pulse = (time * 1.4) % 1;
      ctx.save();
      ctx.strokeStyle = ch.powerColor;
      ctx.globalAlpha = alpha * (1 - pulse) * 0.7;
      ctx.lineWidth = Math.max(2, s * 0.065);
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.02, s * (0.35 + pulse * 0.82), s * (0.1 + pulse * 0.2), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (activity === 'web_hang') {
      // Crisp web line rising upward to the sky
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
      ctx.lineWidth = Math.max(1.5, s * 0.04);
      ctx.beginPath();
      ctx.moveTo(s * 0.32, -s * 1.38 + breathe);
      ctx.lineTo(s * 0.58, -s * 3.8);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Animated Legs & Boots
  const legColor = ch.suitColor;
  const bootColor = ch.suitAccent || '#0f172a';
  const strokeW = Math.max(1.6, s * 0.055);
  const runCycle = isBoarding && phase === 'approach' ? Math.sin(time * 24) : 0;
  const airTuck = isBoarding && phase === 'airborne' ? (style === 'fly' ? -0.25 : 0.35) : 0;
  const legSpread = s * 0.16;
  const legTopY = -s * 0.62 + breathe;

  const drawLeg = (side: -1 | 1) => {
    const strideX = runCycle * s * 0.24 * side;
    const strideY = Math.max(0, runCycle * side) * s * 0.14;
    const fx = side * legSpread + strideX;
    const fy = -airTuck * s * 0.28 - strideY;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = s * 0.21;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(side * legSpread * 0.82, legTopY);
    ctx.lineTo(fx, fy - s * 0.08);
    ctx.stroke();
    ctx.strokeStyle = legColor;
    ctx.lineWidth = s * 0.15;
    ctx.beginPath();
    ctx.moveTo(side * legSpread * 0.82, legTopY);
    ctx.lineTo(fx, fy - s * 0.08);
    ctx.stroke();
    // Boot
    ctx.fillStyle = bootColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = strokeW * 0.85;
    ctx.beginPath();
    ctx.ellipse(fx + s * 0.05, fy - s * 0.02, s * 0.125, s * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  drawLeg(-1);
  drawLeg(1);

  // Subtle belt
  ctx.fillStyle = ch.suitAccent || '#fbbf24';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = strokeW * 0.7;
  ctx.beginPath();
  ctx.roundRect(-s * 0.22, -s * 0.68 + breathe, s * 0.44, s * 0.1, s * 0.04);
  ctx.fill();
  ctx.stroke();

  // Iconic Hero Bust (torso, cape, back accessory, detailed helmet/mask/hair/eyes)
  const idleHeadBob = !isBoarding ? Math.sin(time * 2.8) * 0.06 : 0;
  drawCharacterBust(ctx, ch, 0, -s * 1.12 + breathe, s * 1.02, time, {
    headAngle: idleHeadBob + (isBoarding ? 0.12 : 0),
    speedRatio: isBoarding ? 0.88 : activity === 'speed_vibrations' ? 0.95 : 0.25,
    drawTorso: true,
    drawCape: true,
  });

  // Animated Front Arm + Signature Activity Props & Effects
  const armWave = Math.sin(time * 4.5);
  const armRaiseY =
    !isBoarding &&
    (activity === 'lightning_summon' ||
      activity === 'web_hang' ||
      activity === 'stretch_ready' ||
      activity === 'smash_flex')
      ? -s * (1.35 + Math.abs(armWave) * 0.14)
      : !isBoarding && activity === 'magic_portal'
      ? -s * (1.02 + armWave * 0.06)
      : -s * (0.94 + Math.sin(time * 3.2) * 0.05);
  const armEndX =
    !isBoarding && activity === 'magic_portal'
      ? s * 0.56
      : !isBoarding && activity === 'stretch_ready'
      ? s * (0.44 + armWave * 0.08)
      : !isBoarding && activity === 'elastic_stretch'
      ? s * (0.58 + Math.abs(armWave) * 0.36)
      : s * 0.36;

  // Draw glowing front arm
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = s * 0.16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(s * 0.18, -s * 0.92 + breathe);
  ctx.lineTo(armEndX, armRaiseY + breathe);
  ctx.stroke();
  ctx.strokeStyle = ch.suitColor;
  ctx.lineWidth = s * 0.11;
  ctx.beginPath();
  ctx.moveTo(s * 0.18, -s * 0.92 + breathe);
  ctx.lineTo(armEndX, armRaiseY + breathe);
  ctx.stroke();

  // Signature hand/aura activity VFX when standing on Title screen
  if (!isBoarding) {
    if (activity === 'magic_portal') {
      ctx.save();
      ctx.translate(armEndX + s * 0.16, armRaiseY + breathe);
      ctx.rotate(time * 2.6);
      ctx.strokeStyle = ch.powerColor;
      ctx.lineWidth = Math.max(1.8, s * 0.05);
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(1.2, s * 0.032);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 4);
        ctx.strokeRect(-s * 0.22, -s * 0.22, s * 0.44, s * 0.44);
      }
      ctx.restore();
    } else if (activity === 'lightning_summon') {
      // Raised Mjolnir hammer / crackling sky bolts
      if (ch.id === 'thor') {
        ctx.save();
        ctx.translate(armEndX, armRaiseY + breathe - s * 0.14);
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = Math.max(1.4, s * 0.045);
        ctx.beginPath();
        ctx.roundRect(-s * 0.2, -s * 0.15, s * 0.4, s * 0.24, s * 0.05);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.strokeStyle = ch.powerColor;
      ctx.lineWidth = Math.max(2, s * 0.055);
      ctx.beginPath();
      const bx = armEndX + Math.sin(time * 22) * s * 0.08;
      ctx.moveTo(bx, armRaiseY + breathe - s * 0.12);
      ctx.lineTo(bx + s * 0.18, armRaiseY - s * 0.48);
      ctx.lineTo(bx - s * 0.08, armRaiseY - s * 0.78);
      ctx.lineTo(bx + s * 0.14, armRaiseY - s * 1.16);
      ctx.stroke();
      ctx.restore();
    } else if (activity === 'shield_salute') {
      ctx.save();
      ctx.translate(armEndX + s * 0.06, -s * 0.9 + breathe + Math.sin(time * 3) * s * 0.06);
      ctx.fillStyle = ch.id === 'captain_america' ? '#dc2626' : '#64748b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(1.4, s * 0.045);
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (ch.id === 'captain_america') {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.23, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1d4ed8';
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.13, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (activity === 'rings_orbit') {
      ctx.save();
      ctx.translate(0, -s * 0.98 + breathe);
      for (let i = 0; i < 6; i++) {
        const ang = time * 2.8 + (i * Math.PI * 2) / 6;
        const rx = Math.cos(ang) * s * 0.62;
        const ry = Math.sin(ang) * s * 0.22;
        ctx.strokeStyle = ch.powerColor;
        ctx.lineWidth = Math.max(2, s * 0.055);
        ctx.beginPath();
        ctx.arc(rx, ry, s * 0.11, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (activity === 'batarang_toss') {
      ctx.save();
      const toss = Math.sin(time * 3.4);
      ctx.translate(armEndX + s * 0.26, -s * 1.15 - Math.abs(toss) * s * 0.45);
      ctx.rotate(time * 9);
      ctx.fillStyle = ch.id === 'batman' ? '#0f172a' : ch.powerColor;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(1.2, s * 0.03);
      ctx.beginPath();
      ctx.moveTo(-s * 0.18, 0);
      ctx.quadraticCurveTo(0, -s * 0.08, s * 0.18, 0);
      ctx.quadraticCurveTo(0, s * 0.12, -s * 0.18, 0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (activity === 'blades_chaos') {
      // Kratos twin fiery chained Blades of Chaos swinging beside shoulders!
      ctx.save();
      const swing = Math.sin(time * 4.2) * 0.22;
      for (const side of [-1, 1]) {
        const bx = side * s * 0.56;
        const by = -s * 0.82 + Math.sin(time * 3.8 + side) * s * 0.1;
        // Glowing wrapped chain links
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = Math.max(1.8, s * 0.05);
        ctx.setLineDash([s * 0.06, s * 0.05]);
        ctx.beginPath();
        ctx.moveTo(side * s * 0.18, -s * 0.9 + breathe);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.setLineDash([]);
        // Curved fiery blade
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(side * (0.45 + swing));
        ctx.fillStyle = '#f97316';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.08);
        ctx.quadraticCurveTo(side * s * 0.34, -s * 0.22, side * s * 0.46, s * 0.05);
        ctx.quadraticCurveTo(side * s * 0.22, s * 0.08, 0, s * 0.06);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(side * s * 0.16, -s * 0.04, s * 0.045, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    } else if (activity === 'claw_slash') {
      ctx.save();
      ctx.translate(armEndX + s * 0.1, armRaiseY + breathe);
      ctx.strokeStyle = ch.id === 'wolverine' ? '#e2e8f0' : ch.powerColor;
      ctx.lineWidth = Math.max(1.8, s * 0.048);
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * s * 0.07);
        ctx.lineTo(s * 0.26, i * s * 0.09 - s * 0.08);
        ctx.stroke();
      }
      ctx.restore();
    } else if (activity === 'hover_repulsor') {
      ctx.save();
      ctx.fillStyle = ch.powerColor;
      ctx.beginPath();
      ctx.arc(armEndX, armRaiseY + breathe, s * (0.1 + Math.abs(Math.sin(time * 9)) * 0.05), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (activity === 'superman_hover') {
      if (ch.id === 'superman' && Math.sin(time * 2.5) > 0.35) {
        ctx.save();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = Math.max(2, s * 0.05);
        ctx.beginPath();
        ctx.moveTo(s * 0.12, -s * 1.15 + breathe);
        ctx.lineTo(s * 0.72, -s * 1.18 + breathe);
        ctx.stroke();
        ctx.restore();
      }
    } else if (activity === 'flora_grow') {
      ctx.save();
      ctx.fillStyle = '#4ade80';
      for (let i = 0; i < 4; i++) {
        const ang = time * 2.4 + i * 1.57;
        ctx.beginPath();
        ctx.ellipse(
          Math.cos(ang) * s * 0.5,
          -s * 0.95 + Math.sin(ang * 1.4) * s * 0.25,
          s * 0.08,
          s * 0.04,
          ang,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
    } else if (activity === 'speed_vibrations') {
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(1.6, s * 0.04);
      ctx.beginPath();
      ctx.moveTo(-s * 0.48, -s * 0.45);
      ctx.lineTo(-s * 0.22, -s * 0.58);
      ctx.lineTo(-s * 0.52, -s * 0.85);
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();
}
