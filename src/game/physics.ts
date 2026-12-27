import { CHARACTERS, CharacterId } from './characters';
import { MAPS, POWER_META, VEHICLES } from './data';
import { computeEffectiveStats, EffectiveVehicleStats } from './progression';
import { getTerrainHeight, sampleTerrain } from './terrain';
import {
  BoostPad,
  GameEvent,
  InputState,
  LaserBeamVfx,
  LightningBoltVfx,
  MapId,
  Obstacle,
  PhysicsState,
  PickupItem,
  PowerType,
  Projectile,
  ShockwaveVfx,
  SpringPad,
  UpgradeState,
  VehicleId,
  WheelState,
} from './types';

export const FIXED_DT = 1 / 120;

let nextProjectileId = 1;

function makeWheel(localX: number, x: number, y: number): WheelState {
  return {
    localX,
    worldX: x + localX,
    worldY: y - 0.9,
    compression: 0,
    prevCompression: 0,
    grounded: false,
    groundNormalX: 0,
    groundNormalY: 1,
    angle: 0,
    angVel: 0,
    slipRatio: 0,
    contactX: x + localX,
    contactY: y - 1.5,
  };
}

export function createInitialPhysicsState(
  vehicleId: VehicleId,
  mapId: MapId,
  upgrades: UpgradeState,
  xp: number
): PhysicsState {
  const vehicle = VEHICLES[vehicleId];
  const stats = computeEffectiveStats(vehicle, upgrades, xp);
  const startX = 0;
  const g = sampleTerrain(mapId, startX);
  const startY = g.height + vehicle.rideHeight + vehicle.wheelRadius * 0.96;

  return {
    x: startX,
    y: startY,
    vx: 0,
    vy: 0,
    angle: Math.atan2(g.ty, g.tx),
    angVel: 0,
    rear: makeWheel(vehicle.rearWheelOffset, startX, startY),
    front: makeWheel(vehicle.frontWheelOffset, startX, startY),
    head: {
      x: startX + vehicle.driverOffsetX,
      y: startY + vehicle.driverOffsetY,
      vx: 0,
      vy: 0,
      angle: 0,
      angVel: 0,
      impactCooldown: 0,
    },
    fuel: stats.maxFuel,
    maxFuel: stats.maxFuel,
    nitro: stats.maxNitro,
    maxNitro: stats.maxNitro,
    nitroActive: false,
    energy: stats.maxEnergy,
    maxEnergy: stats.maxEnergy,
    weaponCooldown: 0,
    weaponRecoil: 0,
    braking: false,
    killsRun: 0,
    killStreak: 0,
    killStreakTimer: 0,
    boostPadTimer: 0,
    magnetTimer: 0,
    shieldTimer: 0,
    comboMultiplier: 1,
    comboTimer: 0,
    rpm: 0.14,
    speedKmh: 0,
    distance: 0,
    maxDistance: 0,
    coinsRun: 0,
    coinCombo: 0,
    coinComboTimer: 0,
    scoreRun: 0,
    bonusCoinsRun: 0,
    flipsRun: 0,
    airTime: 0,
    airMaxThisJump: 0,
    airAngleAccum: 0,
    airSpinCount: 0,
    wasAirborne: false,
    maxSpeedKmh: 0,
    wheelieTime: 0,
    lastCheckpointDist: 0,
    crashed: false,
    outOfFuelTimer: 0,
    failReason: null,
    hitstopTimer: 0,
    shakeTrauma: 0,
    health: 100,
    elapsedTime: 0,
    nextMilestoneDist: 250,
    leveledUpThisRun: false,
    previousLevelAtStart: stats.level,
    newLevelAtEnd: stats.level,
    hurtFlash: 0,
  };
}

function updateWheelContact(
  state: PhysicsState,
  wheel: WheelState,
  cosA: number,
  sinA: number,
  upX: number,
  upY: number,
  vehicle: (typeof VEHICLES)[VehicleId],
  stats: EffectiveVehicleStats,
  map: (typeof MAPS)[MapId],
  dt: number
): { fx: number; fy: number; torque: number; hitImpact: number } {
  const mountX = state.x + wheel.localX * cosA;
  const mountY = state.y + wheel.localX * sinA;
  const restLen = vehicle.rideHeight + vehicle.maxExtension * 0.25;
  const restWheelX = mountX - upX * restLen;
  const restWheelY = mountY - upY * restLen;

  const t = sampleTerrain(map.id, restWheelX);
  wheel.groundNormalX = t.nx;
  wheel.groundNormalY = t.ny;

  const targetWheelY = t.height + vehicle.wheelRadius;
  const penetration = targetWheelY - restWheelY;

  wheel.prevCompression = wheel.compression;
  let fx = 0;
  let fy = 0;
  let hitImpact = 0;

  if (penetration > -0.02) {
    const rawComp = Math.max(0, penetration);
    const clampedComp = Math.min(vehicle.maxCompression + 0.55, rawComp);
    const newlyGrounded = !wheel.grounded;
    wheel.grounded = true;
    wheel.compression = Math.min(vehicle.maxCompression, rawComp);

    const compVel = (wheel.compression - wheel.prevCompression) / dt;
    let normalForce = clampedComp * stats.springK + compVel * stats.damperC;
    if (rawComp > vehicle.maxCompression) {
      normalForce += (rawComp - vehicle.maxCompression) * stats.springK * 3.2;
    }
    normalForce = Math.max(0, Math.min(vehicle.mass * map.gravity * 6.8, normalForce));

    fx += t.nx * normalForce;
    fy += t.ny * normalForce;

    const drop = Math.max(0.28, restLen - wheel.compression);
    wheel.worldX = mountX - upX * drop;
    wheel.worldY = Math.max(targetWheelY, mountY - upY * drop);
    wheel.contactX = wheel.worldX - t.nx * vehicle.wheelRadius;
    wheel.contactY = t.height;

    if (newlyGrounded) {
      const vn = -(state.vx * t.nx + state.vy * t.ny);
      if (vn > 2.2) hitImpact = vn;
    }
  } else {
    wheel.grounded = false;
    wheel.compression += (0 - wheel.compression) * Math.min(1, dt * 18);
    wheel.worldX = restWheelX;
    wheel.worldY = restWheelY;
    wheel.contactX = wheel.worldX;
    wheel.contactY = t.height;
  }

  const rx = wheel.worldX - state.x;
  const ry = wheel.worldY - state.y;
  return { fx, fy, torque: rx * fy - ry * fx, hitImpact };
}

function damageObstacle(
  state: PhysicsState,
  obs: Obstacle,
  amount: number,
  knockVx: number,
  knockVy: number,
  events: GameEvent[]
): boolean {
  if (!obs.alive) return false;
  obs.hp -= amount;
  obs.hitFlash = 0.14;
  if (obs.hp <= 0) {
    obs.alive = false;
    obs.koTimer = 0.72;
    obs.koVx = knockVx;
    obs.koVy = knockVy;
    obs.koRot = (Math.random() > 0.5 ? 1 : -1) * 9;
    state.killsRun++;
    state.killStreak++;
    state.killStreakTimer = 2.8;
    state.comboMultiplier = Math.min(4, state.comboMultiplier + 0.5);
    state.comboTimer = 5.5;
    const streakBonus = state.killStreak >= 3 ? Math.round(obs.coinReward * 0.5) : 0;
    const reward = Math.round((obs.coinReward + streakBonus) * state.comboMultiplier);
    state.bonusCoinsRun += reward;
    state.energy = Math.min(state.maxEnergy, state.energy + 10);
    state.nitro = Math.min(state.maxNitro, state.nitro + 8);
    state.shakeTrauma = Math.min(0.6, state.shakeTrauma + 0.16);
    state.hitstopTimer = Math.max(state.hitstopTimer, 0.028);
    events.push({
      type: 'enemy_kill',
      kind: obs.kind,
      x: obs.x,
      y: obs.y,
      value: reward,
      label: state.killStreak >= 3 ? `COMBO x${state.killStreak}!` : obs.isDestructibleProp ? 'SMASH!' : 'KO!',
    });
    return true;
  }
  events.push({ type: 'enemy_hit', kind: obs.kind, x: obs.x, y: obs.y, value: amount });
  return false;
}

export interface CombatContext {
  obstacles: Obstacle[];
  projectiles: Projectile[];
  boostPads: BoostPad[];
  springPads?: SpringPad[];
  laserVfx: LaserBeamVfx;
  shockwaveVfx: ShockwaveVfx;
  lightningBolts?: LightningBoltVfx[];
  selectedPower: PowerType;
  selectedCharacter?: CharacterId;
  activePowerSlot?: 'vehicle' | 'character';
}

function triggerShockwave(
  state: PhysicsState,
  combat: CombatContext,
  maxR: number,
  dmg: number,
  color: string,
  events: GameEvent[]
): number {
  combat.shockwaveVfx.active = true;
  combat.shockwaveVfx.x = state.x;
  combat.shockwaveVfx.y = state.y;
  combat.shockwaveVfx.radius = 0.8;
  combat.shockwaveVfx.maxRadius = maxR;
  combat.shockwaveVfx.timer = 0.42;
  combat.shockwaveVfx.maxTimer = 0.42;
  combat.shockwaveVfx.color = color;

  let hits = 0;
  for (let i = 0; i < combat.obstacles.length; i++) {
    const obs = combat.obstacles[i];
    if (!obs.alive) continue;
    const dx = obs.x - state.x;
    const dy = obs.y - state.y;
    const d = Math.hypot(dx, dy);
    if (d <= maxR) {
      hits++;
      const nx = d > 0.1 ? dx / d : 1;
      damageObstacle(state, obs, dmg, nx * 13, 8.5, events);
    }
  }
  return hits;
}

function firePiercingBeam(
  state: PhysicsState,
  combat: CombatContext,
  muzzleX: number,
  muzzleY: number,
  cosA: number,
  sinA: number,
  beamLen: number,
  halfWidth: number,
  dmg: number,
  color: string,
  style: NonNullable<LaserBeamVfx['style']>,
  thickness: number,
  duration: number,
  events: GameEvent[]
): number {
  const x2 = muzzleX + cosA * beamLen;
  const y2 = muzzleY + sinA * beamLen;
  combat.laserVfx.active = true;
  combat.laserVfx.x1 = muzzleX;
  combat.laserVfx.y1 = muzzleY;
  combat.laserVfx.x2 = x2;
  combat.laserVfx.y2 = y2;
  combat.laserVfx.timer = duration;
  combat.laserVfx.maxTimer = duration;
  combat.laserVfx.color = color;
  combat.laserVfx.style = style;
  combat.laserVfx.thickness = thickness;

  let hits = 0;
  for (let i = 0; i < combat.obstacles.length; i++) {
    const obs = combat.obstacles[i];
    if (!obs.alive) continue;
    const dx = obs.x - muzzleX;
    const dy = obs.y - muzzleY;
    const proj = dx * cosA + dy * sinA;
    if (proj < -0.5 || proj > beamLen) continue;
    const perp = Math.abs(-dx * sinA + dy * cosA);
    if (perp <= obs.radius + halfWidth) {
      hits++;
      damageObstacle(state, obs, dmg, cosA * 11, 6.8, events);
    }
  }
  return hits;
}

function strikeSkyLightning(
  state: PhysicsState,
  combat: CombatContext,
  mapId: MapId | null,
  count: number,
  dmg: number,
  color: string,
  events: GameEvent[]
): number {
  const candidates = combat.obstacles
    .filter((o) => o.alive && o.x >= state.x + 1 && o.x <= state.x + 30)
    .sort((a, b) => a.x - b.x)
    .slice(0, count);

  const strikeXs: number[] = candidates.map((c) => c.x);
  while (strikeXs.length < count) {
    const idx = strikeXs.length;
    strikeXs.push(state.x + 8 + idx * 6.5);
  }

  let hits = 0;
  for (let i = 0; i < strikeXs.length; i++) {
    const sx = strikeXs[i];
    const groundY = mapId ? getTerrainHeight(mapId, sx) : state.y - 1.2;
    if (combat.lightningBolts) {
      combat.lightningBolts.push({
        active: true,
        x: sx,
        yTop: groundY + 24,
        yBottom: groundY,
        timer: 0.34,
        maxTimer: 0.34,
        color,
        seed: Math.random() * 1000,
      });
    }
    for (let j = 0; j < combat.obstacles.length; j++) {
      const obs = combat.obstacles[j];
      if (!obs.alive) continue;
      if (Math.abs(obs.x - sx) <= obs.radius + 3.2) {
        hits++;
        damageObstacle(state, obs, dmg, 4, 9.5, events);
      }
    }
  }
  return hits;
}

