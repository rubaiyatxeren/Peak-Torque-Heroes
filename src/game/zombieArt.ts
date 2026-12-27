import type { MapDef, Obstacle, ScenicProp } from './types';
import type { ZombieEntity } from './zombies';

/**
 * Draws atmospheric distant walking horrors stalking across foggy hills on creepy maps.
 */
export function drawCreepyWalkers(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camX: number,
  time: number,
  map: MapDef
): void {
  if (!map.hasCreepyWalkers && map.propKind !== 'creepy') return;

  ctx.save();
  const horizonBase = height * 0.69;
  const fogColor = map.mountainNear;
  const glowColor = map.strataColor || '#ef4444';
  const count = 4;

  for (let i = 0; i < count; i++) {
    const speed = 14 + (i % 3) * 9;
    const parallax = 0.22 + (i % 2) * 0.14;
    const span = width + 420;
    const dir = i % 2 === 0 ? 1 : -1;
    const rawX = (i * 390 + time * speed * dir - camX * 14 * parallax) % span;
    const sx = ((rawX + span) % span) - 210;
    const sy = horizonBase + Math.sin(sx * 0.008 + i * 2.1) * 18;
    const s = 0.72 + (i % 3) * 0.26;
    const walk = time * (2.6 + (i % 2) * 1.1) + i * 1.7;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(dir * s, s);
    ctx.fillStyle = fogColor;
    ctx.strokeStyle = fogColor;
    ctx.globalAlpha = 0.78;

    if (i % 3 === 0) {
      // Towering slender stilt-stalker slowly striding through mist
      const legA = Math.sin(walk) * 20;
      const legB = Math.sin(walk + Math.PI) * 20;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-8, -86);
      ctx.lineTo(-14 + legA * 0.5, -42);
      ctx.lineTo(-6 + legA, 6);
      ctx.moveTo(8, -86);
      ctx.lineTo(14 + legB * 0.5, -42);
      ctx.lineTo(8 + legB, 6);
      ctx.stroke();

      // Hunched torso & long swinging arms
      ctx.beginPath();
      ctx.ellipse(2, -104, 15, 24, 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(12, -112);
      ctx.lineTo(28 + Math.sin(walk + 1.2) * 10, -76);
      ctx.lineTo(34 + Math.sin(walk + 1.2) * 14, -44);
      ctx.moveTo(-6, -110);
      ctx.lineTo(-18 - Math.sin(walk) * 9, -74);
      ctx.stroke();

      // Antlered skull head + glowing eyes
      ctx.beginPath();
      ctx.arc(10, -132, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(6, -140);
      ctx.lineTo(-4, -158);
      ctx.lineTo(-12, -152);
      ctx.moveTo(14, -140);
      ctx.lineTo(22, -159);
      ctx.lineTo(30, -152);
      ctx.stroke();

      ctx.fillStyle = glowColor;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(14, -133, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (i % 3 === 1) {
      // Multi-legged skittering spider-horror crawling over ridge
      const bob = Math.abs(Math.sin(walk * 1.4)) * 5;
      ctx.beginPath();
      ctx.ellipse(0, -32 - bob, 32, 15, 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      for (let l = -1; l <= 1; l++) {
        const lift = Math.sin(walk * 1.8 + l * 1.9) * 8;
        ctx.beginPath();
        ctx.moveTo(l * 16, -28 - bob);
        ctx.lineTo(l * 28 + 10, -52 - lift);
        ctx.lineTo(l * 36 + 14, 4);
        ctx.stroke();
      }
      ctx.fillStyle = glowColor;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.arc(24, -34 - bob, 2.4, 0, Math.PI * 2);
      ctx.arc(20, -29 - bob, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Giant shambling spore-brute with pulsing plant sacks on its back
      const sway = Math.sin(walk * 0.9) * 6;
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-12, -52);
      ctx.lineTo(-16 + Math.sin(walk) * 14, 6);
      ctx.moveTo(12, -52);
      ctx.lineTo(14 + Math.sin(walk + Math.PI) * 14, 6);
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(sway * 0.4, -74, 28, 30, 0.16, 0, Math.PI * 2);
      ctx.fill();
      // Glowing fungal pods on spine
      ctx.fillStyle = glowColor;
      ctx.globalAlpha = 0.48 + Math.sin(time * 3 + i) * 0.18;
      ctx.beginPath();
      ctx.arc(-10 + sway * 0.4, -98, 9, 0, Math.PI * 2);
      ctx.arc(6 + sway * 0.4, -104, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
  ctx.restore();
}

/**
 * Draws creepy botanical, bone, and brutal gothic roadside props.
 */
export function drawCreepyProp(
  ctx: CanvasRenderingContext2D,
  p: ScenicProp,
  sx: number,
  sy: number,
  s: number,
  time: number,
  map: MapDef
): boolean {
  const accent = map.strataColor || '#a3e635';
  switch (p.kind) {
    case 'carnivore_plant': {
      const sway = Math.sin(time * 2.4 + p.x) * s * 0.18;
      const snap = Math.max(0, Math.sin(time * 3.1 + p.x * 1.7));
      const jawOpen = 0.25 + snap * 0.48;
      // Thorned vine stem
      ctx.strokeStyle = '#1f3d1f';
      ctx.lineWidth = Math.max(4, s * 0.22);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy + 2);
      ctx.quadraticCurveTo(sx - s * 0.35, sy - s * 1.0, sx + sway, sy - s * 1.9);
      ctx.stroke();

      // Base curled spiky leaves
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.ellipse(sx - s * 0.36, sy - s * 0.12, s * 0.46, s * 0.14, -0.32, 0, Math.PI * 2);
      ctx.ellipse(sx + s * 0.38, sy - s * 0.12, s * 0.46, s * 0.14, 0.34, 0, Math.PI * 2);
      ctx.fill();

      // Snapping toothed maw head
      ctx.save();
      ctx.translate(sx + sway, sy - s * 1.9);
      ctx.rotate(Math.sin(time * 1.8 + p.x) * 0.14 - 0.18);
      // Upper jaw
      ctx.save();
      ctx.rotate(-jawOpen);
      ctx.fillStyle = '#166534';
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.56, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.42, Math.PI, 0);
      ctx.fill();
      // White fangs
      ctx.fillStyle = '#fef9c3';
      for (let t = -2; t <= 2; t++) {
        const fx = t * s * 0.18;
        ctx.beginPath();
        ctx.moveTo(fx - s * 0.05, 0);
        ctx.lineTo(fx, s * 0.16);
        ctx.lineTo(fx + s * 0.05, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      // Lower jaw
      ctx.save();
      ctx.rotate(jawOpen * 0.72);
      ctx.fillStyle = '#15803d';
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.54, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      for (let t = -2; t <= 2; t++) {
        const fx = t * s * 0.18;
        ctx.beginPath();
        ctx.moveTo(fx - s * 0.045, 0);
        ctx.lineTo(fx, -s * 0.14);
        ctx.lineTo(fx + s * 0.045, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
      return true;
    }

    case 'eyeball_stalk': {
      const sway = Math.sin(time * 1.9 + p.x * 0.9) * s * 0.2;
      const blink = Math.sin(time * 1.3 + p.x * 2.1) > 0.92;
      ctx.strokeStyle = '#3b0764';
      ctx.lineWidth = Math.max(4, s * 0.2);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy + 2);
      ctx.bezierCurveTo(sx + s * 0.35, sy - s * 0.8, sx - s * 0.25, sy - s * 1.4, sx + sway, sy - s * 1.85);
      ctx.stroke();

      const ex = sx + sway;
      const ey = sy - s * 1.9;
      ctx.fillStyle = '#4c0519';
      ctx.beginPath();
      ctx.arc(ex, ey, s * 0.44, 0, Math.PI * 2);
      ctx.fill();

      if (!blink) {
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.arc(ex, ey, s * 0.32, 0, Math.PI * 2);
        ctx.fill();
        const lookX = Math.sin(time * 2.1 + p.x) * s * 0.09;
        ctx.fillStyle = p.variant === 0 ? '#dc2626' : '#84cc16';
        ctx.beginPath();
        ctx.arc(ex + lookX, ey, s * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#09090b';
        ctx.beginPath();
        ctx.ellipse(ex + lookX, ey, s * 0.06, s * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(ex - s * 0.3, ey);
        ctx.lineTo(ex + s * 0.3, ey);
        ctx.stroke();
      }
      return true;
    }

    case 'rib_arch': {
      ctx.strokeStyle = '#d6d3d1';
      ctx.lineWidth = Math.max(4, s * 0.19);
      ctx.lineCap = 'round';
      for (let r = 0; r < 3; r++) {
        const ox = (r - 1) * s * 0.48;
        const h = s * (1.55 + (r === 1 ? 0.3 : 0));
        ctx.beginPath();
        ctx.moveTo(sx + ox - s * 0.25, sy + 2);
        ctx.quadraticCurveTo(sx + ox - s * 0.6, sy - h, sx + ox + s * 0.12, sy - h - s * 0.15);
        ctx.stroke();
      }
      // Subtle blood/moss stain on rib base
      ctx.fillStyle = map.id === 'bone_orchard' ? 'rgba(148,163,184,0.35)' : 'rgba(185,28,28,0.38)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, s * 0.72, s * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
      return true;
    }

    case 'dead_oak': {
      ctx.strokeStyle = '#18181b';
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(6, s * 0.34);
      ctx.beginPath();
      ctx.moveTo(sx, sy + 2);
      ctx.quadraticCurveTo(sx - s * 0.18, sy - s * 1.1, sx + s * 0.08, sy - s * 2.1);
      ctx.stroke();
      // Gnarled skeletal branches
      ctx.lineWidth = Math.max(2.5, s * 0.13);
      ctx.beginPath();
      ctx.moveTo(sx - s * 0.02, sy - s * 1.35);
      ctx.lineTo(sx - s * 0.78, sy - s * 1.9);
      ctx.lineTo(sx - s * 1.05, sy - s * 2.3);
      ctx.moveTo(sx + s * 0.05, sy - s * 1.65);
      ctx.lineTo(sx + s * 0.72, sy - s * 2.15);
      ctx.lineTo(sx + s * 1.02, sy - s * 2.5);
      ctx.moveTo(sx + s * 0.06, sy - s * 2.05);
      ctx.lineTo(sx - s * 0.25, sy - s * 2.7);
      ctx.stroke();
      // Glowing hollow eyes inside trunk
      ctx.fillStyle = accent;
      const flicker = 0.6 + 0.4 * Math.sin(time * 4.2 + p.x);
      ctx.globalAlpha = flicker;
      ctx.beginPath();
      ctx.arc(sx - s * 0.12, sy - s * 1.08, Math.max(2, s * 0.06), 0, Math.PI * 2);
      ctx.arc(sx + s * 0.06, sy - s * 1.08, Math.max(2, s * 0.06), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      return true;
    }

    case 'spore_pod': {
      const pulse = 1 + Math.sin(time * 3.6 + p.x) * 0.12;
      ctx.fillStyle = '#292524';
      ctx.fillRect(sx - s * 0.11, sy - s * 0.9, s * 0.22, s * 0.95);
      ctx.fillStyle = p.variant === 0 ? '#581c87' : '#365314';
      ctx.beginPath();
      ctx.ellipse(sx, sy - s * 1.02, s * 0.68 * pulse, s * 0.34 * pulse, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(sx - s * 0.25, sy - s * 1.15, s * 0.1, 0, Math.PI * 2);
      ctx.arc(sx + s * 0.14, sy - s * 1.22, s * 0.12, 0, Math.PI * 2);
      ctx.arc(sx + s * 0.34, sy - s * 1.08, s * 0.08, 0, Math.PI * 2);
      ctx.fill();
      return true;
    }

    case 'tombstone': {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(p.variant === 0 ? -0.09 : p.variant === 1 ? 0.1 : 0.02);
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.36, 2);
      ctx.lineTo(-s * 0.36, -s * 0.85);
      ctx.arc(0, -s * 0.85, s * 0.36, Math.PI, 0);
      ctx.lineTo(s * 0.36, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.96);
      ctx.lineTo(0, -s * 0.42);
      ctx.moveTo(-s * 0.18, -s * 0.78);
      ctx.lineTo(s * 0.18, -s * 0.78);
      ctx.stroke();
      ctx.restore();
      return true;
    }

    default:
      return false;
  }
}

/**
 * Draws creepy road obstacles (zombie, crawler_horror, carnivore_walker).
 */
export function drawCreepyObstacle(
  ctx: CanvasRenderingContext2D,
  o: Obstacle,
  r: number,
  lw: number,
  time: number,
  flash: boolean
): boolean {
  if (o.kind === 'zombie') {
    const walk = Math.sin(o.animPhase * 1.3);
    // Legs
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = Math.max(4, r * 0.24);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.18, r * 0.18);
    ctx.lineTo(-r * 0.28 + walk * r * 0.26, r * 0.86);
    ctx.moveTo(r * 0.16, r * 0.18);
    ctx.lineTo(r * 0.24 - walk * r * 0.26, r * 0.86);
    ctx.stroke();
    // Tattered coat torso
    ctx.fillStyle = flash ? '#ffffff' : '#334155';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.roundRect(-r * 0.34, -r * 0.42, r * 0.68, r * 0.68, r * 0.14);
    ctx.fill();
    ctx.stroke();
    // Outstretched zombie arms
    ctx.strokeStyle = flash ? '#ffffff' : '#65a30d';
    ctx.lineWidth = Math.max(4, r * 0.2);
    ctx.beginPath();
    ctx.moveTo(r * 0.2, -r * 0.22);
    ctx.lineTo(r * 0.82, -r * 0.16 + walk * r * 0.1);
    ctx.moveTo(r * 0.12, -r * 0.1);
    ctx.lineTo(r * 0.68, r * 0.05 - walk * r * 0.08);
    ctx.stroke();
    // Rotten skull head
    ctx.fillStyle = flash ? '#ffffff' : '#84cc16';
    ctx.beginPath();
    ctx.arc(r * 0.08, -r * 0.66, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Glowing eyes & blood mouth
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(r * 0.22, -r * 0.72, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(r * 0.1, -r * 0.54, r * 0.22, r * 0.09);
    return true;
  }

  if (o.kind === 'crawler_horror') {
    const scuttle = Math.sin(o.animPhase * 2.2);
    ctx.strokeStyle = '#3f071f';
    ctx.lineWidth = Math.max(3, r * 0.15);
    ctx.lineCap = 'round';
    for (let l = -1; l <= 1; l++) {
      const swing = (l % 2 === 0 ? scuttle : -scuttle) * r * 0.22;
      ctx.beginPath();
      ctx.moveTo(l * r * 0.32, r * 0.05);
      ctx.lineTo(l * r * 0.55 + swing, -r * 0.38);
      ctx.lineTo(l * r * 0.72 + swing, r * 0.78);
      ctx.stroke();
    }
    ctx.fillStyle = flash ? '#ffffff' : '#fda4af';
    ctx.strokeStyle = '#4c0519';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.05, r * 0.74, r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(r * 0.42, -r * 0.02, r * 0.1, 0, Math.PI * 2);
    ctx.arc(r * 0.28, -r * 0.1, r * 0.07, 0, Math.PI * 2);
    ctx.fill();
    return true;
  }

  if (o.kind === 'carnivore_walker') {
    const chomp = 0.22 + Math.abs(Math.sin(time * 7 + o.animPhase)) * 0.45;
    // Root legs walking
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = Math.max(4, r * 0.2);
    ctx.lineCap = 'round';
    const leg = Math.sin(o.animPhase * 1.4) * r * 0.28;
    ctx.beginPath();
    ctx.moveTo(-r * 0.22, r * 0.1);
    ctx.lineTo(-r * 0.34 + leg, r * 0.85);
    ctx.moveTo(r * 0.22, r * 0.1);
    ctx.lineTo(r * 0.34 - leg, r * 0.85);
    ctx.stroke();
    // Upper jaw
    ctx.save();
    ctx.rotate(-chomp);
    ctx.fillStyle = flash ? '#ffffff' : '#16a34a';
    ctx.strokeStyle = '#052e16';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.68, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef9c3';
    for (let t = -2; t <= 2; t++) {
      ctx.beginPath();
      ctx.moveTo(t * r * 0.2 - r * 0.06, 0);
      ctx.lineTo(t * r * 0.2, r * 0.2);
      ctx.lineTo(t * r * 0.2 + r * 0.06, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Lower jaw
    ctx.save();
    ctx.rotate(chomp * 0.7);
    ctx.fillStyle = flash ? '#ffffff' : '#991b1b';
    ctx.strokeStyle = '#052e16';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.64, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return true;
  }

  return false;
}

/**
 * Draws the live chasing zombie horde (walker, runner, brute) in Zombies mode.
 */
export function drawChasingZombies(
  ctx: CanvasRenderingContext2D,
  zombies: ZombieEntity[],
  worldLeft: number,
  worldRight: number,
  toScreenX: (x: number) => number,
  toScreenY: (y: number) => number,
  zoom: number,
  time: number
): void {
  for (let i = 0; i < zombies.length; i++) {
    const z = zombies[i];
    if (z.x < worldLeft - 4 || z.x > worldRight + 4) continue;
    const sx = toScreenX(z.x);
    const sy = toScreenY(z.y);
    const r = z.radius * zoom;
    const lw = Math.max(1.8, zoom * 0.08);
    const flash = z.hitFlash > 0.15;
    const telegraph = z.alive && z.attackWindup > 0;

    // Ground contact shadow
    if (z.alive) {
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + r * 0.9, r * 0.75, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Attack lunge windup red warning ring so players can read bites clearly
    if (telegraph) {
      ctx.save();
      const pulse = 0.65 + 0.35 * Math.sin(time * 28);
      ctx.strokeStyle = `rgba(239, 68, 68, ${pulse.toFixed(2)})`;
      ctx.lineWidth = Math.max(2.5, zoom * 0.14);
      ctx.beginPath();
      ctx.arc(sx, sy - r * 0.15, r * 1.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(sx, sy);
    if (!z.alive) {
      ctx.rotate(z.koRot * (0.48 - z.koTimer) * 9.5);
      ctx.globalAlpha = Math.max(0.15, z.koTimer / 0.48);
    }
    ctx.scale(z.facing, 1);

    const lean = z.archetype === 'runner' ? 0.38 : z.archetype === 'brute' ? 0.12 : 0.22;
    const stride = Math.sin(z.animTime * 1.25);
    ctx.rotate(lean + (telegraph ? 0.18 : 0));

    const skinColor = flash
      ? '#ffffff'
      : z.archetype === 'runner'
      ? '#a3e635'
      : z.archetype === 'brute'
      ? '#4d7c0f'
      : '#65a30d';
    const coatColor = flash
      ? '#ffffff'
      : z.archetype === 'runner'
      ? '#7f1d1d'
      : z.archetype === 'brute'
      ? '#1f2937'
      : '#334155';

    // Legs
    ctx.strokeStyle = z.archetype === 'brute' ? '#0f172a' : '#1e293b';
    ctx.lineWidth = Math.max(4, r * (z.archetype === 'brute' ? 0.3 : 0.22));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.16, r * 0.22);
    ctx.lineTo(-r * 0.24 + stride * r * 0.36, r * 0.88);
    ctx.moveTo(r * 0.16, r * 0.22);
    ctx.lineTo(r * 0.22 - stride * r * 0.36, r * 0.88);
    ctx.stroke();

    // Torso
    ctx.fillStyle = coatColor;
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.roundRect(-r * 0.38, -r * 0.44, r * 0.76, r * 0.72, r * 0.16);
    ctx.fill();
    ctx.stroke();

    // Brute rib/armor plates & toxic shoulder bulbs
    if (z.archetype === 'brute' && !flash) {
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.arc(-r * 0.28, -r * 0.42, r * 0.22, 0, Math.PI * 2);
      ctx.arc(r * 0.26, -r * 0.4, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d6d3d1';
      ctx.lineWidth = Math.max(2, lw * 0.75);
      for (let rib = 0; rib < 3; rib++) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.2, -r * 0.16 + rib * r * 0.14);
        ctx.lineTo(r * 0.2, -r * 0.16 + rib * r * 0.14);
        ctx.stroke();
      }
    }

    // Reaching clawed arms (raise sharply during telegraph windup)
    const armLift = telegraph ? -r * 0.52 : -r * 0.16 + stride * r * 0.12;
    ctx.strokeStyle = skinColor;
    ctx.lineWidth = Math.max(4, r * (z.archetype === 'brute' ? 0.26 : 0.19));
    ctx.beginPath();
    ctx.moveTo(r * 0.18, -r * 0.22);
    ctx.lineTo(r * 0.88, armLift);
    ctx.moveTo(r * 0.08, -r * 0.08);
    ctx.lineTo(r * 0.72, armLift + r * 0.18);
    ctx.stroke();

    // Head / cracked zombie skull
    ctx.fillStyle = skinColor;
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(r * 0.1, -r * 0.68, r * (z.archetype === 'brute' ? 0.34 : 0.38), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing predator eye
    ctx.fillStyle = telegraph ? '#ef4444' : z.archetype === 'runner' ? '#fb7185' : '#fde047';
    ctx.beginPath();
    ctx.arc(r * 0.25, -r * 0.74, r * 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Snarling jaw
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(r * 0.1, -r * 0.54, r * 0.26, r * (telegraph ? 0.16 : 0.1));
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(r * 0.16, -r * 0.54, r * 0.05, r * 0.05);
    ctx.fillRect(r * 0.26, -r * 0.54, r * 0.05, r * 0.05);

    ctx.restore();

    // Compact rounded HP bar when wounded
    if (z.alive && z.hp < z.maxHp) {
      const bw = Math.max(28, r * 1.45);
      const bh = 5;
      const pct = Math.max(0, z.hp / z.maxHp);
      const by = sy - r * 1.48;
      ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
      ctx.beginPath();
      ctx.roundRect(sx - bw / 2, by, bw, bh, 3);
      ctx.fill();
      ctx.fillStyle = z.archetype === 'brute' ? '#a855f7' : '#ef4444';
      ctx.beginPath();
      ctx.roundRect(sx - bw / 2 + 1, by + 1, (bw - 2) * pct, bh - 2, 2);
      ctx.fill();
    }
  }
}
