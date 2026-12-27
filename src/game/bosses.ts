import type { MapId } from './types';

export type VillainId =
  | 'galactus'
  | 'thanos_boss'
  | 'darkseid'
  | 'doomsday'
  | 'ultron'
  | 'hela'
  | 'dormammu'
  | 'brainiac'
  | 'green_goblin'
  | 'venom_boss';

export type BossPhase =
  | 'inactive'
  | 'approaching'
  | 'phase1_car'
  | 'car_destroy_fx'
  | 'phase2_onfoot'
  | 'finisher_cine'
  | 'car_repair_cine'
  | 'defeated';

export type BossAttackStyle =
  | 'cosmic_orb'
  | 'gauntlet_wave'
  | 'omega_beam'
  | 'bone_spike'
  | 'laser_sweep'
  | 'necrosword'
  | 'dark_flame'
  | 'brainiac_orb'
  | 'pumpkin_bomb'
  | 'symbiote_spike';

export type FinisherBeat = 'charge' | 'strike' | 'shatter';

export interface VillainDef {
  id: VillainId;
  name: string;
  title: string;
  universe: 'MCU' | 'DCU';
  maxHp: number;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  scale: number;
  attackStyle: BossAttackStyle;
  attackInterval: number;
  damage: number;
  coinReward: number;
  xpReward: number;
  introQuote: string;
}

export interface BossProjectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  glow: string;
  style: BossAttackStyle;
  life: number;
  maxLife: number;
  damage: number;
}

export interface OnFootHeroState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  jumpsLeft: number;
  hp: number;
  maxHp: number;
  hurtFlash: number;
  invulnTimer: number;
  attackCooldown: number;
  animTime: number;
  energy: number;
  maxEnergy: number;
}

export interface HeroPowerBolt {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  secondary: string;
  damage: number;
  life: number;
}

export interface WreckedCarState {
  active: boolean;
  x: number;
  y: number;
  angle: number;
  smokeTimer: number;
}

export interface FinisherCineState {
  elapsed: number;
  duration: number;
  beat: FinisherBeat;
  heroPowerColor: string;
  heroSecondary: string;
  rewardClaimed: boolean;
}

export interface RepairCineState {
  elapsed: number;
  duration: number;
  heroPowerColor: string;
  heroSecondary: string;
  carStartAngle: number;
  carStartY: number;
  boarded: boolean;
}

export interface BossBattleState {
  phase: BossPhase;
  villainIndex: number;
  villainId: VillainId;
  bossesDefeated: number;
  nextSpawnDist: number;
  x: number;
  y: number;
  baseHoverOffset: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  phaseTimer: number;
  attackTimer: number;
  telegraphTimer: number;
  animTime: number;
  nextProjId: number;
  carDestroyTriggered: boolean;
  arenaCenterX: number;
  projectiles: BossProjectile[];
  heroBolts: HeroPowerBolt[];
  onFoot: OnFootHeroState;
  wreckedCar: WreckedCarState;
  finisher: FinisherCineState;
  repair: RepairCineState;
}

export const FIRST_BOSS_DISTANCE = 500;
export const BOSS_RESPAWN_GAP = 500;
export const BOSS_APPROACH_DURATION = 1.1;
export const CAR_DESTROY_DURATION = 1.05;
export const FINISHER_DURATION = 2.65;
export const CAR_REPAIR_DURATION = 3.0;
export const ON_FOOT_ARENA_HALF = 12.5;
export const ON_FOOT_RUN_SPEED = 11.8;
export const ON_FOOT_JUMP_SPEED = 11.6;
export const ON_FOOT_GRAVITY = 26.5;

export const VILLAIN_ORDER: VillainId[] = [
  'galactus',
  'thanos_boss',
  'darkseid',
  'doomsday',
  'ultron',
  'hela',
  'dormammu',
  'brainiac',
  'green_goblin',
  'venom_boss',
];