export function fireCharacterPower(
  state: PhysicsState,
  vehicleId: VehicleId,
  stats: EffectiveVehicleStats,
  combat: CombatContext,
  events: GameEvent[],
  mapId: MapId | null = null
): boolean {
  const charId: CharacterId = combat.selectedCharacter ?? 'classic';
  const ch = CHARACTERS[charId];
  if (!ch || !ch.hasPower) return false;
  if (state.crashed || state.weaponCooldown > 0 || state.energy < ch.energyCost) return false;

  const vehicle = VEHICLES[vehicleId];
  const cosA = Math.cos(state.angle);
  const sinA = Math.sin(state.angle);
  const muzzleX = state.x + vehicle.chassisWidth * 0.42 * cosA - 0.55 * sinA;
  const muzzleY = state.y + vehicle.chassisWidth * 0.42 * sinA + 0.55 * cosA;
  const baseDmg = stats.weaponDamage * ch.damageMult;

  state.energy -= ch.energyCost;
  state.weaponCooldown = ch.cooldown;
  state.weaponRecoil = 1.0;

  let hits = 0;
  switch (ch.powerMode) {
    case 'web_shot': {
      // Spider-Man: triple sticky web blasts that snare & smash foes
      const spd = Math.max(35, state.vx + 29);
      for (let i = -1; i <= 1; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'web_shot',
          x: muzzleX,
          y: muzzleY + i * 0.22,
          vx: cosA * spd,
          vy: sinA * spd + i * 2.1,
          radius: 0.68,
          damage: baseDmg * 0.85,
          pierceLeft: 3,
          life: 1.45,
          maxLife: 1.45,
          hitIds: new Set<number>(),
          color: '#f8fafc',
          secondaryColor: '#ef4444',
          spin: 0,
          aoeRadius: 2.2,
        });
      }
      state.shakeTrauma = Math.min(0.32, state.shakeTrauma + 0.1);
      break;
    }
    case 'batarang': {
      // Batman: twin spinning razor metal batarangs that boomerang back
      const spd = Math.max(30, state.vx + 25);
      for (let i = -1; i <= 1; i += 2) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'batarang',
          x: muzzleX,
          y: muzzleY + i * 0.34,
          vx: cosA * spd,
          vy: sinA * spd + i * 1.4,
          radius: 0.72,
          damage: baseDmg * 0.95,
          pierceLeft: 6,
          life: 1.55,
          maxLife: 1.55,
          hitIds: new Set<number>(),
          color: '#facc15',
          secondaryColor: '#1e293b',
          spin: 0,
          boomerang: true,
        });
      }
      state.shakeTrauma = Math.min(0.36, state.shakeTrauma + 0.12);
      break;
    }
    case 'heat_vision': {
      // Superman: wide crimson piercing solar eye-laser
      hits = firePiercingBeam(
        state, combat, muzzleX, muzzleY + 0.28, cosA, sinA,
        34, 1.3, baseDmg * 1.65, '#ef4444', 'heat_vision', 1.75, 0.34, events
      );
      state.shakeTrauma = Math.min(0.55, state.shakeTrauma + 0.22);
      break;
    }
    case 'water_blocks': {
      // Aquaman: twin heavy translucent aqua water cubes that crash & splash
      const spd = Math.max(26, state.vx + 21);
      for (let i = 0; i < 2; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'water_block',
          x: muzzleX + i * cosA * 0.85,
          y: muzzleY + 0.3 + i * 0.38,
          vx: cosA * (spd - i * 2.5),
          vy: sinA * spd + 3.4 + i * 1.4,
          radius: 0.98,
          damage: baseDmg * 1.25,
          pierceLeft: 3,
          life: 1.85,
          maxLife: 1.85,
          hitIds: new Set<number>(),
          color: '#06b6d4',
          secondaryColor: '#bae6fd',
          spin: 0,
          aoeRadius: 4.5,
        });
      }
      state.shakeTrauma = Math.min(0.45, state.shakeTrauma + 0.16);
      break;
    }
    case 'lasso_of_truth': {
      // Wonder Woman: golden lasso whip beam + brief 2s shield
      hits = firePiercingBeam(
        state, combat, muzzleX, muzzleY + 0.15, cosA, sinA,
        26, 1.15, baseDmg * 1.45, '#facc15', 'lasso', 1.3, 0.32, events
      );
      state.shieldTimer = Math.max(state.shieldTimer, 2.0);
      state.shakeTrauma = Math.min(0.42, state.shakeTrauma + 0.16);
      break;
    }
    case 'speed_force': {
      // The Flash: 3 golden speed-force lightning bolts + turbo surge
      hits = strikeSkyLightning(state, combat, mapId, 3, baseDmg * 1.25, '#fde047', events);
      state.vx += cosA * 7.5;
      state.boostPadTimer = Math.max(state.boostPadTimer, 0.75);
      state.shakeTrauma = Math.min(0.5, state.shakeTrauma + 0.2);
      break;
    }
    case 'doom_magic': {
      // Dr. Doom: dual green-black mystic bolts + compact hex shockwave
      const spd = Math.max(30, state.vx + 25);
      for (let i = -1; i <= 1; i += 2) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'doom_magic',
          x: muzzleX,
          y: muzzleY + i * 0.25,
          vx: cosA * spd,
          vy: sinA * spd + i * 2.2,
          radius: 0.72,
          damage: baseDmg * 1.15,
          pierceLeft: 4,
          life: 1.5,
          maxLife: 1.5,
          hitIds: new Set<number>(),
          color: ch.powerColor,
          secondaryColor: ch.powerSecondary,
          spin: 0,
        });
      }
      hits = triggerShockwave(state, combat, 6.2, baseDmg * 0.85, '#22c55e', events);
      state.shakeTrauma = Math.min(0.45, state.shakeTrauma + 0.16);
      break;
    }
    case 'cap_shield': {
      // Captain America: spinning boomerang vibranium shield
      const spd = Math.max(28, state.vx + 22);
      combat.projectiles.push({
        id: nextProjectileId++,
        kind: 'cap_shield',
        x: muzzleX,
        y: muzzleY,
        vx: cosA * spd,
        vy: sinA * spd + 0.9,
        radius: 0.82,
        damage: baseDmg * 1.35,
        pierceLeft: 8,
        life: 1.55,
        maxLife: 1.55,
        hitIds: new Set<number>(),
        color: '#3b82f6',
        secondaryColor: '#ef4444',
        spin: 0,
        boomerang: true,
        returning: false,
      });
      state.shakeTrauma = Math.min(0.32, state.shakeTrauma + 0.1);
      break;
    }
    case 'thor_thunder': {
      // Thor: boomerang Mjolnir + sky lightning bolts
      const spd = Math.max(30, state.vx + 24);
      combat.projectiles.push({
        id: nextProjectileId++,
        kind: 'mjolnir',
        x: muzzleX,
        y: muzzleY + 0.15,
        vx: cosA * spd,
        vy: sinA * spd + 1.1,
        radius: 0.78,
        damage: baseDmg * 1.25,
        pierceLeft: 7,
        life: 1.5,
        maxLife: 1.5,
        hitIds: new Set<number>(),
        color: '#38bdf8',
        secondaryColor: '#facc15',
        spin: 0,
        boomerang: true,
        returning: false,
      });
      hits = strikeSkyLightning(state, combat, mapId, 2, baseDmg * 1.55, '#38bdf8', events);
      state.shakeTrauma = Math.min(0.65, state.shakeTrauma + 0.3);
      break;
    }
    case 'hulk_smash': {
      hits = triggerShockwave(state, combat, 16.5, baseDmg * 1.85, '#84cc16', events);
      state.shakeTrauma = Math.min(0.95, state.shakeTrauma + 0.52);
      state.vx += cosA * 4.2;
      state.boostPadTimer = Math.max(state.boostPadTimer, 0.45);
      break;
    }
    case 'widow_bite': {
      const spd = Math.max(40, state.vx + 34);
      for (let i = 0; i < 2; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'widow_bite',
          x: muzzleX + i * 0.4,
          y: muzzleY + (i === 0 ? -0.18 : 0.22),
          vx: cosA * spd,
          vy: sinA * spd,
          radius: 0.52,
          damage: baseDmg * 0.95,
          pierceLeft: 3,
          life: 1.2,
          maxLife: 1.2,
          hitIds: new Set<number>(),
          color: ch.powerColor,
          secondaryColor: ch.powerSecondary,
        });
      }
      state.shakeTrauma = Math.min(0.25, state.shakeTrauma + 0.06);
      break;
    }
    case 'trick_arrow': {
      const spd = Math.max(36, state.vx + 30);
      combat.projectiles.push({
        id: nextProjectileId++,
        kind: 'trick_arrow',
        x: muzzleX,
        y: muzzleY + 0.1,
        vx: cosA * spd,
        vy: sinA * spd + 1.5,
        radius: 0.58,
        damage: baseDmg * 1.3,
        pierceLeft: 1,
        life: 1.6,
        maxLife: 1.6,
        hitIds: new Set<number>(),
        color: '#a855f7',
        secondaryColor: '#f59e0b',
        aoeRadius: 5.5,
      });
      state.shakeTrauma = Math.min(0.32, state.shakeTrauma + 0.09);
      break;
    }
    case 'ten_rings': {
      const spd = Math.max(31, state.vx + 25);
      for (let i = -1; i <= 1; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'ten_rings',
          x: muzzleX,
          y: muzzleY + i * 0.35,
          vx: cosA * spd,
          vy: sinA * spd + i * 1.8,
          radius: 0.62,
          damage: baseDmg * 1.0,
          pierceLeft: 5,
          life: 1.45,
          maxLife: 1.45,
          hitIds: new Set<number>(),
          color: '#fbbf24',
          secondaryColor: '#f97316',
          spin: i * 1.2,
        });
      }
      state.shakeTrauma = Math.min(0.35, state.shakeTrauma + 0.12);
      break;
    }
    case 'claw_slash': {
      const spd = Math.max(33, state.vx + 28);
      for (let i = -1; i <= 1; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'claw_slash',
          x: muzzleX + 0.25,
          y: muzzleY + i * 0.34,
          vx: cosA * spd,
          vy: sinA * spd + i * 1.4,
          radius: 0.64,
          damage: baseDmg * 1.0,
          pierceLeft: 4,
          life: 0.85,
          maxLife: 0.85,
          hitIds: new Set<number>(),
          color: '#e2e8f0',
          secondaryColor: '#facc15',
        });
      }
      state.shakeTrauma = Math.min(0.32, state.shakeTrauma + 0.11);
      break;
    }
    case 'katana_fury': {
      const spd = Math.max(36, state.vx + 29);
      for (let i = 0; i < 2; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'katana_wave',
          x: muzzleX + i * 0.35,
          y: muzzleY + (i === 0 ? -0.22 : 0.24),
          vx: cosA * spd,
          vy: sinA * spd + (i === 0 ? -0.8 : 0.8),
          radius: 0.72,
          damage: baseDmg * 1.05,
          pierceLeft: 4,
          life: 1.05,
          maxLife: 1.05,
          hitIds: new Set<number>(),
          color: '#ef4444',
          secondaryColor: '#111827',
        });
      }
      state.shakeTrauma = Math.min(0.3, state.shakeTrauma + 0.1);
      break;
    }
    case 'elastic_punch': {
      hits = firePiercingBeam(
        state, combat, muzzleX, muzzleY, cosA, sinA,
        24, 1.05, baseDmg * 1.35, '#38bdf8', 'elastic', 1.15, 0.28, events
      );
      state.shakeTrauma = Math.min(0.38, state.shakeTrauma + 0.14);
      break;
    }
    case 'force_field': {
      state.shieldTimer = Math.max(state.shieldTimer, 3.5);
      hits = triggerShockwave(state, combat, 11.5, baseDmg * 1.15, '#67e8f9', events);
      state.shakeTrauma = Math.min(0.38, state.shakeTrauma + 0.15);
      break;
    }
    case 'supernova_flame': {
      const spd = Math.max(29, state.vx + 24);
      for (let i = -1; i <= 1; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'torch_flame',
          x: muzzleX,
          y: muzzleY,
          vx: cosA * spd,
          vy: sinA * spd + 1.6 + i * 2.8,
          radius: 0.7,
          damage: baseDmg * 1.05,
          pierceLeft: 2,
          life: 1.5,
          maxLife: 1.5,
          hitIds: new Set<number>(),
          color: '#f97316',
          secondaryColor: '#fef08a',
          aoeRadius: 3.4,
        });
      }
      state.shakeTrauma = Math.min(0.4, state.shakeTrauma + 0.14);
      break;
    }
    case 'clobber_slam': {
      hits = triggerShockwave(state, combat, 13.8, baseDmg * 1.75, '#f59e0b', events);
      state.vx += cosA * 5.2;
      state.boostPadTimer = Math.max(state.boostPadTimer, 0.55);
      state.shakeTrauma = Math.min(0.85, state.shakeTrauma + 0.44);
      break;
    }
    case 'element_blaster': {
      const spd = Math.max(38, state.vx + 31);
      for (let i = 0; i < 2; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'starlord_bolt',
          x: muzzleX + i * 0.35,
          y: muzzleY + (i === 0 ? -0.15 : 0.2),
          vx: cosA * spd,
          vy: sinA * spd,
          radius: 0.58,
          damage: baseDmg * 0.95,
          pierceLeft: 3,
          life: 1.3,
          maxLife: 1.3,
          hitIds: new Set<number>(),
          color: i === 0 ? '#fb7185' : '#fb923c',
          secondaryColor: '#ffffff',
        });
      }
      state.vx += cosA * 1.9;
      state.shakeTrauma = Math.min(0.28, state.shakeTrauma + 0.08);
      break;
    }
    case 'godslayer_slash': {
      const spd = Math.max(38, state.vx + 32);
      combat.projectiles.push({
        id: nextProjectileId++,
        kind: 'gamora_slash',
        x: muzzleX,
        y: muzzleY,
        vx: cosA * spd,
        vy: sinA * spd,
        radius: 0.88,
        damage: baseDmg * 1.3,
        pierceLeft: 6,
        life: 1.25,
        maxLife: 1.25,
        hitIds: new Set<number>(),
        color: '#34d399',
        secondaryColor: '#ec4899',
      });
      state.shakeTrauma = Math.min(0.32, state.shakeTrauma + 0.1);
      break;
    }
    case 'cluster_cannon': {
      const spd = Math.max(31, state.vx + 26);
      for (let i = 0; i < 2; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'cluster_rocket',
          x: muzzleX,
          y: muzzleY + (i === 0 ? -0.3 : 0.32),
          vx: cosA * spd,
          vy: sinA * spd + (i === 0 ? -1.4 : 2.1),
          radius: 0.6,
          damage: baseDmg * 1.2,
          pierceLeft: 1,
          life: 1.55,
          maxLife: 1.55,
          hitIds: new Set<number>(),
          color: '#fb923c',
          secondaryColor: '#e2e8f0',
          aoeRadius: 4.8,
        });
      }
      state.shakeTrauma = Math.min(0.42, state.shakeTrauma + 0.15);
      break;
    }
    case 'flora_whip': {
      hits = firePiercingBeam(
        state, combat, muzzleX, muzzleY, cosA, sinA,
        22, 1.1, baseDmg * 1.35, '#4ade80', 'flora', 1.25, 0.3, events
      );
      state.shakeTrauma = Math.min(0.35, state.shakeTrauma + 0.12);
      break;
    }
    case 'empathy_pulse': {
      hits = triggerShockwave(state, combat, 13.0, baseDmg * 1.15, '#5eead4', events);
      state.fuel = Math.min(state.maxFuel, state.fuel + state.maxFuel * 0.08);
      state.shakeTrauma = Math.min(0.32, state.shakeTrauma + 0.12);
      break;
    }
    case 'optic_beam': {
      hits = firePiercingBeam(
        state, combat, muzzleX, muzzleY, cosA, sinA,
        32, 1.25, baseDmg * 1.5, '#f43f5e', 'optic', 1.65, 0.28, events
      );
      state.shakeTrauma = Math.min(0.52, state.shakeTrauma + 0.22);
      break;
    }
    case 'tempest_bolt': {
      hits = strikeSkyLightning(state, combat, mapId, 3, baseDmg * 1.45, '#e0f2fe', events);
      state.shakeTrauma = Math.min(0.6, state.shakeTrauma + 0.28);
      break;
    }
    case 'phoenix_force': {
      const spd = Math.max(36, state.vx + 30);
      combat.projectiles.push({
        id: nextProjectileId++,
        kind: 'phoenix_wave',
        x: muzzleX,
        y: muzzleY,
        vx: cosA * spd,
        vy: sinA * spd,
        radius: 1.08,
        damage: baseDmg * 1.55,
        pierceLeft: 8,
        life: 1.6,
        maxLife: 1.6,
        hitIds: new Set<number>(),
        color: '#f59e0b',
        secondaryColor: '#ec4899',
        aoeRadius: 3.5,
      });
      state.shakeTrauma = Math.min(0.5, state.shakeTrauma + 0.2);
      break;
    }
    case 'magnetic_surge': {
      state.magnetTimer = Math.max(state.magnetTimer, 4.0);
      hits = triggerShockwave(state, combat, 13.5, baseDmg * 1.35, '#c084fc', events);
      state.shakeTrauma = Math.min(0.45, state.shakeTrauma + 0.18);
      break;
    }
    case 'energy_drain': {
      hits = triggerShockwave(state, combat, 12.2, baseDmg * 1.25, '#4ade80', events);
      if (hits > 0) {
        state.energy = Math.min(state.maxEnergy, state.energy + Math.min(35, hits * 11));
        state.nitro = Math.min(state.maxNitro, state.nitro + Math.min(25, hits * 8));
      }
      state.shakeTrauma = Math.min(0.38, state.shakeTrauma + 0.15);
      break;
    }
    case 'repulsor_beam': {
      hits = firePiercingBeam(
        state, combat, muzzleX, muzzleY, cosA, sinA,
        34, 1.35, baseDmg * 1.65, '#38bdf8', 'repulsor', 1.75, 0.3, events
      );
      state.shakeTrauma = Math.min(0.54, state.shakeTrauma + 0.22);
      break;
    }
    case 'eldritch_arts': {
      const spd = Math.max(33, state.vx + 27);
      for (let i = -1; i <= 1; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'eldritch_disc',
          x: muzzleX,
          y: muzzleY + i * 0.42,
          vx: cosA * spd,
          vy: sinA * spd + i * 1.4,
          radius: 0.72,
          damage: baseDmg * 1.05,
          pierceLeft: 4,
          life: 1.45,
          maxLife: 1.45,
          hitIds: new Set<number>(),
          color: '#f59e0b',
          secondaryColor: '#fef08a',
          spin: i * 1.4,
        });
      }
      state.shieldTimer = Math.max(state.shieldTimer, 2.5);
      state.shakeTrauma = Math.min(0.38, state.shakeTrauma + 0.14);
      break;
    }
    case 'chaos_magic': {
      const spd = Math.max(35, state.vx + 29);
      for (let i = 0; i < 2; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'chaos_hex',
          x: muzzleX + i * 0.35,
          y: muzzleY + (i === 0 ? -0.35 : 0.35),
          vx: cosA * spd,
          vy: sinA * spd + (i === 0 ? -0.8 : 0.8),
          radius: 0.76,
          damage: baseDmg * 1.15,
          pierceLeft: 5,
          life: 1.5,
          maxLife: 1.5,
          hitIds: new Set<number>(),
          color: '#f43f5e',
          secondaryColor: '#9f1239',
          aoeRadius: 3.4,
        });
      }
      hits = triggerShockwave(state, combat, 10.0, baseDmg * 1.15, '#f43f5e', events);
      state.shakeTrauma = Math.min(0.56, state.shakeTrauma + 0.22);
      break;
    }
    case 'illusion_blast': {
      const spd = Math.max(40, state.vx + 34);
      for (let i = -1; i <= 1; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'illusion_dagger',
          x: muzzleX,
          y: muzzleY + i * 0.28,
          vx: cosA * spd,
          vy: sinA * spd + i * 1.1,
          radius: 0.56,
          damage: baseDmg * 0.92,
          pierceLeft: 3,
          life: 1.25,
          maxLife: 1.25,
          hitIds: new Set<number>(),
          color: '#22c55e',
          secondaryColor: '#facc15',
        });
      }
      state.vx += cosA * 4.5;
      state.boostPadTimer = Math.max(state.boostPadTimer, 0.45);
      state.shakeTrauma = Math.min(0.32, state.shakeTrauma + 0.1);
      break;
    }
    case 'kinetic_pulse': {
      hits = triggerShockwave(state, combat, 14.5, baseDmg * 1.55, '#a855f7', events);
      state.vx += cosA * 6.2;
      state.boostPadTimer = Math.max(state.boostPadTimer, 0.65);
      state.shakeTrauma = Math.min(0.7, state.shakeTrauma + 0.34);
      break;
    }
    case 'photon_blast': {
      hits = firePiercingBeam(
        state, combat, muzzleX, muzzleY, cosA, sinA,
        36, 1.5, baseDmg * 1.7, '#fde047', 'photon', 1.9, 0.3, events
      );
      state.vx += cosA * 2.4;
      state.shakeTrauma = Math.min(0.58, state.shakeTrauma + 0.24);
      break;
    }
    case 'infinity_surge': {
      hits = triggerShockwave(state, combat, 18.0, baseDmg * 1.75, '#facc15', events);
      hits += strikeSkyLightning(state, combat, mapId, 2, baseDmg * 1.3, '#c084fc', events);
      state.shakeTrauma = Math.min(0.95, state.shakeTrauma + 0.55);
      break;
    }
    case 'pym_disc': {
      const spd = Math.max(32, state.vx + 25);
      for (let i = 0; i < 2; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'pym_disc',
          x: muzzleX + i * 0.25,
          y: muzzleY + (i === 0 ? -0.22 : 0.25),
          vx: cosA * spd,
          vy: sinA * spd + (i === 0 ? -0.9 : 1.0),
          radius: 0.85,
          damage: baseDmg * 1.2,
          pierceLeft: 6,
          life: 1.5,
          maxLife: 1.5,
          hitIds: new Set<number>(),
          color: '#ef4444',
          secondaryColor: '#38bdf8',
          aoeRadius: 3.8,
        });
      }
      state.shakeTrauma = Math.min(0.4, state.shakeTrauma + 0.14);
      break;
    }
    case 'mind_beam': {
      hits = firePiercingBeam(
        state, combat, muzzleX, muzzleY, cosA, sinA,
        34, 1.2, baseDmg * 1.6, '#facc15', 'mind_beam', 1.6, 0.28, events
      );
      state.shakeTrauma = Math.min(0.48, state.shakeTrauma + 0.18);
      break;
    }
    case 'tactical_barrage': {
      const spd = Math.max(44, state.vx + 38);
      for (let i = -1; i <= 1; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'tactical_round',
          x: muzzleX + (i + 1) * 0.22,
          y: muzzleY + i * 0.18,
          vx: cosA * spd,
          vy: sinA * spd + i * 0.7,
          radius: 0.46,
          damage: baseDmg * 0.95,
          pierceLeft: 2,
          life: 1.15,
          maxLife: 1.15,
          hitIds: new Set<number>(),
          color: '#e2e8f0',
          secondaryColor: '#ef4444',
        });
      }
      state.shakeTrauma = Math.min(0.36, state.shakeTrauma + 0.12);
      break;
    }
    case 'gatling_repulsor': {
      // War Machine: 4-round rapid shoulder minigun + repulsor spread
      const spd = Math.max(42, state.vx + 36);
      for (let i = 0; i < 4; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'gatling_bolt',
          x: muzzleX + i * 0.28,
          y: muzzleY + (i - 1.5) * 0.16,
          vx: cosA * spd,
          vy: sinA * spd + (i - 1.5) * 0.9,
          radius: 0.5,
          damage: baseDmg * 0.85,
          pierceLeft: 2,
          life: 1.35,
          maxLife: 1.35,
          hitIds: new Set<number>(),
          color: '#cbd5e1',
          secondaryColor: '#ef4444',
          aoeRadius: 2.2,
        });
      }
      state.shakeTrauma = Math.min(0.32, state.shakeTrauma + 0.1);
      break;
    }
    case 'redwing_strike': {
      // Falcon: twin sweeping boomerang drone wings + speed kick
      const spd = Math.max(36, state.vx + 30);
      for (let i = 0; i < 2; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'redwing_wing',
          x: muzzleX,
          y: muzzleY + (i === 0 ? -0.3 : 0.36),
          vx: cosA * spd,
          vy: sinA * spd + (i === 0 ? -1.1 : 1.5),
          radius: 0.64,
          damage: baseDmg * 1.1,
          pierceLeft: 4,
          life: 1.45,
          maxLife: 1.45,
          hitIds: new Set<number>(),
          color: '#ef4444',
          secondaryColor: '#e2e8f0',
          boomerang: true,
          returning: false,
        });
      }
      state.vx += cosA * 3.8;
      state.boostPadTimer = Math.max(state.boostPadTimer, 0.35);
      state.shakeTrauma = Math.min(0.26, state.shakeTrauma + 0.08);
      break;
    }
    case 'hardlight_fist': {
      // Ms. Marvel: giant expanding crystalline violet hard-light fist projectile
      const spd = Math.max(33, state.vx + 28);
      combat.projectiles.push({
        id: nextProjectileId++,
        kind: 'hardlight_fist',
        x: muzzleX + 0.3,
        y: muzzleY,
        vx: cosA * spd,
        vy: sinA * spd,
        radius: 1.05,
        damage: baseDmg * 1.5,
        pierceLeft: 6,
        life: 1.4,
        maxLife: 1.4,
        hitIds: new Set<number>(),
        color: '#a855f7',
        secondaryColor: '#38bdf8',
        aoeRadius: 3.8,
      });
      state.shieldTimer = Math.max(state.shieldTimer, 1.2);
      state.shakeTrauma = Math.min(0.3, state.shakeTrauma + 0.09);
      break;
    }
    case 'gamma_clap': {
      // She-Hulk: double concentric emerald seismic thunderclap waves
      hits = triggerShockwave(state, combat, 15.2, baseDmg * 1.72, '#22c55e', events);
      state.vx += cosA * 3.6;
      state.boostPadTimer = Math.max(state.boostPadTimer, 0.4);
      state.shakeTrauma = Math.min(0.42, state.shakeTrauma + 0.16);
      break;
    }
    case 'radar_clubs': {
      // Daredevil: triple fast crimson ricochet billy clubs
      const spd = Math.max(38, state.vx + 32);
      for (let i = -1; i <= 1; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'batarang',
          x: muzzleX,
          y: muzzleY + i * 0.28,
          vx: cosA * spd,
          vy: sinA * spd + i * 1.6,
          radius: 0.56,
          damage: baseDmg * 0.98,
          pierceLeft: 4,
          life: 1.25,
          maxLife: 1.25,
          hitIds: new Set<number>(),
          color: '#dc2626',
          secondaryColor: '#fca5a5',
          boomerang: true,
          returning: false,
          spin: i * 1.6,
        });
      }
      state.shakeTrauma = Math.min(0.24, state.shakeTrauma + 0.07);
      break;
    }
    case 'arsenal_volley': {
      // Punisher: heavy explosive 5-shot armor-piercing salvo
      const spd = Math.max(46, state.vx + 40);
      for (let i = 0; i < 5; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'tactical_round',
          x: muzzleX + i * 0.24,
          y: muzzleY + ((i % 2) * 0.26 - 0.13),
          vx: cosA * spd,
          vy: sinA * spd + (i - 2) * 0.8,
          radius: 0.5,
          damage: baseDmg * 0.78,
          pierceLeft: 2,
          life: 1.25,
          maxLife: 1.25,
          hitIds: new Set<number>(),
          color: '#f8fafc',
          secondaryColor: '#f97316',
          aoeRadius: 1.8,
        });
      }
      state.shakeTrauma = Math.min(0.32, state.shakeTrauma + 0.1);
      break;
    }
    case 'crescent_darts': {
      // Moon Knight: twin luminous silver boomerang crescent moons
      const spd = Math.max(36, state.vx + 30);
      for (let i = 0; i < 2; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'crescent_dart',
          x: muzzleX,
          y: muzzleY + (i === 0 ? -0.3 : 0.34),
          vx: cosA * spd,
          vy: sinA * spd + (i === 0 ? -1.4 : 1.4),
          radius: 0.7,
          damage: baseDmg * 1.18,
          pierceLeft: 5,
          life: 1.45,
          maxLife: 1.45,
          hitIds: new Set<number>(),
          color: '#f8fafc',
          secondaryColor: '#38bdf8',
          boomerang: true,
          returning: false,
          spin: 0.5,
        });
      }
      state.shakeTrauma = Math.min(0.24, state.shakeTrauma + 0.07);
      break;
    }
    case 'daywalker_glaive': {
      // Blade: massive crimson-silver spinning vampire-hunter glaive wave
      const spd = Math.max(40, state.vx + 34);
      combat.projectiles.push({
        id: nextProjectileId++,
        kind: 'glaive_wave',
        x: muzzleX + 0.25,
        y: muzzleY,
        vx: cosA * spd,
        vy: sinA * spd,
        radius: 0.96,
        damage: baseDmg * 1.42,
        pierceLeft: 7,
        life: 1.35,
        maxLife: 1.35,
        hitIds: new Set<number>(),
        color: '#ef4444',
        secondaryColor: '#e2e8f0',
        boomerang: true,
        returning: false,
      });
      state.shakeTrauma = Math.min(0.28, state.shakeTrauma + 0.08);
      break;
    }
    case 'hellfire_chain': {
      // Ghost Rider: twin blazing hellfire skull-chain whips that boomerang + scorch
      const spd = Math.max(36, state.vx + 31);
      for (let i = -1; i <= 1; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'hellfire_chain',
          x: muzzleX,
          y: muzzleY + i * 0.34,
          vx: cosA * spd,
          vy: sinA * spd + i * 1.8,
          radius: 0.72,
          damage: baseDmg * 1.08,
          pierceLeft: 4,
          life: 1.4,
          maxLife: 1.4,
          hitIds: new Set<number>(),
          color: '#f97316',
          secondaryColor: '#fde047',
          boomerang: true,
          returning: false,
          aoeRadius: 3.1,
        });
      }
      state.vx += cosA * 3.2;
      state.shakeTrauma = Math.min(0.32, state.shakeTrauma + 0.1);
      break;
    }
    case 'cosmic_surf': {
      // Silver Surfer: wide shimmering Power Cosmic starlight beam + glide boost
      hits = firePiercingBeam(
        state, combat, muzzleX, muzzleY, cosA, sinA,
        38, 1.55, baseDmg * 1.68, '#7dd3fc', 'cosmic_surf', 1.85, 0.32, events
      );
      state.vx += cosA * 4.2;
      state.boostPadTimer = Math.max(state.boostPadTimer, 0.48);
      state.shakeTrauma = Math.min(0.32, state.shakeTrauma + 0.1);
      break;
    }
    case 'solar_void': {
      // Sentry: blinding golden million-suns beam + twin sky lightning
      hits = firePiercingBeam(
        state, combat, muzzleX, muzzleY, cosA, sinA,
        36, 1.65, baseDmg * 1.78, '#facc15', 'solar_void', 2.0, 0.34, events
      );
      hits += strikeSkyLightning(state, combat, mapId, 2, baseDmg * 1.25, '#fef08a', events);
      state.shakeTrauma = Math.min(0.38, state.shakeTrauma + 0.12);
      break;
    }
    case 'dragonfang_wave': {
      // Valkyrie: triple soaring Asgardian golden-white blade arcs
      const spd = Math.max(38, state.vx + 32);
      for (let i = -1; i <= 1; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'gamora_slash',
          x: muzzleX,
          y: muzzleY + i * 0.42,
          vx: cosA * spd,
          vy: sinA * spd + i * 1.5,
          radius: 0.82,
          damage: baseDmg * 1.12,
          pierceLeft: 5,
          life: 1.3,
          maxLife: 1.3,
          hitIds: new Set<number>(),
          color: '#f8fafc',
          secondaryColor: '#facc15',
        });
      }
      state.shakeTrauma = Math.min(0.28, state.shakeTrauma + 0.08);
      break;
    }
    case 'emerald_construct': {
      // Green Lantern: solid hard-light emerald ring beam + 2.8s willpower shield
      hits = firePiercingBeam(
        state, combat, muzzleX, muzzleY, cosA, sinA,
        34, 1.45, baseDmg * 1.58, '#22c55e', 'emerald_construct', 1.85, 0.3, events
      );
      state.shieldTimer = Math.max(state.shieldTimer, 2.8);
      state.shakeTrauma = Math.min(0.3, state.shakeTrauma + 0.09);
      break;
    }
    case 'shazam_bolt': {
      // Shazam: 4-strike Zeus lightning barrage + thunder shockwave
      hits = strikeSkyLightning(state, combat, mapId, 4, baseDmg * 1.45, '#fde047', events);
      hits += triggerShockwave(state, combat, 11.5, baseDmg * 1.1, '#38bdf8', events);
      state.shakeTrauma = Math.min(0.4, state.shakeTrauma + 0.14);
      break;
    }
    case 'sonic_cannon': {
      // Cyborg: triple expanding cyan-red white-noise acoustic shock orbs
      const spd = Math.max(36, state.vx + 31);
      for (let i = 0; i < 3; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'sonic_orb',
          x: muzzleX + i * 0.45,
          y: muzzleY + (i - 1) * 0.18,
          vx: cosA * spd,
          vy: sinA * spd,
          radius: 0.72 + i * 0.12,
          damage: baseDmg * 1.02,
          pierceLeft: 5,
          life: 1.4,
          maxLife: 1.4,
          hitIds: new Set<number>(),
          color: '#38bdf8',
          secondaryColor: '#ef4444',
          aoeRadius: 3.0,
        });
      }
      state.shakeTrauma = Math.min(0.3, state.shakeTrauma + 0.09);
      break;
    }
    case 'martian_vision': {
      // Martian Manhunter: wide psychic crimson eye beam + brief phase shield
      hits = firePiercingBeam(
        state, combat, muzzleX, muzzleY, cosA, sinA,
        35, 1.38, baseDmg * 1.6, '#ef4444', 'martian_vision', 1.75, 0.3, events
      );
      state.shieldTimer = Math.max(state.shieldTimer, 1.6);
      state.shakeTrauma = Math.min(0.3, state.shakeTrauma + 0.09);
      break;
    }
    case 'escrima_volt': {
      // Nightwing: rapid electric arc bolts + sky stun bolt
      const spd = Math.max(42, state.vx + 36);
      for (let i = 0; i < 3; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'widow_bite',
          x: muzzleX + i * 0.25,
          y: muzzleY + (i - 1) * 0.22,
          vx: cosA * spd,
          vy: sinA * spd + (i - 1) * 0.8,
          radius: 0.54,
          damage: baseDmg * 0.92,
          pierceLeft: 3,
          life: 1.25,
          maxLife: 1.25,
          hitIds: new Set<number>(),
          color: '#38bdf8',
          secondaryColor: '#e0f2fe',
        });
      }
      hits = strikeSkyLightning(state, combat, mapId, 1, baseDmg * 1.15, '#38bdf8', events);
      state.shakeTrauma = Math.min(0.24, state.shakeTrauma + 0.07);
      break;
    }
    case 'emerald_arrow': {
      // Green Arrow: triple explosive trick arrow fan
      const spd = Math.max(39, state.vx + 33);
      for (let i = -1; i <= 1; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'emerald_arrow',
          x: muzzleX,
          y: muzzleY + i * 0.24,
          vx: cosA * spd,
          vy: sinA * spd + 1.0 + i * 2.1,
          radius: 0.58,
          damage: baseDmg * 1.06,
          pierceLeft: 2,
          life: 1.55,
          maxLife: 1.55,
          hitIds: new Set<number>(),
          color: '#22c55e',
          secondaryColor: '#86efac',
          aoeRadius: 4.0,
        });
      }
      state.shakeTrauma = Math.min(0.28, state.shakeTrauma + 0.08);
      break;
    }
    case 'krypton_beam': {
      // Supergirl: ultra-long azure-crimson Kryptonian heat vision laser
      hits = firePiercingBeam(
        state, combat, muzzleX, muzzleY, cosA, sinA,
        40, 1.48, baseDmg * 1.72, '#38bdf8', 'krypton_beam', 1.9, 0.3, events
      );
      state.shakeTrauma = Math.min(0.32, state.shakeTrauma + 0.1);
      break;
    }
    case 'chaos_mallet': {
      // Harley Quinn: spinning pink/cyan giant mallet toss + ground boom
      const spd = Math.max(32, state.vx + 27);
      combat.projectiles.push({
        id: nextProjectileId++,
        kind: 'chaos_mallet',
        x: muzzleX,
        y: muzzleY + 0.2,
        vx: cosA * spd,
        vy: sinA * spd + 2.2,
        radius: 0.96,
        damage: baseDmg * 1.45,
        pierceLeft: 5,
        life: 1.5,
        maxLife: 1.5,
        hitIds: new Set<number>(),
        color: '#ec4899',
        secondaryColor: '#06b6d4',
        boomerang: true,
        returning: false,
        aoeRadius: 4.2,
      });
      hits = triggerShockwave(state, combat, 9.5, baseDmg * 0.95, '#ec4899', events);
      state.shakeTrauma = Math.min(0.34, state.shakeTrauma + 0.1);
      break;
    }
    case 'blades_of_chaos': {
      // Kratos: twin fiery chained Blades of Chaos sweeping wide & boomeranging back!
      const spd = Math.max(38, state.vx + 32);
      for (let i = -1; i <= 1; i += 2) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'blade_chaos',
          x: muzzleX + 0.3,
          y: muzzleY + i * 0.42,
          vx: cosA * spd,
          vy: sinA * spd + i * 1.9,
          radius: 0.88,
          damage: baseDmg * 1.38,
          pierceLeft: 6,
          life: 1.35,
          maxLife: 1.35,
          hitIds: new Set<number>(),
          color: '#f97316',
          secondaryColor: '#ef4444',
          boomerang: true,
          returning: false,
          aoeRadius: 3.4,
        });
      }
      hits = triggerShockwave(state, combat, 10.5, baseDmg * 1.15, '#f97316', events);
      state.vx += cosA * 3.4;
      state.shakeTrauma = Math.min(0.35, state.shakeTrauma + 0.11);
      break;
    }
    case 'time_rewind': {
      hits = triggerShockwave(state, combat, 11.5, baseDmg * 1.1, '#2dd4bf', events);
      state.fuel = Math.min(state.maxFuel, state.fuel + 9);
      state.nitro = Math.min(state.maxNitro, state.nitro + 18);
      state.vx += cosA * 2.5;
      state.shakeTrauma = Math.min(0.28, state.shakeTrauma + 0.08);
      break;
    }
    case 'prism_split': {
      const spd = Math.max(44, state.vx + 38);
      for (let i = -2; i <= 2; i++) {
        const ang = state.angle + i * 0.14;
        const c = i % 2 === 0 ? '#e879f9' : '#38bdf8';
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'plasma',
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          radius: 0.44,
          damage: baseDmg * 0.85,
          pierceLeft: 2,
          life: 1.0,
          maxLife: 1.0,
          hitIds: new Set<number>(),
          color: c,
          secondaryColor: '#fde047',
        });
      }
      hits = 1;
      break;
    }
    case 'cyclone_pull': {
      const spd = Math.max(36, state.vx + 28);
      for (let i = -1; i <= 1; i += 2) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'eldritch_disc',
          x: muzzleX + 0.3,
          y: muzzleY + i * 0.45,
          vx: cosA * spd,
          vy: sinA * spd + i * 1.2,
          radius: 0.72,
          damage: baseDmg * 1.08,
          pierceLeft: 4,
          life: 1.25,
          maxLife: 1.25,
          hitIds: new Set<number>(),
          color: '#67e8f9',
          secondaryColor: '#ecfeff',
          spin: 0,
        });
      }
      state.vx += cosA * 4.2;
      state.boostPadTimer = Math.max(state.boostPadTimer, 0.32);
      hits = 1;
      break;
    }
    case 'blink_strike': {
      state.vx += cosA * 6.5;
      hits = triggerShockwave(state, combat, 9.0, baseDmg * 1.25, '#fb923c', events);
      combat.projectiles.push({
        id: nextProjectileId++,
        kind: 'claw_slash',
        x: muzzleX + 0.6,
        y: muzzleY,
        vx: cosA * Math.max(48, state.vx + 42),
        vy: sinA * 20,
        radius: 0.82,
        damage: baseDmg * 1.45,
        pierceLeft: 5,
        life: 0.7,
        maxLife: 0.7,
        hitIds: new Set<number>(),
        color: '#fb923c',
        secondaryColor: '#fde047',
      });
      break;
    }
    case 'chain_tesla': {
      const spd = Math.max(50, state.vx + 44);
      for (let i = 0; i < 3; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'widow_bite',
          x: muzzleX + i * 0.55,
          y: muzzleY + (i - 1) * 0.35,
          vx: cosA * spd,
          vy: sinA * spd + (i - 1) * 2.1,
          radius: 0.5,
          damage: baseDmg * 1.05,
          pierceLeft: 4,
          life: 0.85,
          maxLife: 0.85,
          hitIds: new Set<number>(),
          color: '#38bdf8',
          secondaryColor: '#a5f3fc',
        });
      }
      hits = 1;
      break;
    }
    case 'lava_geyser': {
      const spd = Math.max(30, state.vx + 22);
      for (let i = 0; i < 2; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'torch_flame',
          x: muzzleX + i * 0.7,
          y: muzzleY,
          vx: cosA * (spd + i * 7),
          vy: 10 + i * 4,
          radius: 0.85,
          damage: baseDmg * 1.32,
          pierceLeft: 3,
          life: 1.3,
          maxLife: 1.3,
          hitIds: new Set<number>(),
          color: '#f97316',
          secondaryColor: '#ef4444',
          aoeRadius: 3.4,
        });
      }
      hits = 1;
      break;
    }
    case 'shard_nova': {
      hits = triggerShockwave(state, combat, 10.5, baseDmg * 1.25, '#f472b6', events);
      for (let i = -2; i <= 2; i++) {
        const ang = state.angle + i * 0.25;
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'hardlight_fist',
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(ang) * 34,
          vy: Math.sin(ang) * 34,
          radius: 0.42,
          damage: baseDmg * 0.78,
          pierceLeft: 2,
          life: 0.8,
          maxLife: 0.8,
          hitIds: new Set<number>(),
          color: '#f472b6',
          secondaryColor: '#e879f9',
        });
      }
      break;
    }
    case 'sonic_wave': {
      hits = triggerShockwave(state, combat, 13.0, baseDmg * 1.3, '#fbbf24', events);
      combat.projectiles.push({
        id: nextProjectileId++,
        kind: 'ten_rings',
        x: muzzleX + 0.4,
        y: muzzleY,
        vx: cosA * Math.max(38, state.vx + 32),
        vy: sinA * 18,
        radius: 0.95,
        damage: baseDmg * 1.2,
        pierceLeft: 6,
        life: 0.95,
        maxLife: 0.95,
        hitIds: new Set<number>(),
        color: '#fbbf24',
        secondaryColor: '#f59e0b',
        aoeRadius: 3.8,
      });
      break;
    }
    case 'orbit_blades': {
      const spd = Math.max(36, state.vx + 28);
      for (let i = -1; i <= 1; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'katana_wave',
          x: muzzleX + 0.25,
          y: muzzleY + i * 0.48,
          vx: cosA * spd,
          vy: sinA * spd + i * 2.8,
          radius: 0.66,
          damage: baseDmg * 1.05,
          pierceLeft: 5,
          life: 1.3,
          maxLife: 1.3,
          hitIds: new Set<number>(),
          color: '#f43f5e',
          secondaryColor: '#e2e8f0',
          boomerang: true,
          returning: false,
          spin: 0,
        });
      }
      hits = 1;
      break;
    }
    case 'spore_swarm': {
      const spd = Math.max(28, state.vx + 22);
      for (let i = 0; i < 4; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'flora_whip',
          x: muzzleX,
          y: muzzleY + (i - 1.5) * 0.35,
          vx: cosA * (spd + i * 3),
          vy: sinA * 14 + (i - 1.5) * 2.5,
          radius: 0.56,
          damage: baseDmg * 0.85,
          pierceLeft: 3,
          life: 1.35,
          maxLife: 1.35,
          hitIds: new Set<number>(),
          color: '#a3e635',
          secondaryColor: '#e879f9',
          aoeRadius: 2.2,
        });
      }
      hits = 1;
      break;
    }
    case 'tidal_surge': {
      combat.projectiles.push({
        id: nextProjectileId++,
        kind: 'water_block',
        x: muzzleX + 0.4,
        y: muzzleY,
        vx: cosA * Math.max(36, state.vx + 28),
        vy: sinA * 14 + 2,
        radius: 1.05,
        damage: baseDmg * 1.48,
        pierceLeft: 7,
        life: 1.25,
        maxLife: 1.25,
        hitIds: new Set<number>(),
        color: '#0ea5e9',
        secondaryColor: '#2dd4bf',
        aoeRadius: 3.8,
      });
      state.vx += cosA * 3.8;
      hits = 1;
      break;
    }
    case 'eclipse_dash': {
      combat.projectiles.push({
        id: nextProjectileId++,
        kind: 'glaive_wave',
        x: muzzleX + 0.5,
        y: muzzleY,
        vx: cosA * Math.max(46, state.vx + 40),
        vy: sinA * 22,
        radius: 0.92,
        damage: baseDmg * 1.58,
        pierceLeft: 6,
        life: 1.05,
        maxLife: 1.05,
        hitIds: new Set<number>(),
        color: '#c084fc',
        secondaryColor: '#fb923c',
        aoeRadius: 3.5,
      });
      state.vx += cosA * 5.2;
      state.boostPadTimer = Math.max(state.boostPadTimer, 0.35);
      hits = 1;
      break;
    }
    case 'gear_turret': {
      const spd = Math.max(42, state.vx + 36);
      for (let i = 0; i < 3; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'pym_disc',
          x: muzzleX + i * 0.35,
          y: muzzleY + (i - 1) * 0.25,
          vx: cosA * spd,
          vy: sinA * spd + (i - 1) * 1.8,
          radius: 0.52,
          damage: baseDmg * 0.92,
          pierceLeft: 3,
          life: 1.1,
          maxLife: 1.1,
          hitIds: new Set<number>(),
          color: '#f59e0b',
          secondaryColor: '#94a3b8',
          spin: 0,
        });
      }
      hits = 1;
      break;
    }
    case 'frost_shatter': {
      const spd = Math.max(46, state.vx + 38);
      for (let i = -1.5; i <= 1.5; i += 1) {
        const ang = state.angle + i * 0.11;
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'emerald_arrow',
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          radius: 0.44,
          damage: baseDmg * 0.92,
          pierceLeft: 3,
          life: 1.0,
          maxLife: 1.0,
          hitIds: new Set<number>(),
          color: '#bae6fd',
          secondaryColor: '#0284c7',
        });
      }
      hits = 1;
      break;
    }
    case 'meteor_rain': {
      for (let i = 0; i < 3; i++) {
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'cluster_rocket',
          x: state.x + 7 + i * 5.2,
          y: state.y + 11 + i * 2.2,
          vx: 14,
          vy: -26,
          radius: 0.8,
          damage: baseDmg * 1.4,
          pierceLeft: 3,
          life: 1.25,
          maxLife: 1.25,
          hitIds: new Set<number>(),
          color: '#f97316',
          secondaryColor: '#fde047',
          aoeRadius: 3.6,
        });
      }
      hits = 1;
      break;
    }
    case 'emp_glitch': {
      hits = triggerShockwave(state, combat, 12.2, baseDmg * 1.2, '#22d3ee', events);
      if (hits > 0) {
        state.energy = Math.min(state.maxEnergy, state.energy + Math.min(14, hits * 4));
      }
      break;
    }
    case 'zero_grav_lift': {
      state.vy = Math.max(state.vy, 11.5);
      state.vx += cosA * 3.0;
      hits = triggerShockwave(state, combat, 9.8, baseDmg * 1.05, '#818cf8', events);
      break;
    }
    case 'wing_flare': {
      const spd = Math.max(45, state.vx + 39);
      for (let i = -2; i <= 2; i++) {
        const ang = state.angle + i * 0.1;
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'starlord_bolt',
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          radius: 0.44,
          damage: baseDmg * 0.86,
          pierceLeft: 3,
          life: 0.95,
          maxLife: 0.95,
          hitIds: new Set<number>(),
          color: '#facc15',
          secondaryColor: '#fb923c',
        });
      }
      hits = 1;
      break;
    }
    case 'origami_volley': {
      const spd = Math.max(42, state.vx + 34);
      for (let i = -2; i <= 2; i++) {
        const ang = state.angle + i * 0.13;
        combat.projectiles.push({
          id: nextProjectileId++,
          kind: 'crescent_dart',
          x: muzzleX,
          y: muzzleY + i * 0.18,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          radius: 0.46,
          damage: baseDmg * 0.84,
          pierceLeft: 3,
          life: 1.05,
          maxLife: 1.05,
          hitIds: new Set<number>(),
          color: '#fb7185',
          secondaryColor: '#f8fafc',
          spin: 0,
        });
      }
      hits = 1;
      break;
    }
    case 'star_lullaby': {
      hits = triggerShockwave(state, combat, 11.2, baseDmg * 1.12, '#c084fc', events);
      state.shieldTimer = Math.max(state.shieldTimer, 2.2);
      break;
    }
    case 'classic_boost': {
      hits = triggerShockwave(state, combat, 9.5, baseDmg * 1.25, '#f59e0b', events);
      state.vx += cosA * 5.0;
      state.boostPadTimer = Math.max(state.boostPadTimer, 0.55);
      state.shakeTrauma = Math.min(0.35, state.shakeTrauma + 0.14);
      break;
    }
  }

  events.push({
    type: 'character_power',
    x: muzzleX,
    y: muzzleY,
    value: hits,
    label: ch.powerShort.toUpperCase(),
  });
  return true;
}

