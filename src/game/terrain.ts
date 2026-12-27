import { MAP_ORDER, MAPS } from './data';
import { BoostPad, MapId, Obstacle, ObstacleKind, PickupItem, ScenicProp, SpringPad } from './types';

export interface TerrainSample {
  height: number;
  slope: number;
  nx: number;
  ny: number;
  tx: number;
  ty: number;
}

export function hash1D(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

const MAP_SEED_CACHE = new Map<MapId, number>();
MAP_ORDER.forEach((id, idx) => {
  MAP_SEED_CACHE.set(id, 1.3 + idx * 7.91);
});

function mapSeed(mapId: MapId): number {
  return MAP_SEED_CACHE.get(mapId) ?? 1.3;
}

export function getTerrainHeight(mapId: MapId, x: number): number {
  const map = MAPS[mapId];
  const seed = mapSeed(mapId);

  if (x < -14) {
    const back = -14 - x;
    return back * back * 0.25;
  }

  const t = Math.max(0, Math.min(1, (x - 8) / 22));
  const ease = t * t * (3 - 2 * t);

  const distNorm = Math.max(0, x) / 650;
  const ampScale = 1 + Math.min(1.65, distNorm * 0.58 + Math.pow(distNorm, 1.3) * 0.16);

  const w1 = Math.sin(x * map.hillFreq1 + seed) * map.hillAmp1;
  const w2 = Math.sin(x * map.hillFreq2 + seed * 1.9 + 1.4) * map.hillAmp2;
  const w3 = Math.cos(x * map.hillFreq3 - seed * 0.7) * map.hillAmp3;
  const macro = Math.sin(x * 0.017 + seed * 0.5) * (map.hillAmp1 * 0.85) * Math.min(1, distNorm * 0.9);
  const bumpPhase = x * 0.085 + seed * 2.3;
  const bump =
    Math.max(0, Math.sin(bumpPhase) - 0.55) * map.rampChance * 3.1 * Math.min(1, distNorm + 0.35);

  let styleDelta = 0;
  if (map.terrainStyle === 'stepped') {
    // Smooth terraced ziggurat plateaus
    const phase = x * 0.14 + seed;
    styleDelta = Math.tanh(Math.sin(phase) * 3.2) * 1.45;
  } else if (map.terrainStyle === 'sawtooth') {
    // Asymmetric steep climb / crisp drop ridges
    const s = Math.sin(x * 0.095 + seed);
    const s2 = Math.sin(x * 0.19 + seed * 2) * 0.45;
    styleDelta = (s + s2) * 1.15;
  } else if (map.terrainStyle === 'floating') {
    // Wide high-arcing sky-bridge waves with exhilarating dips
    styleDelta = Math.sin(x * 0.055 + seed) * 1.9 + Math.cos(x * 0.11 - seed) * 0.7;
  } else if (map.terrainStyle === 'spires') {
    // Dramatic sharp crystalline peaks
    const p = Math.sin(x * 0.105 + seed * 1.3);
    styleDelta = Math.pow(Math.abs(p), 0.75) * Math.sign(p) * 1.65;
  } else if (map.terrainStyle === 'dunes') {
    // Sweeping roller-coaster dunes for air flips & speed pads
    styleDelta = Math.sin(x * 0.07 + seed) * 1.25 - Math.abs(Math.cos(x * 0.035 + seed)) * 0.65;
  }

  return (w1 + w2 + w3 + macro + bump + styleDelta) * ampScale * ease;
}

export function sampleTerrain(mapId: MapId, x: number): TerrainSample {
  const eps = 0.08;
  const h = getTerrainHeight(mapId, x);
  const hPrev = getTerrainHeight(mapId, x - eps);
  const hNext = getTerrainHeight(mapId, x + eps);
  const slope = (hNext - hPrev) / (2 * eps);

  const len = Math.hypot(1, slope);
  return {
    height: h,
    slope,
    nx: -slope / len,
    ny: 1 / len,
    tx: 1 / len,
    ty: slope / len,
  };
}

export const CHUNK_SIZE = 70;

export function generatePickupsForChunk(mapId: MapId, chunkIndex: number): PickupItem[] {
  const map = MAPS[mapId];
  const items: PickupItem[] = [];
  const startX = chunkIndex * CHUNK_SIZE;
  const endX = startX + CHUNK_SIZE;
  let nextId = chunkIndex * 1000;

  // Guaranteed fuel cans
  const spacing = map.fuelSpacing;
  const firstFuelX = 88;
  const kStart = Math.max(0, Math.floor((startX - firstFuelX) / spacing));
  for (let k = kStart; ; k++) {
    const fx = firstFuelX + k * spacing;
    if (fx >= endX) break;
    if (fx >= startX) {
      items.push({
        id: nextId++,
        kind: 'fuel',
        value: 100,
        x: fx,
        y: getTerrainHeight(mapId, fx) + 1.05,
        collected: false,
        bobOffset: k * 0.7,
      });
    }
  }

  // Weapon Energy orbs every ~58m
  const firstEnergyX = 48;
  const eStart = Math.max(0, Math.floor((startX - firstEnergyX) / 58));
  for (let k = eStart; ; k++) {
    const ex = firstEnergyX + k * 58;
    if (ex >= endX) break;
    if (ex >= startX && !items.some((i) => Math.abs(i.x - ex) < 6)) {
      items.push({
        id: nextId++,
        kind: 'energy',
        value: 38,
        x: ex,
        y: getTerrainHeight(mapId, ex) + 1.35,
        collected: false,
        bobOffset: k * 1.1,
      });
    }
  }

  // New Mechanics: Coin Magnet & Energy Shield Power-Ups
  if (chunkIndex >= 1) {
    const slotX = startX + 34 + (hash1D(chunkIndex * 4.7 + mapSeed(mapId)) - 0.5) * 14;
    if (slotX >= startX && slotX < endX && !items.some((i) => Math.abs(i.x - slotX) < 6)) {
      const pick = hash1D(chunkIndex * 9.3 + mapSeed(mapId));
      if (pick > 0.58) {
        items.push({
          id: nextId++,
          kind: 'magnet',
          value: 8,
          x: slotX,
          y: getTerrainHeight(mapId, slotX) + 1.65,
          collected: false,
          bobOffset: chunkIndex * 0.9,
        });
      } else if (pick < 0.34) {
        items.push({
          id: nextId++,
          kind: 'shield',
          value: 10,
          x: slotX,
          y: getTerrainHeight(mapId, slotX) + 1.65,
          collected: false,
          bobOffset: chunkIndex * 1.3,
        });
      }
    }
  }

  // Coin arcs
  const arcBase = Math.max(16, startX);
  const firstArcSlot = Math.floor(arcBase / 26);
  const lastArcSlot = Math.floor(endX / 26);

  for (let slot = firstArcSlot; slot <= lastArcSlot; slot++) {
    const cx = slot * 26 + 6 + (hash1D(slot * 3.1 + mapSeed(mapId)) - 0.5) * 6;
    if (cx < 14 || cx < startX || cx >= endX) continue;
    if (items.some((it) => it.kind === 'fuel' && Math.abs(it.x - cx) < 7.5)) continue;

    const count = 4 + Math.floor(hash1D(slot * 7.7) * 4);
    const arcHeight = 0.8 + (hash1D(slot * 11.3) > 0.65 ? 1.8 : 0.2);

    for (let i = 0; i < count; i++) {
      const px = cx + (i - (count - 1) / 2) * 1.95;
      const th = getTerrainHeight(mapId, px);
      const u = count > 1 ? i / (count - 1) : 0.5;
      const parabola = 4 * u * (1 - u);
      const py = th + 1.0 + parabola * arcHeight;
      const r = hash1D(slot * 19.1 + i * 2.3 + mapSeed(mapId));
      const isGem = r > 0.9;
      const dampenedMult = Math.min(2.2, 1 + (map.coinValueMult - 1) * 0.35);
      const value = Math.round((isGem ? 35 : r > 0.55 ? 12 : 5) * dampenedMult);

      items.push({
        id: nextId++,
        kind: isGem ? 'gem' : 'coin',
        value,
        x: px,
        y: py,
        collected: false,
        bobOffset: (slot * 0.9 + i * 0.35) % (Math.PI * 2),
      });
    }
  }

  return items;
}

export function generateBoostPadsForChunk(mapId: MapId, chunkIndex: number): BoostPad[] {
  const pads: BoostPad[] = [];
  if (chunkIndex < 0) return pads;
  const map = MAPS[mapId];
  const startX = chunkIndex * CHUNK_SIZE;
  const endX = startX + CHUNK_SIZE;
  const boostBias = map.speedBoostBias ?? 0;
  const slotStep =
    boostBias >= 0.75
      ? 34
      : mapId === 'neon_highway' ||
        mapId === 'galaxy_road' ||
        mapId === 'asgard_bifrost' ||
        mapId === 'quantum_realm'
      ? 42
      : boostBias > 0.3
      ? 48
      : 68;
  const firstSlot = Math.max(1, Math.ceil(startX / slotStep));

  for (let s = firstSlot; s * slotStep < endX; s++) {
    const px = s * slotStep + (hash1D(s * 9.1 + mapSeed(mapId)) - 0.5) * 10;
    if (px < 36 || px >= endX) continue;
    pads.push({
      x: px,
      y: getTerrainHeight(mapId, px),
      width: 4.8,
      cooldown: 0,
    });
  }
  return pads;
}

export function generateSpringPadsForChunk(mapId: MapId, chunkIndex: number): SpringPad[] {
  const springs: SpringPad[] = [];
  if (chunkIndex < 0) return springs;
  const map = MAPS[mapId];
  const startX = chunkIndex * CHUNK_SIZE;
  const endX = startX + CHUNK_SIZE;
  const bounce = map.bounceFactor ?? 1;
  const spawnThreshold = bounce > 1.25 ? 0.12 : 0.35;
  const sx = startX + 20 + hash1D(chunkIndex * 11.7 + mapSeed(mapId)) * 36;
  if (sx >= 44 && sx < endX && hash1D(chunkIndex * 3.7 + mapSeed(mapId)) > spawnThreshold) {
    springs.push({
      x: sx,
      y: getTerrainHeight(mapId, sx),
      width: 2.9,
      power: 16.5 * Math.min(1.55, bounce),
      cooldown: 0,
      compress: 0,
    });
  }
  if (bounce >= 1.5) {
    const sx2 = startX + 8 + hash1D(chunkIndex * 23.1 + mapSeed(mapId)) * 22;
    if (sx2 >= 36 && sx2 < endX && Math.abs(sx2 - sx) > 12) {
      springs.push({
        x: sx2,
        y: getTerrainHeight(mapId, sx2),
        width: 2.9,
        power: 16.5 * Math.min(1.55, bounce),
        cooldown: 0,
        compress: 0,
      });
    }
  }
  return springs;
}

function getObstacleSpec(kind: ObstacleKind, mapMult: number) {
  switch (kind) {
    case 'slime':
      return { radius: 0.72, hp: 36, speed: 1.9, patrol: 4.5, flying: false, prop: false, coins: Math.round(55 * mapMult), xp: 20 };
    case 'boar':
      return { radius: 0.9, hp: 58, speed: 3.4, patrol: 6.5, flying: false, prop: false, coins: Math.round(90 * mapMult), xp: 30 };
    case 'scorpion':
      return { radius: 0.85, hp: 64, speed: 2.8, patrol: 5.5, flying: false, prop: false, coins: Math.round(110 * mapMult), xp: 34 };
    case 'yeti':
      return { radius: 1.12, hp: 96, speed: 2.1, patrol: 5.0, flying: false, prop: false, coins: Math.round(150 * mapMult), xp: 45 };
    case 'lava_imp':
      return { radius: 0.82, hp: 72, speed: 3.1, patrol: 6.0, flying: false, prop: false, coins: Math.round(140 * mapMult), xp: 42 };
    case 'drone':
      return { radius: 0.82, hp: 52, speed: 2.9, patrol: 7.0, flying: true, prop: false, coins: Math.round(130 * mapMult), xp: 38 };
    case 'bear':
      return { radius: 1.1, hp: 105, speed: 2.2, patrol: 5.5, flying: false, prop: false, coins: Math.round(165 * mapMult), xp: 48 };
    case 'wolf':
      return { radius: 0.84, hp: 54, speed: 4.4, patrol: 7.5, flying: false, prop: false, coins: Math.round(115 * mapMult), xp: 36 };
    case 'shark':
      return { radius: 0.95, hp: 68, speed: 3.6, patrol: 6.8, flying: false, prop: false, coins: Math.round(135 * mapMult), xp: 40 };
    case 'eagle':
      return { radius: 0.84, hp: 48, speed: 4.2, patrol: 8.5, flying: true, prop: false, coins: Math.round(125 * mapMult), xp: 36 };
    case 'golem':
      return { radius: 1.18, hp: 130, speed: 1.5, patrol: 4.2, flying: false, prop: false, coins: Math.round(195 * mapMult), xp: 58 };
    case 'dragon':
      return { radius: 1.02, hp: 112, speed: 3.5, patrol: 8.2, flying: true, prop: false, coins: Math.round(210 * mapMult), xp: 64 };
    case 'spider':
      return { radius: 0.82, hp: 60, speed: 3.3, patrol: 6.2, flying: false, prop: false, coins: Math.round(120 * mapMult), xp: 35 };
    case 'cactus_beast':
      return { radius: 0.88, hp: 70, speed: 2.0, patrol: 4.8, flying: false, prop: false, coins: Math.round(125 * mapMult), xp: 36 };
    case 'zombie':
      return { radius: 0.9, hp: 74, speed: 2.8, patrol: 7.2, flying: false, prop: false, coins: Math.round(135 * mapMult), xp: 40 };
    case 'crawler_horror':
      return { radius: 0.84, hp: 66, speed: 4.2, patrol: 8.0, flying: false, prop: false, coins: Math.round(150 * mapMult), xp: 44 };
    case 'carnivore_walker':
      return { radius: 0.98, hp: 96, speed: 2.3, patrol: 5.8, flying: false, prop: false, coins: Math.round(170 * mapMult), xp: 52 };
    case 'barrel':
      return { radius: 0.72, hp: 30, speed: 0, patrol: 0, flying: false, prop: true, coins: Math.round(45 * mapMult), xp: 15 };
    case 'crate':
    default:
      return { radius: 0.78, hp: 22, speed: 0, patrol: 0, flying: false, prop: true, coins: Math.round(40 * mapMult), xp: 12 };
  }
}

export function generateObstaclesForChunk(mapId: MapId, chunkIndex: number): Obstacle[] {
  if (chunkIndex < 0) return [];
  const map = MAPS[mapId];
  const obstacles: Obstacle[] = [];
  const startX = chunkIndex * CHUNK_SIZE;
  const endX = startX + CHUNK_SIZE;
  let nextId = chunkIndex * 100 + 1;

  const startSlot = Math.max(1, Math.floor(Math.max(28, startX) / 22));
  const endSlot = Math.floor(endX / 22);

  for (let slot = startSlot; slot <= endSlot; slot++) {
    const ox = slot * 22 + (hash1D(slot * 5.7 + mapSeed(mapId)) - 0.5) * 6;
    if (ox < 28 || ox < startX || ox >= endX) continue;
    const pool = map.enemyPool;
    const pickIdx = Math.floor(hash1D(slot * 13.3 + mapSeed(mapId) * 2.1) * pool.length);
    const kind = pool[pickIdx];
    const spec = getObstacleSpec(kind, map.coinValueMult);
    const baseY = getTerrainHeight(mapId, ox) + (spec.flying ? 2.7 + hash1D(slot * 3.3) * 1.4 : spec.radius * 0.92);

    obstacles.push({
      id: nextId++,
      kind,
      x: ox,
      y: baseY,
      baseX: ox,
      patrolRange: spec.patrol,
      speed: spec.speed,
      dir: hash1D(slot * 17.9) > 0.5 ? 1 : -1,
      radius: spec.radius,
      hp: spec.hp,
      maxHp: spec.hp,
      alive: true,
      hitFlash: 0,
      animPhase: hash1D(slot * 7.1) * Math.PI * 2,
      coinReward: spec.coins,
      xpReward: spec.xp,
      isFlying: spec.flying,
      isDestructibleProp: spec.prop,
      koTimer: 0,
      koVx: 0,
      koVy: 0,
      koRot: 0,
    });
  }

  return obstacles;
}

export function generatePropsForChunk(mapId: MapId, chunkIndex: number): ScenicProp[] {
  const map = MAPS[mapId];
  const props: ScenicProp[] = [];
  const startX = chunkIndex * CHUNK_SIZE;
  const endX = startX + CHUNK_SIZE;

  const firstSign = Math.max(100, Math.ceil(startX / 100) * 100);
  for (let sx = firstSign; sx < endX; sx += 100) {
    props.push({
      x: sx,
      y: getTerrainHeight(mapId, sx),
      kind: 'sign_dist',
      scale: 1,
      variant: 0,
      label: `${sx}m`,
    });
  }

  if (chunkIndex === 0) {
    props.push({
      x: 2.2,
      y: getTerrainHeight(mapId, 2.2),
      kind: 'flag',
      scale: 1.05,
      variant: 0,
    });
  }

  const step = 8.5;
  for (let x = startX + 2; x < endX; x += step) {
    const r = hash1D(x * 1.37 + mapSeed(mapId) * 5.2);
    if (r < 0.36) continue;
    const jx = x + (hash1D(x * 3.91) - 0.5) * 4.5;
    if (Math.abs(jx) < 4) continue;
    const y = getTerrainHeight(mapId, jx);
    const scale = 0.72 + hash1D(jx * 2.13) * 0.65;
    const v = Math.floor(hash1D(jx * 5.17) * 3);

    switch (map.propKind) {
      case 'country':
        props.push({ x: jx, y, kind: r > 0.88 ? 'windmill' : r > 0.68 ? 'pine' : r > 0.54 ? 'oak' : r > 0.45 ? 'bush' : 'rock', scale, variant: v });
        break;
      case 'canyon':
        props.push({ x: jx, y, kind: r > 0.65 ? 'cactus' : r > 0.48 ? 'mesa_shrub' : 'rock', scale, variant: v });
        break;
      case 'arctic':
        props.push({ x: jx, y, kind: r > 0.6 ? 'pine' : r > 0.48 ? 'crystal' : 'rock', scale, variant: v });
        break;
      case 'lunar':
        props.push({ x: jx, y, kind: r > 0.78 ? 'lamp' : r > 0.52 ? 'crater_rock' : 'crystal', scale, variant: v });
        break;
      case 'volcano':
        props.push({ x: jx, y, kind: r > 0.66 ? 'lava_vent' : r > 0.48 ? 'crater_rock' : 'crystal', scale, variant: v });
        break;
      case 'neon':
        props.push({ x: jx, y, kind: r > 0.6 ? 'neon_sign' : 'lamp', scale, variant: v });
        break;
      case 'jungle':
        props.push({ x: jx, y, kind: r > 0.68 ? 'jungle_palm' : r > 0.5 ? 'ruin_pillar' : 'bush', scale, variant: v });
        break;
      case 'creepy': {
        const pick = hash1D(jx * 8.13 + mapSeed(mapId));
        const kind: ScenicProp['kind'] =
          pick > 0.82 ? 'carnivore_plant'
          : pick > 0.66 ? 'eyeball_stalk'
          : pick > 0.5 ? 'dead_oak'
          : pick > 0.34 ? 'rib_arch'
          : pick > 0.18 ? 'spore_pod'
          : 'tombstone';
        props.push({ x: jx, y, kind, scale: scale * (kind === 'rib_arch' ? 1.15 : 1.05), variant: v });
        break;
      }
    }
  }

  return props;
}
