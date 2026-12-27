export type ZombieArchetype = 'walker' | 'runner' | 'brute';

export interface ZombieEntity {
  id: number;
  archetype: ZombieArchetype;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  damage: number;
  baseSpeed: number;
  facing: 1 | -1;
  alive: boolean;
  hitFlash: number;
  animTime: number;
  /** 0 = chasing, >0 = telegraph windup before bite/slam strike */
  attackWindup: number;
  attackCooldown: number;
  attackRange: number;
  fromBehind: boolean;
  coinReward: number;
  xpReward: number;
  koTimer: number;
  koVx: number;
  koVy: number;
  koRot: number;
}

export interface ZombieModeState {
  active: boolean;
  zombies: ZombieEntity[];
  nextId: number;
  spawnTimer: number;
  wave: number;
  kills: number;
  maxActive: number;
  rearShotCooldown: number;
  groanTimer: number;
  threatRatio: number;
  closestChaserDist: number | null;
  characterHitFlash: number;
}

export interface ZombieStepResult {
  carDamage: number;
  characterDamage: number;
  biteX: number;
  biteY: number;
  killsThisStep: number;
  coinBonus: number;
  xpBonus: number;
  nitroScortchKills: number;
  playGroan: boolean;
  waveUp: boolean;
  killedPositions: Array<{ x: number; y: number; archetype: ZombieArchetype; coinReward: number }>;
}

export const ZOMBIE_KO_DURATION = 0.48;
export const ZOMBIE_KILL_WAVE_STEP = 8;
export const ZOMBIE_TELEGRAPH_DUR: Record<ZombieArchetype, number> = {
  walker: 0.36,
  runner: 0.26,
  brute: 0.52,
};

export function createInitialZombieState(active: boolean): ZombieModeState {
  return {
    active,
    zombies: [],
    nextId: 1,
    spawnTimer: 1.2,
    wave: 1,
    kills: 0,
    maxActive: active ? 6 : 0,
    rearShotCooldown: 0,
    groanTimer: 2.2,
    threatRatio: 0,
    closestChaserDist: null,
    characterHitFlash: 0,
  };
}

export function getZombieSpec(archetype: ZombieArchetype, wave: number): {
  radius: number;
  hp: number;
  damage: number;
  speed: number;
  range: number;
  coinReward: number;
  xpReward: number;
} {
  const waveHpMult = 1 + Math.min(2.2, (wave - 1) * 0.16);
  const waveDmgMult = 1 + Math.min(1.0, (wave - 1) * 0.08);
  const waveSpdMult = 1 + Math.min(0.45, (wave - 1) * 0.055);
  switch (archetype) {
    case 'runner':
      return {
        radius: 0.78,
        hp: Math.round(42 * waveHpMult),
        damage: Math.round(10 * waveDmgMult),
        speed: 14.2 * waveSpdMult,
        range: 2.15,
        coinReward: 22 + wave * 4,
        xpReward: 28,
      };
    case 'brute':
      return {
        radius: 1.18,
        hp: Math.round(150 * waveHpMult),
        damage: Math.round(20 * waveDmgMult),
        speed: 10.6 * waveSpdMult,
        range: 2.55,
        coinReward: 55 + wave * 8,
        xpReward: 60,
      };
    case 'walker':
    default:
      return {
        radius: 0.88,
        hp: Math.round(68 * waveHpMult),
        damage: Math.round(12 * waveDmgMult),
        speed: 11.9 * waveSpdMult,
        range: 2.25,
        coinReward: 18 + wave * 3,
        xpReward: 24,
      };
  }
}

export function pickZombieArchetype(wave: number, roll: number): ZombieArchetype {
  const r = Math.max(0, Math.min(0.999, roll));
  if (wave <= 1) {
    return r > 0.74 ? 'runner' : 'walker';
  }
  if (wave === 2) {
    if (r > 0.84) return 'brute';
    if (r > 0.52) return 'runner';
    return 'walker';
  }
  if (r > 0.76) return 'brute';
  if (r > 0.42) return 'runner';
  return 'walker';
}

export function spawnZombie(
  state: ZombieModeState,
  archetype: ZombieArchetype,
  spawnX: number,
  terrainHeight: number,
  fromBehind: boolean
): ZombieEntity {
  const spec = getZombieSpec(archetype, state.wave);
  const z: ZombieEntity = {
    id: state.nextId++,
    archetype,
    x: spawnX,
    y: terrainHeight + spec.radius * 0.92,
    vx: fromBehind ? spec.speed * 0.8 : -2,
    vy: 0,
    radius: spec.radius,
    hp: spec.hp,
    maxHp: spec.hp,
    damage: spec.damage,
    baseSpeed: spec.speed,
    facing: fromBehind ? 1 : -1,
    alive: true,
    hitFlash: 0,
    animTime: (state.nextId * 1.13) % (Math.PI * 2),
    attackWindup: 0,
    attackCooldown: 0.35,
    attackRange: spec.range,
    fromBehind,
    coinReward: spec.coinReward,
    xpReward: spec.xpReward,
    koTimer: 0,
    koVx: 0,
    koVy: 0,
    koRot: 0,
  };
  state.zombies.push(z);
  return z;
}