export function fireWeaponPower(
  state: PhysicsState,
  vehicleId: VehicleId,
  stats: EffectiveVehicleStats,
  combat: CombatContext,
  events: GameEvent[],
  mapId: MapId | null = null
): boolean {
  if (combat.activePowerSlot === 'character' && CHARACTERS[combat.selectedCharacter ?? 'classic']?.hasPower) {
    return fireCharacterPower(state, vehicleId, stats, combat, events, mapId);
  }
  const power = POWER_META[combat.selectedPower];
  if (state.crashed || state.weaponCooldown > 0 || state.energy < power.cost) return false;

  const vehicle = VEHICLES[vehicleId];
  const cosA = Math.cos(state.angle);
  const sinA = Math.sin(state.angle);
  const muzzleX = state.x + vehicle.chassisWidth * 0.42 * cosA - 0.55 * sinA;
  const muzzleY = state.y + vehicle.chassisWidth * 0.42 * sinA + 0.55 * cosA;

  state.energy -= power.cost;
  state.weaponCooldown = power.cooldown;
  state.weaponRecoil = 1.0;

  if (combat.selectedPower === 'laser') {
    const beamLen = 28;
    const x2 = muzzleX + cosA * beamLen;
    const y2 = muzzleY + sinA * beamLen;
    combat.laserVfx.active = true;
    combat.laserVfx.x1 = muzzleX;
    combat.laserVfx.y1 = muzzleY;
    combat.laserVfx.x2 = x2;
    combat.laserVfx.y2 = y2;
    combat.laserVfx.timer = 0.24;
    combat.laserVfx.maxTimer = 0.24;
    combat.laserVfx.color = '#fb7185';
    state.shakeTrauma = Math.min(0.42, state.shakeTrauma + 0.14);

    // Line-segment piercing check through EVERY obstacle along beam!
    let hits = 0;
    for (let i = 0; i < combat.obstacles.length; i++) {
      const obs = combat.obstacles[i];
      if (!obs.alive) continue;
      const dx = obs.x - muzzleX;
      const dy = obs.y - muzzleY;
      const proj = dx * cosA + dy * sinA;
      if (proj < -0.5 || proj > beamLen) continue;
      const perp = Math.abs(-dx * sinA + dy * cosA);
      if (perp <= obs.radius + 0.65) {
        hits++;
        damageObstacle(state, obs, stats.weaponDamage * 1.45, cosA * 10, 6.5, events);
      }
    }
    events.push({ type: 'weapon_laser', x: muzzleX, y: muzzleY, value: hits });
    return true;
  }

  if (combat.selectedPower === 'fire') {
    const spd = Math.max(26, state.vx + 22);
    combat.projectiles.push({
      id: nextProjectileId++,
      kind: 'fire',
      x: muzzleX,
      y: muzzleY,
      vx: cosA * spd,
      vy: sinA * spd + 1.8,
      radius: 0.72,
      damage: stats.weaponDamage * 1.25,
      pierceLeft: 2,
      life: 1.8,
      maxLife: 1.8,
      hitIds: new Set<number>(),
    });
    state.vx -= cosA * 0.8;
    state.shakeTrauma = Math.min(0.35, state.shakeTrauma + 0.1);
    events.push({ type: 'weapon_fire', x: muzzleX, y: muzzleY });
    return true;
  }

  if (combat.selectedPower === 'plasma') {
    const spd = Math.max(38, state.vx + 32);
    combat.projectiles.push({
      id: nextProjectileId++,
      kind: 'plasma',
      x: muzzleX,
      y: muzzleY,
      vx: cosA * spd,
      vy: sinA * spd,
      radius: 0.62,
      damage: stats.weaponDamage * 1.15,
      pierceLeft: 5,
      life: 1.4,
      maxLife: 1.4,
      hitIds: new Set<number>(),
    });
    state.shakeTrauma = Math.min(0.28, state.shakeTrauma + 0.08);
    events.push({ type: 'weapon_plasma', x: muzzleX, y: muzzleY });
    return true;
  }

  // Shockwave Nova: massive 360° EMP pulse
  const maxR = 13.5;
  combat.shockwaveVfx.active = true;
  combat.shockwaveVfx.x = state.x;
  combat.shockwaveVfx.y = state.y;
  combat.shockwaveVfx.radius = 0.8;
  combat.shockwaveVfx.maxRadius = maxR;
  combat.shockwaveVfx.timer = 0.42;
  combat.shockwaveVfx.maxTimer = 0.42;
  state.shakeTrauma = Math.min(0.85, state.shakeTrauma + 0.42);
  state.vx += cosA * 4.5;
  state.boostPadTimer = Math.max(state.boostPadTimer, 0.5);

  let hits = 0;
  for (let i = 0; i < combat.obstacles.length; i++) {
    const obs = combat.obstacles[i];
    if (!obs.alive) continue;
    const dx = obs.x - state.x;
    const dy = obs.y - state.y;
    const d = Math.hypot(dx, dy);
    if (d <= maxR) {
      hits++;
      const nx = d > 0.1 ? dx / d : 1;
      damageObstacle(state, obs, stats.weaponDamage * 2.1, nx * 13, 8.5, events);
    }
  }
  events.push({ type: 'weapon_nova', x: state.x, y: state.y, value: hits });
  return true;
}