export const VILLAINS: Record<VillainId, VillainDef> = {
  galactus: {
    id: 'galactus',
    name: 'Galactus',
    title: 'Devourer of Worlds',
    universe: 'MCU',
    maxHp: 1450,
    primaryColor: '#581c87',
    secondaryColor: '#e879f9',
    glowColor: '#c084fc',
    scale: 1.44,
    attackStyle: 'cosmic_orb',
    attackInterval: 1.9,
    damage: 14,
    coinReward: 580,
    xpReward: 420,
    introQuote: 'I hunger!',
  },
  thanos_boss: {
    id: 'thanos_boss',
    name: 'Thanos',
    title: 'The Mad Titan',
    universe: 'MCU',
    maxHp: 1360,
    primaryColor: '#4c1d95',
    secondaryColor: '#facc15',
    glowColor: '#fbbf24',
    scale: 1.28,
    attackStyle: 'gauntlet_wave',
    attackInterval: 1.78,
    damage: 15,
    coinReward: 540,
    xpReward: 400,
    introQuote: 'I am inevitable.',
  },
  darkseid: {
    id: 'darkseid',
    name: 'Darkseid',
    title: 'Lord of Apokolips',
    universe: 'DCU',
    maxHp: 1400,
    primaryColor: '#334155',
    secondaryColor: '#ef4444',
    glowColor: '#f87171',
    scale: 1.32,
    attackStyle: 'omega_beam',
    attackInterval: 1.72,
    damage: 15,
    coinReward: 560,
    xpReward: 410,
    introQuote: 'Darkseid is.',
  },
  doomsday: {
    id: 'doomsday',
    name: 'Doomsday',
    title: 'Krypton Destroyer',
    universe: 'DCU',
    maxHp: 1320,
    primaryColor: '#475569',
    secondaryColor: '#cbd5e1',
    glowColor: '#22c55e',
    scale: 1.34,
    attackStyle: 'bone_spike',
    attackInterval: 1.66,
    damage: 14,
    coinReward: 520,
    xpReward: 390,
    introQuote: 'Nothing survives.',
  },
  ultron: {
    id: 'ultron',
    name: 'Ultron',
    title: 'Prime Extinction',
    universe: 'MCU',
    maxHp: 1120,
    primaryColor: '#64748b',
    secondaryColor: '#ef4444',
    glowColor: '#f87171',
    scale: 1.22,
    attackStyle: 'laser_sweep',
    attackInterval: 1.6,
    damage: 12,
    coinReward: 440,
    xpReward: 350,
    introQuote: 'No strings on me.',
  },
  hela: {
    id: 'hela',
    name: 'Hela',
    title: 'Goddess of Death',
    universe: 'MCU',
    maxHp: 1180,
    primaryColor: '#0f172a',
    secondaryColor: '#10b981',
    glowColor: '#34d399',
    scale: 1.24,
    attackStyle: 'necrosword',
    attackInterval: 1.5,
    damage: 13,
    coinReward: 460,
    xpReward: 365,
    introQuote: 'Asgard falls today.',
  },
  dormammu: {
    id: 'dormammu',
    name: 'Dormammu',
    title: 'Dark Dimension Lord',
    universe: 'MCU',
    maxHp: 1340,
    primaryColor: '#701a75',
    secondaryColor: '#f97316',
    glowColor: '#e879f9',
    scale: 1.38,
    attackStyle: 'dark_flame',
    attackInterval: 1.68,
    damage: 14,
    coinReward: 510,
    xpReward: 395,
    introQuote: 'Welcome to darkness.',
  },
  brainiac: {
    id: 'brainiac',
    name: 'Brainiac',
    title: 'Collector of Worlds',
    universe: 'DCU',
    maxHp: 1160,
    primaryColor: '#15803d',
    secondaryColor: '#ec4899',
    glowColor: '#4ade80',
    scale: 1.24,
    attackStyle: 'brainiac_orb',
    attackInterval: 1.56,
    damage: 13,
    coinReward: 450,
    xpReward: 360,
    introQuote: 'Your world is mine.',
  },
  green_goblin: {
    id: 'green_goblin',
    name: 'Green Goblin',
    title: 'Sky Tyrant',
    universe: 'MCU',
    maxHp: 980,
    primaryColor: '#15803d',
    secondaryColor: '#9333ea',
    glowColor: '#f97316',
    scale: 1.18,
    attackStyle: 'pumpkin_bomb',
    attackInterval: 1.44,
    damage: 12,
    coinReward: 380,
    xpReward: 320,
    introQuote: 'Come out to play!',
  },
  venom_boss: {
    id: 'venom_boss',
    name: 'Venom',
    title: 'Symbiote Leviathan',
    universe: 'MCU',
    maxHp: 1220,
    primaryColor: '#09090b',
    secondaryColor: '#f8fafc',
    glowColor: '#94a3b8',
    scale: 1.3,
    attackStyle: 'symbiote_spike',
    attackInterval: 1.54,
    damage: 13,
    coinReward: 480,
    xpReward: 380,
    introQuote: 'We are Venom!',
  },
};