export function damageZombie(
  state: ZombieModeState,
  z: ZombieEntity,
  amount: number,
  knockVx: number,
  knockVy: number
): boolean {
  if (!z.alive) return false;
  z.hp -= amount;
  z.hitFlash = 1.0;
  z.x += knockVx * 0.04;
  if (z.hp <= 0) {
    z.alive = false;
    z.hp = 0;
    z.koTimer = ZOMBIE_KO_DURATION;
    z.koVx = knockVx;
    z.koVy = knockVy;
    z.koRot = knockVx >= 0 ? 1 : -1;
    state.kills += 1;
    return true;
  }
  return false;
}

export function getChasingZombieBehind(state: ZombieModeState, targetX: number): ZombieEntity | null {
  let closest: ZombieEntity | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < state.zombies.length; i++) {
    const z = state.zombies[i];
    if (!z.alive) continue;
    const dx = targetX - z.x;
    if (dx >= -1.2 && dx <= 24 && Math.abs(dx) < bestDist) {
      bestDist = Math.abs(dx);
      closest = z;
    }
  }
  return closest;
}

export function stepZombieHorde(
  state: ZombieModeState,
  targetX: number,
  targetY: number,
  targetSpeedVx: number,
  targetShieldActive: boolean,
  targetNitroActive: boolean,
  getGroundY: (x: number) => number,
  dt: number,
  rng: () => number = Math.random
): ZombieStepResult {
  const result: ZombieStepResult = {
    carDamage: 0,
    characterDamage: 0,
    biteX: targetX,
    biteY: targetY,
    killsThisStep: 0,
    coinBonus: 0,
    xpBonus: 0,
    nitroScortchKills: 0,
    playGroan: false,
    waveUp: false,
    killedPositions: [],
  };

  if (!state.active) return result;

  state.characterHitFlash = Math.max(0, state.characterHitFlash - dt * 3.4);
  state.rearShotCooldown = Math.max(0, state.rearShotCooldown - dt);

  // Wave scaling across zombie kills
  const expectedWave = 1 + Math.floor(state.kills / ZOMBIE_KILL_WAVE_STEP);
  if (expectedWave > state.wave) {
    state.wave = expectedWave;
    result.waveUp = true;
  }
  state.maxActive = Math.min(12, 5 + state.wave);

  // Count active alive zombies
  let aliveCount = 0;
  for (let i = 0; i < state.zombies.length; i++) {
    if (state.zombies[i].alive) aliveCount++;
  }

  // Spawn chasing zombies from behind (70%) and ahead (30%) so horde constantly threatens from rear
  state.spawnTimer -= dt;
  const spawnInterval = Math.max(0.72, 2.05 - state.wave * 0.14);
  if (state.spawnTimer <= 0 && aliveCount < state.maxActive) {
    state.spawnTimer = spawnInterval * (0.75 + rng() * 0.5);
    const behind = rng() < 0.72;
    const offset = behind ? -(11.5 + rng() * 9.5) : 16.5 + rng() * 11.5;
    const spawnX = Math.max(-10, targetX + offset);
    const arch = pickZombieArchetype(state.wave, rng());
    spawnZombie(state, arch, spawnX, getGroundY(spawnX), behind);
    if (aliveCount === 0 || state.groanTimer <= 0) {
      result.playGroan = true;
      state.groanTimer = 4.5 + rng() * 3.2;
    }
  }
  state.groanTimer -= dt;

  // Token limit so at most 2 zombies wind up a lunge strike simultaneously
  let activeAttackers = 0;
  for (let i = 0; i < state.zombies.length; i++) {
    if (state.zombies[i].alive && state.zombies[i].attackWindup > 0) activeAttackers++;
  }

  let closestBehindDist = Infinity;
  let closestBehindThreat = 0;

  for (let i = state.zombies.length - 1; i >= 0; i--) {
    const z = state.zombies[i];
    z.animTime += dt * (z.archetype === 'runner' ? 11.5 : z.archetype === 'brute' ? 6.2 : 8.5);
    z.hitFlash = Math.max(0, z.hitFlash - dt * 5.0);

    if (!z.alive) {
      z.koTimer -= dt;
      z.koVy -= 21 * dt;
      z.x += z.koVx * dt;
      z.y += z.koVy * dt;
      if (z.koTimer <= 0) {
        state.zombies.splice(i, 1);
      }
      continue;
    }

    // Cull zombies way too far behind only by teleporting them closer as relentless pack
    const dx = targetX - z.x;
    const absDx = Math.abs(dx);
    if (dx > 36) {
      z.x = targetX - (18 + rng() * 8);
      z.y = getGroundY(z.x) + z.radius * 0.92;
      z.fromBehind = true;
      z.attackWindup = 0;
    } else if (dx < -44) {
      state.zombies.splice(i, 1);
      continue;
    }

    z.facing = dx >= 0 ? 1 : -1;
    z.attackCooldown = Math.max(0, z.attackCooldown - dt);

    // Exhaust nitro flames scorch zombies hugging right behind the rear bumper!
    if (targetNitroActive && dx >= 0.4 && dx <= 4.4 && Math.abs(targetY - z.y) < 2.2) {
      const killed = damageZombie(state, z, 115 * dt, -9, 6.2);
      if (killed) {
        result.killsThisStep++;
        result.nitroScortchKills++;
        result.coinBonus += z.coinReward;
        result.xpBonus += z.xpReward;
        result.killedPositions.push({ x: z.x, y: z.y, archetype: z.archetype, coinReward: z.coinReward });
        continue;
      }
    }

    // Track closest chaser behind for HUD danger vignette
    if (dx >= -1.8 && dx < closestBehindDist) {
      closestBehindDist = Math.max(0, dx);
    }

    // Chase speed: runners surge rapidly, and zombies catching from far behind get a fair pack surge
    const playerForward = Math.max(0, targetSpeedVx);
    let desiredSpd = z.baseSpeed;
    if (dx > 1.8) {
      const gapBoost = dx > 12 ? Math.min(8.5, (dx - 12) * 0.55) : 0;
      const pacingMatch = Math.min(playerForward * 0.86, z.archetype === 'runner' ? 20 : z.archetype === 'brute' ? 14 : 16.5);
      desiredSpd = Math.max(z.baseSpeed + gapBoost, pacingMatch + (z.archetype === 'runner' ? 2.6 : 0.7));
    }

    // Distinct archetype movement feel
    const wobble =
      z.archetype === 'walker'
        ? Math.sin(z.animTime * 0.8) * 1.15
        : z.archetype === 'runner'
        ? Math.abs(Math.sin(z.animTime * 0.6)) * 2.2
        : 0;
    const stopGap = z.attackRange * 0.68;

    if (z.attackWindup > 0) {
      z.attackWindup -= dt;
      // Lunging forward during final frames of telegraph
      z.vx = z.facing * desiredSpd * 0.52;
      z.x += z.vx * dt;
      if (z.attackWindup <= 0) {
        z.attackCooldown = z.archetype === 'runner' ? 0.95 : z.archetype === 'brute' ? 1.55 : 1.25;
        const strikeDx = Math.abs(targetX - z.x);
        const strikeDy = Math.abs(targetY - z.y);
        if (strikeDx <= z.attackRange + 0.95 && strikeDy <= 2.6) {
          if (targetShieldActive) {
            // Energy shield repels & destroys biting zombies cleanly!
            const killed = damageZombie(state, z, 999, -z.facing * 12, 8);
            if (killed) {
              result.killsThisStep++;
              result.coinBonus += z.coinReward;
              result.xpBonus += z.xpReward;
              result.killedPositions.push({ x: z.x, y: z.y, archetype: z.archetype, coinReward: z.coinReward });
            }
          } else {
            // Deals real damage to BOTH car hull and character!
            result.carDamage += z.damage;
            result.characterDamage += Math.max(4, Math.round(z.damage * 0.72));
            result.biteX = z.x;
            result.biteY = z.y + z.radius * 0.45;
            state.characterHitFlash = 1.0;
          }
        }
      }
    } else if (absDx <= z.attackRange && Math.abs(targetY - z.y) < 2.8) {
      if (z.attackCooldown <= 0 && activeAttackers < 2) {
        z.attackWindup = ZOMBIE_TELEGRAPH_DUR[z.archetype];
        activeAttackers++;
      } else {
        // Keep crowding tight behind/beside player while waiting for attack token
        z.vx = z.facing * Math.max(0, playerForward * 0.92);
        z.x += z.vx * dt;
      }
    } else {
      const targetVx = absDx > stopGap ? z.facing * (desiredSpd + wobble) : 0;
      z.vx += (targetVx - z.vx) * Math.min(1, dt * 8.0);
      z.x += z.vx * dt;
    }

    // Hug terrain smoothly with archetype gait hop
    const groundY = getGroundY(z.x);
    const hop =
      z.archetype === 'runner'
        ? Math.abs(Math.sin(z.animTime * 0.95)) * 0.45
        : z.archetype === 'walker'
        ? Math.abs(Math.sin(z.animTime * 0.55)) * 0.14
        : Math.abs(Math.sin(z.animTime * 0.4)) * 0.1;
    z.y = groundY + z.radius * 0.92 + hop;
  }

  if (closestBehindDist < Infinity) {
    state.closestChaserDist = Math.round(closestBehindDist);
    closestBehindThreat = Math.max(0, Math.min(1, 1 - closestBehindDist / 12));
  } else {
    state.closestChaserDist = null;
  }
  state.threatRatio = closestBehindThreat;

  return result;
}