export function stepVehiclePhysics(
  state: PhysicsState,
  input: InputState,
  vehicleId: VehicleId,
  mapId: MapId,
  stats: EffectiveVehicleStats,
  pickups: PickupItem[],
  dt: number,
  events: GameEvent[],
  combat?: CombatContext
): void {
  const vehicle = VEHICLES[vehicleId];
  const map = MAPS[mapId];

  state.shakeTrauma = Math.max(0, state.shakeTrauma - dt * 1.9);
  state.hurtFlash = Math.max(0, state.hurtFlash - dt * 3.5);
  state.weaponCooldown = Math.max(0, state.weaponCooldown - dt);
  state.weaponRecoil = Math.max(0, state.weaponRecoil - dt * 5.2);
  state.boostPadTimer = Math.max(0, state.boostPadTimer - dt);
  state.magnetTimer = Math.max(0, state.magnetTimer - dt);
  state.shieldTimer = Math.max(0, state.shieldTimer - dt);

  if (state.killStreakTimer > 0) {
    state.killStreakTimer = Math.max(0, state.killStreakTimer - dt);
    if (state.killStreakTimer === 0) state.killStreak = 0;
  }
  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - dt);
    if (state.comboTimer === 0) state.comboMultiplier = 1;
  }

  // Update VFX timers even during hitstop
  if (combat) {
    if (combat.laserVfx.active) {
      combat.laserVfx.timer -= dt;
      if (combat.laserVfx.timer <= 0) combat.laserVfx.active = false;
    }
    if (combat.shockwaveVfx.active) {
      combat.shockwaveVfx.timer -= dt;
      const u = 1 - Math.max(0, combat.shockwaveVfx.timer / combat.shockwaveVfx.maxTimer);
      combat.shockwaveVfx.radius = combat.shockwaveVfx.maxRadius * (1 - (1 - u) * (1 - u));
      if (combat.shockwaveVfx.timer <= 0) combat.shockwaveVfx.active = false;
    }
    if (combat.lightningBolts) {
      for (let i = combat.lightningBolts.length - 1; i >= 0; i--) {
        const bolt = combat.lightningBolts[i];
        bolt.timer -= dt;
        if (bolt.timer <= 0) combat.lightningBolts.splice(i, 1);
      }
    }
  }

  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }

  state.elapsedTime += dt;
  if (state.coinComboTimer > 0) {
    state.coinComboTimer = Math.max(0, state.coinComboTimer - dt);
    if (state.coinComboTimer === 0) state.coinCombo = 0;
  }

  // Energy Core passive recharge
  if (!state.crashed) {
    state.energy = Math.min(state.maxEnergy, state.energy + stats.energyRegen * dt);
  }

  // Trigger combat weapon power!
  if (!state.crashed && input.fire && combat) {
    fireWeaponPower(state, vehicleId, stats, combat, events, mapId);
  }

  const hasFuel = state.fuel > 0;
  const activeGas = !state.crashed && hasFuel && input.gas;
  const activeBrake = !state.crashed && hasFuel && input.brake;
  state.braking = activeBrake;
  const wantNitro = !state.crashed && hasFuel && input.nitro && state.nitro > 1;
  if (wantNitro && !state.nitroActive) {
    events.push({ type: 'nitro_start', x: state.x, y: state.y });
  }
  state.nitroActive = wantNitro;

  const cosA = Math.cos(state.angle);
  const sinA = Math.sin(state.angle);
  const fwdX = cosA;
  const fwdY = sinA;
  const upX = -sinA;
  const upY = cosA;

  let totalFx = map.windForce ? map.windForce * vehicle.mass : 0;
  const gravityMod = map.gravityPulse
    ? 1 + Math.sin(state.distance * 0.08) * map.gravityPulse
    : 1;
  let totalFy = -vehicle.mass * map.gravity * gravityMod;
  let totalTorque = 0;

  const rearRes = updateWheelContact(state, state.rear, cosA, sinA, upX, upY, vehicle, stats, map, dt);
  const frontRes = updateWheelContact(state, state.front, cosA, sinA, upX, upY, vehicle, stats, map, dt);
  totalFx += rearRes.fx + frontRes.fx;
  totalFy += rearRes.fy + frontRes.fy;
  totalTorque += rearRes.torque + frontRes.torque;

  const anyGrounded = state.rear.grounded || state.front.grounded;
  const bothGrounded = state.rear.grounded && state.front.grounded;

  let nSumX = 0;
  let nSumY = 0;
  if (state.rear.grounded) {
    nSumX += state.rear.groundNormalX;
    nSumY += state.rear.groundNormalY;
  }
  if (state.front.grounded) {
    nSumX += state.front.groundNormalX;
    nSumY += state.front.groundNormalY;
  }
  const nLen = Math.hypot(nSumX, nSumY);
  const avgNx = nLen > 0.001 ? nSumX / nLen : 0;
  const avgNy = nLen > 0.001 ? nSumY / nLen : 1;
  const avgTx = avgNy;
  const avgTy = -avgNx;

  const speedAlongSlope = state.vx * avgTx + state.vy * avgTy;
  const grip = stats.grip * map.gripMultiplier;

  if (anyGrounded) {
    const driveRatio = bothGrounded ? 1.0 : 0.72;
    const driveTorqueBase = stats.torque * driveRatio * grip;
    let driveForce = 0;

    if (activeGas) {
      const speedFactor = Math.max(0.18, 1 - Math.max(0, speedAlongSlope) / (stats.maxWheelSpeed * 1.15));
      driveForce = driveTorqueBase * speedFactor * 1.08;
      totalTorque += vehicle.mass * 3.1 * (bothGrounded ? 1 : 0.4);
      state.rear.angVel = Math.max(state.rear.angVel, (speedAlongSlope / vehicle.wheelRadius) * 1.15 + 4);
      state.front.angVel = speedAlongSlope / vehicle.wheelRadius + 2;
    } else if (activeBrake) {
      if (speedAlongSlope > 1.2) {
        driveForce = -driveTorqueBase * 1.25;
        totalTorque -= vehicle.mass * 2.8;
      } else {
        const revFactor = Math.max(0.25, 1 - Math.max(0, -speedAlongSlope) / 14);
        driveForce = -driveTorqueBase * 0.72 * revFactor;
      }
      state.rear.angVel = speedAlongSlope / vehicle.wheelRadius - 2.5;
      state.front.angVel = speedAlongSlope / vehicle.wheelRadius - 2.5;
    } else {
      driveForce = -speedAlongSlope * vehicle.mass * 0.45;
      const rolling = speedAlongSlope / vehicle.wheelRadius;
      state.rear.angVel = rolling;
      state.front.angVel = rolling;
    }

    totalFx += avgTx * driveForce;
    totalFy += avgTy * driveForce;

    const expectedV = state.rear.angVel * vehicle.wheelRadius;
    state.rear.slipRatio = Math.min(1, Math.abs(expectedV - speedAlongSlope) / 10);
    state.front.slipRatio = Math.min(1, activeBrake && speedAlongSlope > 2 ? 0.85 : 0.08);
  } else {
    state.rear.slipRatio = 0;
    state.front.slipRatio = 0;
    if (activeGas) {
      totalTorque += stats.airTorque;
      state.rear.angVel += 18 * dt;
      state.front.angVel += 10 * dt;
    } else if (activeBrake) {
      totalTorque -= stats.airTorque;
      state.rear.angVel -= 14 * dt;
      state.front.angVel -= 14 * dt;
    }
    state.rear.angVel *= 0.992;
    state.front.angVel *= 0.992;
  }

  // Nitro boost + Track boost pad surge
  if (state.nitroActive || state.boostPadTimer > 0) {
    const mult = state.nitroActive && state.boostPadTimer > 0 ? 1.45 : state.boostPadTimer > 0 ? 1.25 : 1.0;
    const boostForce = stats.nitroPower * vehicle.mass * 0.92 * mult;
    totalFx += fwdX * boostForce;
    totalFy += fwdY * boostForce;
    if (!anyGrounded && state.nitroActive) totalTorque += vehicle.mass * 0.9;
    if (state.nitroActive) state.nitro = Math.max(0, state.nitro - 27 * dt);
    state.shakeTrauma = Math.min(0.32, Math.max(state.shakeTrauma, 0.14));
  } else {
    state.nitro = Math.min(state.maxNitro, state.nitro + (anyGrounded ? 2.4 : 0.5) * dt);
  }

  const speed = Math.hypot(state.vx, state.vy);
  const dragCoeff = 0.011 * vehicle.mass;
  totalFx -= state.vx * speed * dragCoeff;
  totalFy -= state.vy * speed * dragCoeff;

  const angDamp = anyGrounded ? 4.8 : 1.05;
  totalTorque -= state.angVel * vehicle.inertia * angDamp;

  state.vx += (totalFx / vehicle.mass) * dt;
  state.vy += (totalFy / vehicle.mass) * dt;
  state.angVel += (totalTorque / vehicle.inertia) * dt;

  const maxLinSpeed = 48;
  const curSpd = Math.hypot(state.vx, state.vy);
  if (curSpd > maxLinSpeed) {
    state.vx = (state.vx / curSpd) * maxLinSpeed;
    state.vy = (state.vy / curSpd) * maxLinSpeed;
  }
  state.angVel = Math.max(-7.6, Math.min(7.6, state.angVel));

  state.x += state.vx * dt;
  state.y += state.vy * dt;
  state.angle += state.angVel * dt;

  if (state.x < -10) {
    state.x = -10;
    state.vx = Math.max(0, state.vx);
  }

  state.rear.angle += state.rear.angVel * dt;
  state.front.angle += state.front.angVel * dt;

  const centerGround = sampleTerrain(mapId, state.x);
  const bellyClearance = centerGround.height + 0.42;
  if (state.y < bellyClearance) {
    state.y = bellyClearance;
    const vn = state.vx * centerGround.nx + state.vy * centerGround.ny;
    if (vn < 0) {
      state.vx -= centerGround.nx * vn * 1.18;
      state.vy -= centerGround.ny * vn * 1.18;
      state.vx *= 0.9;
      if (Math.abs(vn) > 4) state.shakeTrauma = Math.min(1, state.shakeTrauma + Math.abs(vn) * 0.04);
    }
  }

  // Bobblehead driver & rollbar/roof crash check
  state.head.x = state.x + vehicle.driverOffsetX * cosA - vehicle.driverOffsetY * sinA;
  state.head.y = state.y + vehicle.driverOffsetX * sinA + vehicle.driverOffsetY * cosA;
  const headPitchTarget = Math.max(-0.55, Math.min(0.55, -state.vx * 0.015 + state.angVel * 0.05));
  state.head.angVel += (headPitchTarget - state.head.angle) * 65 * dt - state.head.angVel * 8.5 * dt;
  state.head.angle += state.head.angVel * dt;
  if (state.head.impactCooldown > 0) state.head.impactCooldown = Math.max(0, state.head.impactCooldown - dt);

  if (state.crashed) {
    state.vx *= Math.max(0, 1 - dt * 2.2);
    state.angVel *= Math.max(0, 1 - dt * 3.0);
  }

  const helmetOffsetY = vehicle.driverOffsetY + 0.22;
  const helmetX = state.x + vehicle.driverOffsetX * cosA - helmetOffsetY * sinA;
  const helmetY = state.y + vehicle.driverOffsetX * sinA + helmetOffsetY * cosA;
  const headGround = sampleTerrain(mapId, helmetX);
  const headRadius = 0.34;
  if (helmetY - headRadius < headGround.height) {
    const pen = headGround.height - (helmetY - headRadius);
    state.y += pen * 0.92;
    state.head.y += pen * 0.92;

    if (state.shieldTimer > 0) {
      state.vy = Math.max(state.vy, 1.4);
      state.head.impactCooldown = 0.25;
    } else if (!state.crashed && state.head.impactCooldown <= 0) {
      const impactVel = Math.max(2.5, Math.hypot(state.vx * 0.35, state.vy));
      const cosUp = Math.cos(state.angle);
      const flippedUpsideDown = cosUp < -0.25;
      const deeplyInverted = cosUp < -0.45;

      if (flippedUpsideDown && (deeplyInverted || impactVel > 4.2)) {
        state.health = 0;
        state.hurtFlash = 1.0;
        state.head.impactCooldown = 0.42;
        state.vx *= 0.35;
        state.vy = Math.min(state.vy, 0.5);
        state.angVel *= 0.25;
        state.shakeTrauma = 1.0;
        state.hitstopTimer = 0.045;
        state.crashed = true;
        state.failReason = 'crash';
        events.push({ type: 'crash', x: helmetX, y: helmetY, intensity: 1 });
      } else if (flippedUpsideDown) {
        const dmg = Math.round((55 + impactVel * 4.5) / stats.rollbarMult);
        state.health = Math.max(0, state.health - dmg);
        state.hurtFlash = 1.0;
        state.head.impactCooldown = 0.38;
        state.vy = Math.min(state.vy, 0.8);
        state.vx *= 0.6;
        state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.6);
        state.hitstopTimer = 0.045;
        if (state.health <= 0) {
          state.crashed = true;
          state.failReason = 'crash';
          events.push({ type: 'crash', x: helmetX, y: helmetY, intensity: 1 });
        } else {
          events.push({ type: 'hurt', x: helmetX, y: helmetY, value: dmg });
        }
      } else if (!anyGrounded && pen > 0.26 && impactVel > 4.5) {
        const dmg = Math.round((16 + impactVel * 3.5) / stats.rollbarMult);
        state.health = Math.max(0, state.health - dmg);
        state.hurtFlash = 0.85;
        state.head.impactCooldown = 0.42;
        state.vy = Math.max(1.2, Math.abs(state.vy) * 0.22);
        state.shakeTrauma = Math.min(1, state.shakeTrauma + 0.42);
        if (state.health <= 0) {
          state.crashed = true;
          state.failReason = 'crash';
          events.push({ type: 'crash', x: helmetX, y: helmetY, intensity: 1 });
        } else {
          events.push({ type: 'hurt', x: helmetX, y: helmetY, value: dmg });
        }
      }
    }
  }

  // Update Boost Pads, Obstacles & Projectiles
  if (combat) {
    // Boost Pads
    for (let i = 0; i < combat.boostPads.length; i++) {
      const pad = combat.boostPads[i];
      if (pad.cooldown > 0) pad.cooldown = Math.max(0, pad.cooldown - dt);
      if (pad.cooldown <= 0 && anyGrounded && Math.abs(state.x - pad.x) < pad.width * 0.55 && Math.abs(state.y - pad.y) < 2.2) {
        pad.cooldown = 1.4;
        state.boostPadTimer = 0.85;
        state.nitro = Math.min(state.maxNitro, state.nitro + 18);
        state.shakeTrauma = Math.min(0.45, state.shakeTrauma + 0.2);
        events.push({ type: 'boost_pad', x: pad.x, y: pad.y + 0.5, label: 'TURBO PAD!' });
      }
    }

    // Golden Spring / Trampoline Jump Pads
    if (combat.springPads) {
      for (let i = 0; i < combat.springPads.length; i++) {
        const sp = combat.springPads[i];
        if (sp.cooldown > 0) sp.cooldown = Math.max(0, sp.cooldown - dt);
        if (sp.compress > 0) sp.compress = Math.max(0, sp.compress - dt * 3.8);
        if (sp.cooldown <= 0 && !state.crashed && Math.abs(state.x - sp.x) < sp.width * 0.65 && Math.abs(state.y - sp.y) < 2.25) {
          sp.cooldown = 0.85;
          sp.compress = 1.0;
          state.vy = Math.max(state.vy, sp.power);
          state.vx += 2.6;
          state.angVel = Math.max(state.angVel, 1.35);
          state.energy = Math.min(state.maxEnergy, state.energy + 12);
          state.shakeTrauma = Math.min(0.5, state.shakeTrauma + 0.22);
          events.push({ type: 'spring_pad', x: sp.x, y: sp.y + 0.6, label: 'MEGA LAUNCH!' });
        }
      }
    }

    // Move Projectiles & pierce/explode/boomerang enemies
    for (let i = combat.projectiles.length - 1; i >= 0; i--) {
      const proj = combat.projectiles[i];
      proj.life -= dt;
      if (proj.spin !== undefined) proj.spin += dt * 18;

      if (proj.boomerang) {
        if (!proj.returning && proj.life < proj.maxLife * 0.5) {
          proj.returning = true;
          // Allow boomerang to strike enemies a second time on return trip!
          proj.hitIds.clear();
        }
        if (proj.returning) {
          const dx = state.x - proj.x;
          const dy = state.y + 0.45 - proj.y;
          const d = Math.hypot(dx, dy);
          if (d < 1.85) {
            combat.projectiles.splice(i, 1);
            continue;
          }
          const pullSpd = Math.max(30, Math.abs(state.vx) + 26);
          proj.vx += ((dx / d) * pullSpd - proj.vx) * Math.min(1, dt * 10);
          proj.vy += ((dy / d) * pullSpd - proj.vy) * Math.min(1, dt * 10);
        }
      }

      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      if (proj.kind === 'fire' || proj.kind === 'torch_flame' || proj.kind === 'trick_arrow' || proj.kind === 'water_block') {
        proj.vy -= map.gravity * (proj.kind === 'trick_arrow' ? 0.14 : proj.kind === 'water_block' ? 0.3 : 0.22) * dt;
      }

      const gh = getTerrainHeight(mapId, proj.x);
      if (proj.life <= 0 || (!proj.boomerang && proj.y < gh - 0.15)) {
        combat.projectiles.splice(i, 1);
        continue;
      }
      if (proj.boomerang && proj.y < gh + 0.35) {
        proj.y = gh + 0.35;
      }

      let removed = false;
      for (let j = 0; j < combat.obstacles.length; j++) {
        const obs = combat.obstacles[j];
        if (!obs.alive || proj.hitIds.has(obs.id)) continue;
        const d = Math.hypot(proj.x - obs.x, proj.y - obs.y);
        if (d <= proj.radius + obs.radius + 0.32) {
          proj.hitIds.add(obs.id);
          damageObstacle(state, obs, proj.damage, Math.sign(proj.vx || 1) * 9, 6, events);

          // Fireballs & AoE projectiles deal splash damage around impact
          const splashR = proj.aoeRadius ?? (proj.kind === 'fire' ? 3.8 : 0);
          if (splashR > 0) {
            for (let k = 0; k < combat.obstacles.length; k++) {
              const other = combat.obstacles[k];
              if (!other.alive || other.id === obs.id) continue;
              if (Math.hypot(other.x - proj.x, other.y - proj.y) <= splashR) {
                damageObstacle(state, other, proj.damage * 0.65, Math.sign(proj.vx || 1) * 7, 5, events);
              }
            }
          }

          proj.pierceLeft--;
          if (proj.pierceLeft <= 0) {
            combat.projectiles.splice(i, 1);
            removed = true;
            break;
          }
        }
      }
      if (removed) continue;
    }

    // Move Obstacles / Monsters & check player collisions
    for (let i = 0; i < combat.obstacles.length; i++) {
      const obs = combat.obstacles[i];
      obs.animPhase += dt * (obs.speed > 0 ? 5.2 : 1.5);
      if (obs.hitFlash > 0) obs.hitFlash = Math.max(0, obs.hitFlash - dt);

      if (!obs.alive) {
        if (obs.koTimer > 0) {
          obs.koTimer -= dt;
          obs.koVy -= map.gravity * 0.85 * dt;
          obs.x += obs.koVx * dt;
          obs.y += obs.koVy * dt;
        }
        continue;
      }

      if (obs.patrolRange > 0 && obs.speed > 0) {
        obs.x += obs.dir * obs.speed * dt;
        if (obs.x > obs.baseX + obs.patrolRange) obs.dir = -1;
        if (obs.x < obs.baseX - obs.patrolRange) obs.dir = 1;
        if (obs.isFlying) {
          obs.y = getTerrainHeight(mapId, obs.x) + 2.8 + Math.sin(obs.animPhase * 0.65) * 0.7;
        } else {
          const hop = obs.kind === 'slime' ? Math.abs(Math.sin(obs.animPhase * 0.9)) * 0.95 : obs.kind === 'spider' ? Math.abs(Math.sin(obs.animPhase * 1.6)) * 0.28 : 0;
          obs.y = getTerrainHeight(mapId, obs.x) + obs.radius * 0.88 + hop;
        }
      }

      // Collision with player vehicle
      if (!state.crashed) {
        const dx = obs.x - state.x;
        const dy = obs.y - state.y;
        const hitR = obs.radius + 1.42;
        if (dx * dx + dy * dy < hitR * hitR) {
          if (obs.isDestructibleProp && obs.kind === 'crate') {
            // Crates shatter effortlessly on ram!
            damageObstacle(state, obs, 999, Math.max(8, state.vx * 1.3), 7, events);
          } else if (state.shieldTimer > 0 || state.nitroActive || state.boostPadTimer > 0) {
            // Shield / Nitro / Boost plows straight through monsters & barrels for free!
            damageObstacle(state, obs, 999, Math.max(12, state.vx * 1.4), 9, events);
          } else {
            // Fair knockback & rollbar impact damage
            const heavyHit = obs.kind === 'yeti' || obs.kind === 'golem' || obs.kind === 'bear' || obs.kind === 'dragon';
            const dmg = Math.round((obs.kind === 'barrel' ? 18 : heavyHit ? 22 : 13) / stats.rollbarMult);
            damageObstacle(state, obs, 999, Math.max(6, state.vx * 0.8), 6.5, events);
            state.health = Math.max(0, state.health - dmg);
            state.hurtFlash = 0.85;
            state.vx *= 0.68;
            state.vy = Math.max(state.vy, 3.2);
            state.shakeTrauma = Math.min(0.8, state.shakeTrauma + 0.36);
            state.hitstopTimer = 0.04;
            if (state.health <= 0) {
              state.crashed = true;
              state.failReason = 'crash';
              state.vx *= 0.4;
              state.vy = Math.min(state.vy, 0.6);
              state.angVel *= 0.3;
              events.push({ type: 'crash', x: state.x, y: state.y, intensity: 1 });
            } else {
              events.push({ type: 'hurt', x: obs.x, y: obs.y, value: dmg });
            }
          }
        }
      }
    }
  }

  // Landing impact
  const maxHit = Math.max(rearRes.hitImpact, frontRes.hitImpact);
  if (maxHit > 2.4) {
    state.shakeTrauma = Math.min(0.75, state.shakeTrauma + maxHit * 0.032);
    events.push({
      type: 'land',
      x: (state.rear.contactX + state.front.contactX) * 0.5,
      y: Math.min(state.rear.contactY, state.front.contactY),
      intensity: Math.min(1, maxHit / 12),
    });
  }

  // Airtime & flips
  if (!anyGrounded) {
    state.wasAirborne = true;
    state.airTime += dt;
    state.airAngleAccum += state.angVel * dt;

    const fullRotations = Math.floor(Math.abs(state.airAngleAccum) / (Math.PI * 1.78));
    if (fullRotations > state.airSpinCount) {
      state.airSpinCount = fullRotations;
      state.flipsRun++;
      const isBackflip = state.airAngleAccum > 0;
      state.comboMultiplier = Math.min(2.5, state.comboMultiplier + 0.25);
      state.comboTimer = 4.5;
      const dampenedMult = Math.min(2.2, 1 + (map.coinValueMult - 1) * 0.35);
      const bonus = Math.round(120 * dampenedMult * state.comboMultiplier);
      state.bonusCoinsRun += bonus;
      state.nitro = Math.min(state.maxNitro, state.nitro + 28);
      state.energy = Math.min(state.maxEnergy, state.energy + 30);
      events.push({
        type: 'flip',
        label: isBackflip ? 'BACKFLIP!' : 'FRONTFLIP!',
        value: bonus,
        x: state.x,
        y: state.y + 1.5,
      });
    }
  } else {
    if (state.wasAirborne) {
      if (state.airTime > state.airMaxThisJump) state.airMaxThisJump = state.airTime;
      if (state.airTime >= 0.95 && !state.crashed) {
        const dampenedMult = Math.min(2.2, 1 + (map.coinValueMult - 1) * 0.35);
        const bonus = Math.round(state.airTime * 32 * dampenedMult);
        state.bonusCoinsRun += bonus;
        state.nitro = Math.min(state.maxNitro, state.nitro + 12);
        state.energy = Math.min(state.maxEnergy, state.energy + 15);
        events.push({ type: 'airtime', label: `AIRTIME ${state.airTime.toFixed(1)}s`, value: bonus, x: state.x, y: state.y + 1.2 });
      }
      state.wasAirborne = false;
      state.airTime = 0;
      state.airAngleAccum = 0;
      state.airSpinCount = 0;
    }

    if (state.rear.grounded && !state.front.grounded && state.vx > 3.5 && !state.crashed) {
      state.wheelieTime += dt;
      if (state.wheelieTime >= 2.1) {
        state.wheelieTime = 0;
        const dampenedMult = Math.min(2.2, 1 + (map.coinValueMult - 1) * 0.35);
        const bonus = Math.round(55 * dampenedMult);
        state.bonusCoinsRun += bonus;
        events.push({ type: 'wheelie', label: 'WHEELIE!', value: bonus, x: state.x, y: state.y + 1.2 });
      }
    } else {
      state.wheelieTime = Math.max(0, state.wheelieTime - dt * 2);
    }
  }

  // Fuel
  if (!state.crashed) {
    const loadMult = activeGas || activeBrake ? 1.45 : 0.42;
    state.fuel = Math.max(0, state.fuel - stats.fuelBurnRate * loadMult * dt);
    if (state.fuel <= 0) {
      state.outOfFuelTimer += dt;
      if (state.outOfFuelTimer > 2.6 || (Math.abs(state.vx) < 0.85 && state.outOfFuelTimer > 0.9)) {
        state.crashed = true;
        state.failReason = 'fuel';
        events.push({ type: 'out_of_fuel', x: state.x, y: state.y });
      }
    } else {
      state.outOfFuelTimer = 0;
    }
  }

  const targetRpm = state.fuel <= 0
    ? 0
    : state.nitroActive || state.boostPadTimer > 0
    ? 1.0
    : activeGas
    ? Math.min(1, 0.35 + (Math.abs(speedAlongSlope) / (stats.maxWheelSpeed * 0.95)) * 0.65)
    : activeBrake
    ? 0.42
    : 0.14;
  state.rpm += (targetRpm - state.rpm) * Math.min(1, dt * 10);
  state.speedKmh = Math.round(Math.abs(state.vx) * 3.6);
  if (state.speedKmh > state.maxSpeedKmh) state.maxSpeedKmh = state.speedKmh;

  state.distance = Math.max(0, Math.round(state.x));
  if (state.distance > state.maxDistance) state.maxDistance = state.distance;

  if (state.maxDistance >= state.nextMilestoneDist) {
    const m = state.nextMilestoneDist;
    const dampenedMult = Math.min(2.2, 1 + (map.coinValueMult - 1) * 0.35);
    const bonus = Math.round(45 * dampenedMult);
    state.bonusCoinsRun += bonus;
    events.push({ type: 'milestone', label: `${m}m REACHED!`, value: bonus, x: state.x, y: state.y + 1.8 });
    state.nextMilestoneDist += 250;
  }

  // Pickups (coins, gems, fuel, energy, magnet, shield!)
  const magR = state.magnetTimer > 0 ? Math.max(stats.coinMagnetRadius, 12.5) : stats.coinMagnetRadius;
  const pickR = 1.65;
  for (let i = 0; i < pickups.length; i++) {
    const p = pickups[i];
    if (p.collected) continue;
    const dx = state.x - p.x;
    const dy = state.y - p.y;
    const distSq = dx * dx + dy * dy;

    if ((p.kind === 'coin' || p.kind === 'gem' || p.kind === 'energy') && distSq < magR * magR * 1.45 && distSq > 0.01) {
      const dist = Math.sqrt(distSq);
      const pull = (1 - dist / (magR * 1.25)) * (state.magnetTimer > 0 ? 32 : 18) * dt;
      p.x += (dx / dist) * pull;
      p.y += (dy / dist) * pull;
    }

    if (distSq < (p.kind === 'fuel' || p.kind === 'magnet' || p.kind === 'shield' ? 2.2 : pickR) ** 2) {
      p.collected = true;
      if (p.kind === 'fuel') {
        state.fuel = state.maxFuel;
        state.outOfFuelTimer = 0;
        events.push({ type: 'fuel', x: p.x, y: p.y, label: 'FUEL FULL' });
      } else if (p.kind === 'energy') {
        state.energy = Math.min(state.maxEnergy, state.energy + p.value);
        events.push({ type: 'energy', x: p.x, y: p.y, value: p.value });
      } else if (p.kind === 'magnet') {
        state.magnetTimer = 8.0;
        events.push({ type: 'magnet', x: p.x, y: p.y, label: 'MAGNET 8s!' });
      } else if (p.kind === 'shield') {
        state.shieldTimer = 10.0;
        events.push({ type: 'shield', x: p.x, y: p.y, label: 'SHIELD 10s!' });
      } else {
        const gain = Math.round(p.value * (state.comboMultiplier >= 2 ? 1.25 : 1));
        state.coinsRun += gain;
        state.coinCombo++;
        state.coinComboTimer = 1.5;
        state.nitro = Math.min(state.maxNitro, state.nitro + (p.kind === 'gem' ? 14 : 2.2));
        state.energy = Math.min(state.maxEnergy, state.energy + (p.kind === 'gem' ? 16 : 2.5));
        events.push({ type: 'coin', x: p.x, y: p.y, value: gain });
      }
    }
  }
}
