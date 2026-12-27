import {
  BossBattleState,
  BossProjectile,
  HeroPowerBolt,
  VILLAINS,
  WreckedCarState,
} from './bosses';

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  if (Number.isNaN(num)) return `rgba(255,255,255,${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

/**
 * Draws the giant animated MCU & DCU villain boss with layered anatomy, sculpted helmets/faces,
 * distinct weapons, armor trim, glowing eyes, and calm punchy hit recoil.
 */
export function drawGiantBoss(
  ctx: CanvasRenderingContext2D,
  boss: BossBattleState,
  toSX: (wx: number) => number,
  toSY: (wy: number) => number,
  zoom: number
): void {
  if (boss.phase === 'inactive' || boss.phase === 'defeated' || boss.phase === 'car_repair_cine') return;
  const def = VILLAINS[boss.villainId];
  const t = boss.animTime;
  const scale = def.scale * (zoom / 28);
  const cx = toSX(boss.x);
  const cy = toSY(boss.y) + Math.sin(t * 2.1) * 5 * scale;

  // Smooth dissolve & subtle micro-recoil during cinematic finisher
  let alpha = 1;
  let extraShakeX = 0;
  let tilt = 0;
  if (boss.phase === 'finisher_cine') {
    const p = boss.finisher.elapsed / Math.max(0.01, boss.finisher.duration);
    if (boss.finisher.beat === 'strike') {
      extraShakeX = Math.sin(t * 36) * 3.5;
      tilt = 0.08;
    } else if (boss.finisher.beat === 'shatter') {
      const k = Math.max(0, Math.min(1, (p - 0.72) / 0.28));
      alpha = Math.max(0, 1 - k * 1.25);
      tilt = 0.14 + k * 0.28;
      extraShakeX = k * 28;
    }
  }
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx + extraShakeX, cy);
  ctx.rotate(tilt);

  // Colossal cosmic aura halo
  const auraR = (boss.telegraphTimer > 0 ? 118 : 98) * scale;
  const auraGrad = ctx.createRadialGradient(0, -18 * scale, 12 * scale, 0, -18 * scale, auraR);
  auraGrad.addColorStop(0, hexToRgba(def.glowColor, boss.telegraphTimer > 0 ? 0.56 : 0.28));
  auraGrad.addColorStop(0.52, hexToRgba(def.primaryColor, 0.18));
  auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.arc(0, -18 * scale, auraR, 0, Math.PI * 2);
  ctx.fill();

  // Back energy halo / cosmic planet rings (Galactus) / orbiting blades (Hela)
  const enraged = boss.hp <= boss.maxHp * 0.5;
  if (def.id === 'galactus') {
    ctx.save();
    ctx.translate(0, -18 * scale);
    ctx.strokeStyle = hexToRgba('#f0abfc', 0.48);
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.ellipse(0, 0, 96 * scale, 22 * scale, -0.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (def.id === 'hela') {
    // Floating emerald Necroswords fan behind Hela
    for (let i = -2; i <= 2; i++) {
      if (i === 0) continue;
      ctx.save();
      ctx.translate(i * 26 * scale, (-44 + Math.abs(i) * 8) * scale + Math.sin(t * 3 + i) * 5 * scale);
      ctx.rotate(i * 0.28);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.6 * scale;
      ctx.beginPath();
      ctx.moveTo(0, -34 * scale);
      ctx.lineTo(5 * scale, 8 * scale);
      ctx.lineTo(0, 18 * scale);
      ctx.lineTo(-5 * scale, 8 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else {
    ctx.save();
    ctx.translate(0, -24 * scale);
    ctx.strokeStyle = hexToRgba(enraged ? '#ef4444' : def.secondaryColor, boss.telegraphTimer > 0 ? 0.72 : 0.34);
    ctx.lineWidth = (enraged ? 3.0 : 2.0) * scale;
    ctx.beginPath();
    ctx.ellipse(0, 0, (66 + Math.sin(t * 4) * 5) * scale, (78 + Math.cos(t * 3.5) * 4) * scale, Math.sin(t * 0.8) * 0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Ground shadow directly beneath boss
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 68 * scale, 64 * scale, 14 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing Cape / Tentacles / Winged Glider layer
  if (def.id === 'hela' || def.id === 'darkseid' || def.id === 'galactus') {
    ctx.fillStyle = def.id === 'hela' ? '#061a14' : def.id === 'darkseid' ? '#1e293b' : '#2e1065';
    ctx.beginPath();
    ctx.moveTo(-40 * scale, -22 * scale);
    ctx.quadraticCurveTo(-82 * scale + Math.sin(t * 3.2) * 10 * scale, 36 * scale, -60 * scale, 74 * scale);
    ctx.lineTo(54 * scale, 72 * scale);
    ctx.quadraticCurveTo(86 * scale, 22 * scale, 38 * scale, -22 * scale);
    ctx.closePath();
    ctx.fill();
  } else if (def.id === 'brainiac') {
    // Articulated green-pink robotic tentacles
    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? -1 : 1;
      const idx = i % 2;
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 7 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(side * 22 * scale, 12 * scale);
      ctx.quadraticCurveTo(
        side * (66 + idx * 14) * scale,
        (idx === 0 ? -36 : 42) * scale + Math.sin(t * 4 + i) * 10 * scale,
        side * (88 + idx * 10) * scale,
        (idx === 0 ? -8 : 26) * scale + Math.cos(t * 3.5 + i) * 12 * scale
      );
      ctx.stroke();
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.arc(
        side * (88 + idx * 10) * scale,
        (idx === 0 ? -8 : 26) * scale + Math.cos(t * 3.5 + i) * 12 * scale,
        5 * scale,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  } else if (def.id === 'green_goblin') {
    // Sculpted winged Bat-Glider with dual blazing thrusters
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.moveTo(-74 * scale, 52 * scale);
    ctx.lineTo(-28 * scale, 36 * scale);
    ctx.lineTo(0, 46 * scale);
    ctx.lineTo(28 * scale, 36 * scale);
    ctx.lineTo(74 * scale, 52 * scale);
    ctx.lineTo(46 * scale, 66 * scale);
    ctx.lineTo(0, 56 * scale);
    ctx.lineTo(-46 * scale, 66 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(-38 * scale, 62 * scale, 13 * scale, 5.5 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse(38 * scale, 62 * scale, 13 * scale, 5.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.id === 'venom_boss') {
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 6.5 * scale;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const ang = -2.6 + i * 0.48 + Math.sin(t * 5 + i) * 0.2;
      ctx.beginPath();
      ctx.moveTo(0, -10 * scale);
      ctx.quadraticCurveTo(
        Math.cos(ang) * 62 * scale,
        Math.sin(ang) * 46 * scale - 18 * scale,
        Math.cos(ang + 0.25) * 90 * scale,
        Math.sin(ang + 0.25) * 60 * scale
      );
      ctx.stroke();
    }
  }

  // Towering Muscular / Armored Torso
  const torsoGrad = ctx.createLinearGradient(-50 * scale, -34 * scale, 50 * scale, 54 * scale);
  if (def.id === 'darkseid') {
    torsoGrad.addColorStop(0, '#475569');
    torsoGrad.addColorStop(0.55, '#1e293b');
    torsoGrad.addColorStop(1, '#09090b');
  } else if (def.id === 'doomsday') {
    torsoGrad.addColorStop(0, '#64748b');
    torsoGrad.addColorStop(0.6, '#334155');
    torsoGrad.addColorStop(1, '#1e293b');
  } else if (def.id === 'venom_boss') {
    torsoGrad.addColorStop(0, '#27272a');
    torsoGrad.addColorStop(0.4, '#09090b');
    torsoGrad.addColorStop(1, '#020617');
  } else {
    torsoGrad.addColorStop(0, def.primaryColor);
    torsoGrad.addColorStop(0.58, def.secondaryColor);
    torsoGrad.addColorStop(1, '#09090b');
  }
  ctx.fillStyle = torsoGrad;
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2.2 * scale;
  ctx.beginPath();
  ctx.moveTo(-50 * scale, -18 * scale);
  ctx.lineTo(50 * scale, -18 * scale);
  ctx.lineTo(36 * scale, 48 * scale);
  ctx.lineTo(-36 * scale, 48 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Giant Sculpted Shoulder Pauldrons
  ctx.fillStyle = def.id === 'thanos_boss' ? '#ca8a04' : def.primaryColor;
  ctx.beginPath();
  ctx.ellipse(-52 * scale, -14 * scale, 24 * scale, 19 * scale, -0.25, 0, Math.PI * 2);
  ctx.ellipse(52 * scale, -14 * scale, 24 * scale, 19 * scale, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Doomsday jagged bone spikes protruding from shoulders & chest
  if (def.id === 'doomsday') {
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.4 * scale;
    const spikes = [
      [-58, -28, -76, -48],
      [-42, -32, -52, -54],
      [58, -28, 76, -48],
      [42, -32, 52, -54],
      [-26, 4, -40, -14],
      [26, 4, 40, -14],
    ];
    for (const [x1, y1, x2, y2] of spikes) {
      ctx.beginPath();
      ctx.moveTo((x1 - 7) * scale, y1 * scale);
      ctx.lineTo(x2 * scale, y2 * scale);
      ctx.lineTo((x1 + 7) * scale, y1 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Iconic Chest Crest / Emblem / Core per Villain
  ctx.save();
  if (def.id === 'venom_boss') {
    // Bold White Symbiote Spider Crest
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 6 * scale, 10 * scale, 14 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.2 * scale;
    for (let s = -1; s <= 1; s += 2) {
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(s * 6 * scale, (i * 5 - 4) * scale);
        ctx.lineTo(s * 24 * scale, (i * 10 - 16) * scale);
        ctx.lineTo(s * 34 * scale, (i * 12 - 22) * scale);
        ctx.stroke();
      }
    }
  } else if (def.id === 'darkseid') {
    // Glowing Crimson Omega Symbol (Ω) on chest
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4.2 * scale;
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(0, 8 * scale, 14 * scale, Math.PI * 0.72, Math.PI * 0.28, false);
    ctx.moveTo(-16 * scale, 21 * scale);
    ctx.lineTo(-7 * scale, 21 * scale);
    ctx.moveTo(7 * scale, 21 * scale);
    ctx.lineTo(16 * scale, 21 * scale);
    ctx.stroke();
  } else if (def.id === 'brainiac') {
    // Pink Brainiac triple-diode triangle emblem
    ctx.fillStyle = '#ec4899';
    ctx.shadowColor = '#ec4899';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(0, -2 * scale, 5 * scale, 0, Math.PI * 2);
    ctx.arc(-9 * scale, 12 * scale, 5 * scale, 0, Math.PI * 2);
    ctx.arc(9 * scale, 12 * scale, 5 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.id === 'ultron') {
    // Glowing segmented crimson core reactor
    ctx.fillStyle = '#ef4444';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.moveTo(-14 * scale, 2 * scale);
    ctx.lineTo(14 * scale, 2 * scale);
    ctx.lineTo(9 * scale, 18 * scale);
    ctx.lineTo(-9 * scale, 18 * scale);
    ctx.closePath();
    ctx.fill();
  } else if (def.id === 'thanos_boss') {
    // Gold sculpted chest plates
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.6 * scale;
    ctx.beginPath();
    ctx.moveTo(-26 * scale, -10 * scale);
    ctx.lineTo(0, 14 * scale);
    ctx.lineTo(26 * scale, -10 * scale);
    ctx.stroke();
  } else {
    ctx.fillStyle = def.glowColor;
    ctx.shadowColor = def.glowColor;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(0, 8 * scale, 11 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Right-side weapon (Thanos double-bladed sword / Hela Necrosword)
  if (def.id === 'thanos_boss') {
    ctx.save();
    ctx.translate(60 * scale, 10 * scale + Math.sin(t * 2.5) * 4 * scale);
    ctx.rotate(-0.42);
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6 * scale;
    ctx.fillRect(-5 * scale, -56 * scale, 10 * scale, 112 * scale);
    ctx.strokeRect(-5 * scale, -56 * scale, 10 * scale, 112 * scale);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-7 * scale, -8 * scale, 14 * scale, 16 * scale);
    ctx.restore();
  }

  // Left Attack Hand / Gauntlet / Weapon
  const handY = 4 * scale + Math.sin(t * 4.2) * 7 * scale;
  const handX = boss.telegraphTimer > 0 ? -76 * scale : -62 * scale;
  ctx.save();
  if (def.id === 'thanos_boss') {
    // Detailed Golden Infinity Gauntlet with all 6 glowing stones
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.roundRect(handX - 18 * scale, handY - 16 * scale, 34 * scale, 36 * scale, 9 * scale);
    ctx.fill();
    ctx.stroke();
    const stones = ['#22c55e', '#3b82f6', '#a855f7', '#ef4444', '#f97316', '#fde047'];
    stones.forEach((sc, idx) => {
      ctx.fillStyle = sc;
      ctx.shadowColor = sc;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(handX - 10 * scale + (idx % 3) * 9 * scale, handY - 5 * scale + Math.floor(idx / 3) * 10 * scale, 3.6 * scale, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (def.id === 'green_goblin') {
    ctx.fillStyle = '#f97316';
    ctx.shadowColor = '#fb923c';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(handX, handY, 13 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(handX - 3.5 * scale, handY - 2 * scale, 2.5 * scale, 0, Math.PI * 2);
    ctx.arc(handX + 3.5 * scale, handY - 2 * scale, 2.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = boss.telegraphTimer > 0 ? '#ffffff' : def.glowColor;
    ctx.shadowColor = def.glowColor;
    ctx.shadowBlur = boss.telegraphTimer > 0 ? 26 : 14;
    ctx.beginPath();
    ctx.arc(handX, handY, (boss.telegraphTimer > 0 ? 18 : 12) * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Giant Sculpted Head & Iconic Silhouette per Villain
  ctx.save();
  ctx.translate(0, -48 * scale);

  if (def.id === 'galactus') {
    ctx.fillStyle = '#581c87';
    ctx.strokeStyle = '#f5d0fe';
    ctx.lineWidth = 2.4 * scale;
    ctx.beginPath();
    ctx.arc(0, 0, 29 * scale, 0, Math.PI * 2);
    ctx.fill();
    // Iconic horned wing crest helmet
    ctx.beginPath();
    ctx.moveTo(-26 * scale, -6 * scale);
    ctx.lineTo(-64 * scale, -48 * scale);
    ctx.lineTo(-24 * scale, -28 * scale);
    ctx.lineTo(-10 * scale, -62 * scale);
    ctx.lineTo(10 * scale, -62 * scale);
    ctx.lineTo(24 * scale, -28 * scale);
    ctx.lineTo(64 * scale, -48 * scale);
    ctx.lineTo(26 * scale, -6 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (def.id === 'darkseid') {
    // Cracked granite Apokolips face & sculpted helmet frame
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(-24 * scale, -28 * scale, 48 * scale, 52 * scale, 10 * scale);
    ctx.fill();
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.roundRect(-19 * scale, -18 * scale, 38 * scale, 34 * scale, 6 * scale);
    ctx.fill();
    // Stone cracks across jaw
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.moveTo(-12 * scale, 8 * scale);
    ctx.lineTo(-4 * scale, 16 * scale);
    ctx.moveTo(12 * scale, 8 * scale);
    ctx.lineTo(5 * scale, 15 * scale);
    ctx.stroke();
  } else if (def.id === 'doomsday') {
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(0, 0, 28 * scale, 0, Math.PI * 2);
    ctx.fill();
    // Jagged brow ridge & bone crown
    ctx.fillStyle = '#e2e8f0';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo((i * 10 - 5) * scale, -18 * scale);
      ctx.lineTo(i * 12 * scale, (-44 + Math.abs(i) * 4) * scale);
      ctx.lineTo((i * 10 + 5) * scale, -18 * scale);
      ctx.closePath();
      ctx.fill();
    }
  } else if (def.id === 'brainiac') {
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(0, -2 * scale, 26 * scale, 0, Math.PI * 2);
    ctx.fill();
    // Glowing pink cranial diodes
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.arc(-10 * scale, -14 * scale, 4 * scale, 0, Math.PI * 2);
    ctx.arc(0, -18 * scale, 4.5 * scale, 0, Math.PI * 2);
    ctx.arc(10 * scale, -14 * scale, 4 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.id === 'dormammu') {
    for (let i = 0; i < 8; i++) {
      const ang = -Math.PI + (i / 7) * Math.PI;
      const fl = (42 + Math.sin(t * 10 + i * 1.9) * 9) * scale;
      ctx.fillStyle = i % 2 === 0 ? '#f97316' : '#e879f9';
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * 20 * scale, Math.sin(ang) * fl * 0.65 - 12 * scale, 16 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.arc(0, 0, 26 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.id === 'hela') {
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, 0, 22 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 4.6 * scale;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 6 * scale, -16 * scale);
      ctx.quadraticCurveTo(i * 18 * scale, -34 * scale, i * 20 * scale, (-54 - Math.abs(i) * 4) * scale);
      ctx.stroke();
    }
  } else if (def.id === 'green_goblin') {
    // Purple hood + sculpted sharp-eared green goblin mask
    ctx.fillStyle = '#6b21a8';
    ctx.beginPath();
    ctx.arc(0, -4 * scale, 29 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.moveTo(-24 * scale, -6 * scale);
    ctx.lineTo(-34 * scale, -18 * scale);
    ctx.lineTo(-16 * scale, -22 * scale);
    ctx.lineTo(16 * scale, -22 * scale);
    ctx.lineTo(34 * scale, -18 * scale);
    ctx.lineTo(24 * scale, -6 * scale);
    ctx.lineTo(0, 24 * scale);
    ctx.closePath();
    ctx.fill();
  } else if (def.id === 'thanos_boss') {
    // Sculpted gold helmet over scarred purple chin
    ctx.fillStyle = '#7c3aed';
    ctx.beginPath();
    ctx.arc(0, 2 * scale, 26 * scale, 0, Math.PI * 2);
    ctx.fill();
    // Vertical chin ridges
    ctx.strokeStyle = '#4c1d95';
    ctx.lineWidth = 1.6 * scale;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 4.2 * scale, 10 * scale);
      ctx.lineTo(i * 3.8 * scale, 24 * scale);
      ctx.stroke();
    }
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(0, -10 * scale, 27 * scale, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-27 * scale, -12 * scale, 54 * scale, 7 * scale);
  } else {
    // Ultron / Venom
    ctx.fillStyle = def.id === 'ultron' ? '#94a3b8' : '#09090b';
    ctx.beginPath();
    ctx.arc(0, 0, 27 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = def.id === 'ultron' ? '#e2e8f0' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2 * scale;
    ctx.stroke();
  }

  // Fierce Glowing Eyes
  ctx.save();
  const eyeColor =
    def.id === 'darkseid' || def.id === 'ultron' || def.id === 'dormammu'
      ? '#ef4444'
      : def.id === 'venom_boss'
      ? '#ffffff'
      : def.id === 'galactus'
      ? '#fef08a'
      : def.id === 'doomsday'
      ? '#4ade80'
      : def.glowColor;
  ctx.fillStyle = eyeColor;
  ctx.shadowColor = eyeColor;
  ctx.shadowBlur = 16;
  if (def.id === 'venom_boss') {
    ctx.beginPath();
    ctx.moveTo(-20 * scale, -4 * scale);
    ctx.quadraticCurveTo(-8 * scale, -18 * scale, -2 * scale, -2 * scale);
    ctx.quadraticCurveTo(-12 * scale, 3 * scale, -20 * scale, -4 * scale);
    ctx.moveTo(20 * scale, -4 * scale);
    ctx.quadraticCurveTo(8 * scale, -18 * scale, 2 * scale, -2 * scale);
    ctx.quadraticCurveTo(12 * scale, 3 * scale, 20 * scale, -4 * scale);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(-9.5 * scale, -4 * scale, 6.2 * scale, 3.2 * scale, 0.2, 0, Math.PI * 2);
    ctx.ellipse(9.5 * scale, -4 * scale, 6.2 * scale, 3.2 * scale, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Venom serrated jaws / Ultron crimson speaker grille / Green Goblin manic grin
  if (def.id === 'venom_boss') {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(0, 12 * scale, 17 * scale, 7.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 4.4 * scale - 2 * scale, 6 * scale);
      ctx.lineTo(i * 4.4 * scale, 15 * scale);
      ctx.lineTo(i * 4.4 * scale + 2 * scale, 6 * scale);
      ctx.fill();
    }
  } else if (def.id === 'ultron') {
    ctx.fillStyle = '#ef4444';
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect((i * 5 - 1.5) * scale, 7 * scale, 3 * scale, 8 * scale);
    }
  } else if (def.id === 'green_goblin') {
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.6 * scale;
    ctx.beginPath();
    ctx.arc(0, 6 * scale, 11 * scale, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle Telegraph Ring when villain is charging an attack
  if (boss.telegraphTimer > 0) {
    const r = (42 + (1 - boss.telegraphTimer / 0.55) * 58) * scale;
    ctx.strokeStyle = hexToRgba('#fef08a', Math.min(0.85, boss.telegraphTimer * 1.8));
    ctx.lineWidth = 2.6 * scale;
    ctx.beginPath();
    ctx.arc(-60 * scale, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Hit-Flash overlay
  if (boss.hitFlash > 0.05) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 255, 255, ${boss.hitFlash * 0.48})`;
    ctx.beginPath();
    ctx.ellipse(0, -10 * scale, 64 * scale, 78 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawBossProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: BossProjectile[],
  toSX: (wx: number) => number,
  toSY: (wy: number) => number,
  zoom: number
): void {
  for (const p of projectiles) {
    const sx = toSX(p.x);
    const sy = toSY(p.y);
    const r = Math.max(8, p.radius * zoom * 0.85);
    ctx.save();
    ctx.translate(sx, sy);

    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.9);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.32, p.color);
    g.addColorStop(0.7, hexToRgba(p.glow, 0.5));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    if (p.style === 'necrosword' || p.style === 'bone_spike') {
      ctx.rotate(Math.atan2(-p.vy, p.vx));
      ctx.fillStyle = p.style === 'bone_spike' ? '#e2e8f0' : p.color;
      ctx.beginPath();
      ctx.moveTo(r * 1.65, 0);
      ctx.lineTo(-r, -r * 0.46);
      ctx.lineTo(-r * 0.55, 0);
      ctx.lineTo(-r, r * 0.46);
      ctx.closePath();
      ctx.fill();
    } else if (p.style === 'omega_beam') {
      ctx.rotate(Math.atan2(-p.vy, p.vx));
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-r * 1.6, -r * 0.34, r * 3.2, r * 0.68);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-r * 1.4, -r * 0.14, r * 2.8, r * 0.28);
    } else if (p.style === 'pumpkin_bomb') {
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-r * 0.25, -r * 0.15, r * 0.18, 0, Math.PI * 2);
      ctx.arc(r * 0.25, -r * 0.15, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

export function drawHeroPowerBolts(
  ctx: CanvasRenderingContext2D,
  bolts: HeroPowerBolt[],
  toSX: (wx: number) => number,
  toSY: (wy: number) => number,
  zoom: number
): void {
  for (const b of bolts) {
    const sx = toSX(b.x);
    const sy = toSY(b.y);
    const r = Math.max(8, b.radius * zoom);
    ctx.save();
    ctx.translate(sx, sy);

    const streak = ctx.createLinearGradient(-r * 4.2, 0, r, 0);
    streak.addColorStop(0, 'rgba(255,255,255,0)');
    streak.addColorStop(0.5, hexToRgba(b.secondary, 0.55));
    streak.addColorStop(1, b.color);
    ctx.fillStyle = streak;
    ctx.beginPath();
    ctx.ellipse(-r * 1.4, 0, r * 2.6, r * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

export function drawWreckedCar(
  ctx: CanvasRenderingContext2D,
  wreck: WreckedCarState,
  toSX: (wx: number) => number,
  toSY: (wy: number) => number,
  zoom: number,
  time: number
): void {
  if (!wreck.active) return;
  const sx = toSX(wreck.x);
  const sy = toSY(wreck.y);
  const s = zoom / 28;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-wreck.angle);

  for (let i = 0; i < 4; i++) {
    const ph = (time * 1.4 + i * 0.25) % 1;
    const smokeY = -20 * s - ph * 64 * s;
    const smokeX = Math.sin(time * 2 + i * 2) * 14 * s + (i - 1.5) * 10 * s;
    ctx.fillStyle = `rgba(30, 41, 59, ${(1 - ph) * 0.52})`;
    ctx.beginPath();
    ctx.arc(smokeX, smokeY, (12 + ph * 16) * s, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.roundRect(-48 * s, -16 * s, 96 * s, 26 * s, 7 * s);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = Math.sin(time * 16) > 0 ? '#f97316' : '#facc15';
  ctx.beginPath();
  ctx.moveTo(14 * s, -16 * s);
  ctx.lineTo(26 * s, (-38 - Math.sin(time * 20) * 5) * s);
  ctx.lineTo(38 * s, -16 * s);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.arc(-30 * s, 12 * s, 13 * s, 0, Math.PI * 2);
  ctx.arc(30 * s, 15 * s, 11 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws the 3-second Hero Magic Car Repair sequence: swirling arcane rune circle,
 * ascending hero-colored repair sparks, floating chassis lift & gleaming metallic restoration!
 */
export function drawMagicCarRepair(
  ctx: CanvasRenderingContext2D,
  carSX: number,
  carSY: number,
  heroSX: number,
  heroSY: number,
  zoom: number,
  progress: number,
  primary: string,
  secondary: string,
  time: number
): void {
  const p = Math.max(0, Math.min(1, progress));
  const s = zoom / 28;
  const runeAlpha = Math.sin(Math.min(1, p / 0.78) * Math.PI) * 0.92;

  ctx.save();
  // Energy ribbon streaming from hero's outstretched hands into the car
  if (p < 0.78 && runeAlpha > 0.05) {
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createLinearGradient(heroSX, heroSY - 24 * s, carSX, carSY - 8 * s);
    grad.addColorStop(0, primary);
    grad.addColorStop(0.5, '#ffffff');
    grad.addColorStop(1, secondary);
    ctx.strokeStyle = grad;
    ctx.lineWidth = (5 + Math.sin(time * 20) * 1.8) * s;
    ctx.beginPath();
    ctx.moveTo(heroSX + 12 * s, heroSY - 28 * s);
    ctx.quadraticCurveTo(
      (heroSX + carSX) * 0.5,
      Math.min(heroSY, carSY) - 52 * s,
      carSX,
      carSY - 10 * s
    );
    ctx.stroke();

    // Rotating arcane magic rune circle beneath & around the car
    ctx.translate(carSX, carSY + 4 * s);
    ctx.save();
    ctx.scale(1, 0.34);
    ctx.rotate(time * 2.2);
    ctx.strokeStyle = hexToRgba(primary, runeAlpha);
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 82 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(secondary, runeAlpha * 0.9);
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 62 * s, 0, Math.PI * 2);
    ctx.stroke();
    // Runic star geometry
    for (let i = 0; i < 6; i++) {
      const a1 = (i / 6) * Math.PI * 2;
      const a2 = ((i + 2) / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a1) * 76 * s, Math.sin(a1) * 76 * s);
      ctx.lineTo(Math.cos(a2) * 76 * s, Math.sin(a2) * 76 * s);
      ctx.stroke();
    }
    ctx.restore();

    // Ascending luminous magic repair sparks
    for (let i = 0; i < 14; i++) {
      const ph = (time * 1.45 + i * 0.071) % 1;
      const ang = i * 1.7 + time * 1.5;
      const rx = Math.cos(ang) * (46 + (i % 3) * 14) * s;
      const ry = -ph * 96 * s;
      ctx.fillStyle = i % 2 === 0 ? primary : secondary;
      ctx.globalAlpha = (1 - ph) * runeAlpha;
      ctx.beginPath();
      ctx.arc(rx, ry, (3.2 + (1 - ph) * 2.5) * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Pristine completion flash right as the chassis seals at ~72%
  if (p > 0.62 && p < 0.85) {
    const k = Math.sin(((p - 0.62) / 0.23) * Math.PI);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fg = ctx.createRadialGradient(carSX, carSY - 8 * s, 6, carSX, carSY - 8 * s, 110 * s);
    fg.addColorStop(0, `rgba(255,255,255,${k * 0.72})`);
    fg.addColorStop(0.5, hexToRgba(primary, k * 0.45));
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(carSX, carSY - 8 * s, 110 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.restore();
}

/**
 * Draws the dramatic 3-beat cinematic finishing move VFX + cinema black letterbox bars.
 */
export function drawFinisherCinematicOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  boss: BossBattleState,
  heroSX: number,
  heroSY: number,
  bossSX: number,
  bossSY: number,
  letterbox: number
): void {
  if (boss.phase !== 'finisher_cine') return;
  const f = boss.finisher;
  const p = Math.max(0, Math.min(1, f.elapsed / Math.max(0.01, f.duration)));

  const vig = ctx.createRadialGradient(width * 0.5, height * 0.5, width * 0.16, width * 0.5, height * 0.5, width * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2,6,23,0.65)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  if (f.beat === 'charge') {
    const k = Math.min(1, p / 0.34);
    const orbR = 16 + k * 70;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(heroSX, heroSY - 28, 6, heroSX, heroSY - 28, orbR * 1.9);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.28, f.heroPowerColor);
    g.addColorStop(0.65, hexToRgba(f.heroSecondary, 0.45));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(heroSX, heroSY - 28, orbR * 1.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = hexToRgba(f.heroPowerColor, 0.65);
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + f.elapsed * 3.0;
      const r1 = orbR * 0.65;
      const r2 = orbR + 88 + Math.sin(f.elapsed * 16 + i) * 24;
      ctx.beginPath();
      ctx.moveTo(heroSX + Math.cos(a) * r1, heroSY - 28 + Math.sin(a) * r1);
      ctx.lineTo(heroSX + Math.cos(a) * r2, heroSY - 28 + Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();
  } else if (f.beat === 'strike') {
    const k = Math.min(1, (p - 0.34) / 0.38);
    const angle = Math.atan2(bossSY - (heroSY - 28), bossSX - heroSX);
    const len = Math.hypot(bossSX - heroSX, bossSY - (heroSY - 28)) * Math.min(1.4, 0.65 + k * 1.5);
    const beamH = 42 + Math.sin(f.elapsed * 34) * 10;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(heroSX, heroSY - 28);
    ctx.rotate(angle);

    const bg = ctx.createLinearGradient(0, -beamH * 1.35, 0, beamH * 1.35);
    bg.addColorStop(0, 'rgba(0,0,0,0)');
    bg.addColorStop(0.28, f.heroPowerColor);
    bg.addColorStop(0.5, '#ffffff');
    bg.addColorStop(0.72, f.heroSecondary);
    bg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, -beamH * 1.35, len, beamH * 2.7);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, -beamH * 0.34, len, beamH * 0.68);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(bossSX, bossSY, 34 + k * 136, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else {
    const k = Math.max(0, Math.min(1, (p - 0.72) / 0.28));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flash = Math.max(0, 1 - k * 2.3);
    if (flash > 0.02) {
      ctx.fillStyle = `rgba(255,255,255,${flash * 0.42})`;
      ctx.fillRect(0, 0, width, height);
    }
    const r = 40 + k * 280;
    ctx.strokeStyle = hexToRgba(f.heroPowerColor, Math.max(0, 1 - k));
    ctx.lineWidth = Math.max(2, (1 - k) * 14);
    ctx.beginPath();
    ctx.arc(bossSX, bossSY, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(f.heroSecondary, Math.max(0, 1 - k));
    ctx.lineWidth = Math.max(1.5, (1 - k) * 9);
    ctx.beginPath();
    ctx.arc(bossSX, bossSY, r * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const barH = Math.round(height * 0.11 * Math.max(0, Math.min(1, letterbox)));
  if (barH > 0) {
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, width, barH);
    ctx.fillRect(0, height - barH, width, barH);
  }
}