function hashMapSeed(mapId: string): number {
  let h = 0;
  for (let i = 0; i < mapId.length; i++) {
    h = (h * 31 + mapId.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function pickBossForEncounter(encounterIndex: number, mapId: MapId): VillainId {
  const offset = hashMapSeed(mapId) % VILLAIN_ORDER.length;
  return VILLAIN_ORDER[(offset + encounterIndex) % VILLAIN_ORDER.length];
}

export function createInitialBossState(): BossBattleState {
  return {
    phase: 'inactive',
    villainIndex: 0,
    villainId: 'galactus',
    bossesDefeated: 0,
    nextSpawnDist: FIRST_BOSS_DISTANCE,
    x: 0,
    y: 0,
    baseHoverOffset: 4.1,
    hp: 1450,
    maxHp: 1450,
    hitFlash: 0,
    phaseTimer: 0,
    attackTimer: 1.2,
    telegraphTimer: 0,
    animTime: 0,
    nextProjId: 1,
    carDestroyTriggered: false,
    arenaCenterX: 0,
    projectiles: [],
    heroBolts: [],
    onFoot: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: true,
      jumpsLeft: 2,
      hp: 100,
      maxHp: 100,
      hurtFlash: 0,
      invulnTimer: 0,
      attackCooldown: 0,
      animTime: 0,
      energy: 100,
      maxEnergy: 100,
    },
    wreckedCar: {
      active: false,
      x: 0,
      y: 0,
      angle: 0,
      smokeTimer: 0,
    },
    finisher: {
      elapsed: 0,
      duration: FINISHER_DURATION,
      beat: 'charge',
      heroPowerColor: '#38bdf8',
      heroSecondary: '#fde047',
      rewardClaimed: false,
    },
    repair: {
      elapsed: 0,
      duration: CAR_REPAIR_DURATION,
      heroPowerColor: '#38bdf8',
      heroSecondary: '#fde047',
      carStartAngle: 0,
      carStartY: 0,
      boarded: false,
    },
  };
}

export function shouldSpawnBoss(distance: number, boss: BossBattleState): boolean {
  return boss.phase === 'inactive' && distance >= boss.nextSpawnDist;
}

export function startBossEncounter(
  boss: BossBattleState,
  mapId: MapId,
  playerX: number,
  groundY: number
): VillainDef {
  const villainId = pickBossForEncounter(boss.villainIndex, mapId);
  const def = VILLAINS[villainId];
  const scaleMult = 1 + boss.villainIndex * 0.2;
  const maxHp = Math.round(def.maxHp * scaleMult);

  boss.phase = 'approaching';
  boss.villainId = villainId;
  boss.maxHp = maxHp;
  boss.hp = maxHp;
  boss.x = playerX + 18;
  boss.y = groundY + 12;
  boss.baseHoverOffset = def.id === 'galactus' || def.id === 'dormammu' ? 4.8 : 4.0;
  boss.hitFlash = 0;
  boss.phaseTimer = 0;
  boss.attackTimer = 1.45;
  boss.telegraphTimer = 0;
  boss.carDestroyTriggered = false;
  boss.arenaCenterX = playerX;
  boss.projectiles = [];
  boss.heroBolts = [];
  boss.wreckedCar.active = false;
  return def;
}

export type DamageOutcome = 'none' | 'hit' | 'trigger_car_destroy' | 'trigger_finisher';

/**
 * Applies damage to the active villain boss and detects the 50% HP car-destruction beat
 * and the 0% HP cinematic finisher beat.
 */
export function applyDamageToBoss(
  boss: BossBattleState,
  amount: number,
  heroPowerColor = '#38bdf8',
  heroSecondary = '#fde047'
): DamageOutcome {
  if (amount <= 0) return 'none';
  if (boss.phase !== 'phase1_car' && boss.phase !== 'phase2_onfoot') return 'none';

  boss.hp = Math.max(0, boss.hp - amount);
  boss.hitFlash = 1.0;

  // At 50% HP during Phase 1 (car combat), villain destroys the car -> switch to on-foot power duel!
  if (boss.phase === 'phase1_car' && !boss.carDestroyTriggered && boss.hp <= boss.maxHp * 0.5) {
    boss.hp = Math.max(Math.round(boss.maxHp * 0.5), 1);
    boss.carDestroyTriggered = true;
    boss.phase = 'car_destroy_fx';
    boss.phaseTimer = 0;
    boss.projectiles = [];
    boss.telegraphTimer = 0;
    return 'trigger_car_destroy';
  }

  // At 0 HP during Phase 2 (on-foot combat), launch the epic cinematic finishing move!
  if (boss.phase === 'phase2_onfoot' && boss.hp <= 0) {
    boss.hp = 0;
    boss.phase = 'finisher_cine';
    boss.phaseTimer = 0;
    boss.projectiles = [];
    boss.heroBolts = [];
    boss.finisher = {
      elapsed: 0,
      duration: FINISHER_DURATION,
      beat: 'charge',
      heroPowerColor,
      heroSecondary,
      rewardClaimed: false,
    };
    return 'trigger_finisher';
  }

  return 'hit';
}

export function enterOnFootPhase(
  boss: BossBattleState,
  carX: number,
  carY: number,
  carAngle: number,
  groundFn: (x: number) => number
): void {
  boss.phase = 'phase2_onfoot';
  boss.phaseTimer = 0;
  boss.arenaCenterX = carX + 1.5;
  boss.wreckedCar = {
    active: true,
    x: carX,
    y: Math.max(carY, groundFn(carX) + 0.55),
    angle: carAngle * 0.45 + 0.18,
    smokeTimer: 0,
  };
  const spawnX = carX - 3.6;
  const spawnY = groundFn(spawnX) + 1.8;
  boss.onFoot = {
    x: spawnX,
    y: spawnY,
    vx: -2.0,
    vy: 6.2,
    facing: 1,
    grounded: false,
    jumpsLeft: 2,
    hp: 100,
    maxHp: 100,
    hurtFlash: 0,
    invulnTimer: 1.5,
    attackCooldown: 0.18,
    animTime: 0,
    energy: 100,
    maxEnergy: 100,
  };
  boss.attackTimer = 1.45;
  boss.telegraphTimer = 0;
}

export function enterCarRepairPhase(
  boss: BossBattleState,
  heroPowerColor = '#38bdf8',
  heroSecondary = '#fde047'
): void {
  boss.phase = 'car_repair_cine';
  boss.phaseTimer = 0;
  boss.projectiles = [];
  boss.heroBolts = [];
  boss.repair = {
    elapsed: 0,
    duration: CAR_REPAIR_DURATION,
    heroPowerColor,
    heroSecondary,
    carStartAngle: boss.wreckedCar.angle,
    carStartY: boss.wreckedCar.y,
    boarded: false,
  };
}

export function stepOnFootHero(
  hero: OnFootHeroState,
  input: { left: boolean; right: boolean; jump: boolean },
  arenaCenterX: number,
  groundFn: (x: number) => number,
  dt: number
): void {
  hero.animTime += dt;
  hero.hurtFlash = Math.max(0, hero.hurtFlash - dt * 3.8);
  hero.invulnTimer = Math.max(0, hero.invulnTimer - dt);
  hero.attackCooldown = Math.max(0, hero.attackCooldown - dt);
  hero.energy = Math.min(hero.maxEnergy, hero.energy + dt * 30);

  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const targetVx = moveDir * ON_FOOT_RUN_SPEED;
  const accel = hero.grounded ? 14 : 9.5;
  hero.vx += (targetVx - hero.vx) * Math.min(1, accel * dt);
  if (moveDir !== 0) {
    hero.facing = moveDir > 0 ? 1 : -1;
  }

  if (input.jump && hero.jumpsLeft > 0 && (hero.grounded || hero.vy < 4.2)) {
    hero.vy = hero.jumpsLeft === 2 ? ON_FOOT_JUMP_SPEED : ON_FOOT_JUMP_SPEED * 0.92;
    hero.grounded = false;
    hero.jumpsLeft--;
  }

  hero.vy -= ON_FOOT_GRAVITY * dt;
  hero.x += hero.vx * dt;
  hero.y += hero.vy * dt;

  // Keep player inside arena facing the giant boss
  const minX = arenaCenterX - ON_FOOT_ARENA_HALF;
  const maxX = arenaCenterX + 4.4;
  if (hero.x < minX) {
    hero.x = minX;
    hero.vx = Math.max(0, hero.vx);
  }
  if (hero.x > maxX) {
    hero.x = maxX;
    hero.vx = Math.min(0, hero.vx);
  }

  const gy = groundFn(hero.x);
  if (hero.y <= gy) {
    hero.y = gy;
    hero.vy = 0;
    hero.grounded = true;
    hero.jumpsLeft = 2;
  } else {
    hero.grounded = false;
  }
}

export function getFinisherBeat(elapsed: number, duration = FINISHER_DURATION): FinisherBeat {
  const ratio = elapsed / Math.max(0.01, duration);
  if (ratio < 0.34) return 'charge';
  if (ratio < 0.72) return 'strike';
  return 'shatter';
}

export function computeFinisherCamera(
  finisher: FinisherCineState,
  heroX: number,
  heroY: number,
  bossX: number,
  bossY: number,
  baseZoom: number
): { targetX: number; targetY: number; zoom: number; tilt: number; letterbox: number } {
  const p = Math.max(0, Math.min(1, finisher.elapsed / Math.max(0.01, finisher.duration)));
  // Smooth cinema black letterbox bars in/out
  const barIn = Math.min(1, p / 0.14);
  const barOut = Math.min(1, (1 - p) / 0.18);
  const letterbox = Math.min(barIn, barOut);

  if (finisher.beat === 'charge') {
    const k = Math.min(1, p / 0.34);
    const e = 1 - Math.pow(1 - k, 3);
    return {
      targetX: heroX + 1.6,
      targetY: heroY + 1.9,
      zoom: baseZoom * (1.06 + e * 0.34),
      tilt: -0.032 * e,
      letterbox,
    };
  }

  if (finisher.beat === 'strike') {
    const k = Math.min(1, (p - 0.34) / 0.38);
    const midX = (heroX + bossX) * 0.52;
    const midY = (heroY + bossY) * 0.5 + 0.9;
    return {
      targetX: heroX + (midX - heroX) * Math.min(1, k * 2.0),
      targetY: heroY + 1.8 + (midY - (heroY + 1.8)) * Math.min(1, k * 2.0),
      zoom: baseZoom * (1.02 + Math.sin(k * Math.PI) * 0.12),
      tilt: 0.028 * Math.sin(k * Math.PI),
      letterbox,
    };
  }

  // 'shatter'
  const k = Math.min(1, (p - 0.72) / 0.28);
  return {
    targetX: bossX * (1 - k * 0.45) + heroX * (k * 0.45),
    targetY: bossY * (1 - k * 0.35) + (heroY + 2.0) * (k * 0.35),
    zoom: baseZoom * (1.16 - k * 0.18),
    tilt: 0.015 * (1 - k),
    letterbox,
  };
}

export function completeBossDefeat(boss: BossBattleState, currentDistance: number): VillainDef {
  const def = VILLAINS[boss.villainId];
  boss.bossesDefeated += 1;
  boss.villainIndex += 1;
  boss.phase = 'inactive';
  boss.phaseTimer = 0;
  boss.projectiles = [];
  boss.heroBolts = [];
  boss.wreckedCar.active = false;
  boss.nextSpawnDist = Math.max(boss.nextSpawnDist, Math.floor(currentDistance)) + BOSS_RESPAWN_GAP;
  return def;
}
