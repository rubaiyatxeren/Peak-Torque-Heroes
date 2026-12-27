import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInitialZombieState,
  damageZombie,
  getChasingZombieBehind,
  getZombieSpec,
  pickZombieArchetype,
  spawnZombie,
  stepZombieHorde,
  ZOMBIE_KILL_WAVE_STEP,
  ZOMBIE_KO_DURATION,
} from './zombies';

const flatGround = (x: number) => Math.sin(x * 0.1) * 0.6;

test('zombie specs scale cleanly across walker, runner, brute archetypes and waves', () => {
  const w1 = getZombieSpec('walker', 1);
  const r1 = getZombieSpec('runner', 1);
  const b1 = getZombieSpec('brute', 1);
  assert.ok(r1.speed > w1.speed && w1.speed > b1.speed, 'Runners fastest, brutes slowest');
  assert.ok(b1.hp > w1.hp && w1.hp > r1.hp, 'Brutes tankiest, runners fragile');
  assert.ok(b1.damage > w1.damage && w1.damage > r1.damage, 'Brutes hit hardest');

  const w4 = getZombieSpec('walker', 4);
  assert.ok(w4.hp > w1.hp && w4.damage > w1.damage && w4.speed > w1.speed);

  assert.equal(pickZombieArchetype(1, 0.2), 'walker');
  assert.equal(pickZombieArchetype(1, 0.9), 'runner');
  assert.equal(pickZombieArchetype(2, 0.9), 'brute');
  assert.equal(pickZombieArchetype(4, 0.8), 'brute');
});

test('spawns chasing zombies mostly behind player and hugs terrain smoothly', () => {
  const state = createInitialZombieState(true);
  state.spawnTimer = 0;

  let behindCount = 0;
  let roll = 0;
  const rng = () => {
    roll = (roll + 0.17) % 1;
    return roll < 0.65 ? roll : 0.35;
  };

  for (let i = 0; i < 6; i++) {
    state.spawnTimer = 0;
    stepZombieHorde(state, 50, flatGround(50) + 1.1, 10, false, false, flatGround, 0.05, rng);
  }
  assert.ok(state.zombies.length >= 4, 'Expected horde spawns');
  for (const z of state.zombies) {
    if (z.fromBehind) behindCount++;
    const g = flatGround(z.x);
    assert.ok(z.y >= g + z.radius * 0.85, 'Zombie should stay above ground surface');
  }
  assert.ok(behindCount >= 2, 'Expected majority spawned behind player');
  const closest = getChasingZombieBehind(state, 50);
  assert.ok(closest !== null && closest.x <= 51.2);
});

test('telegraphed bite behind player deals damage to both car and character', () => {
  const state = createInitialZombieState(true);
  state.spawnTimer = 999;
  const targetX = 30;
  const ground = flatGround(targetX);
  const z = spawnZombie(state, 'walker', targetX - 1.6, ground, true);
  z.attackCooldown = 0;

  let totalCarDmg = 0;
  let totalCharDmg = 0;
  for (let i = 0; i < 40; i++) {
    const res = stepZombieHorde(
      state,
      targetX,
      ground + 1.0,
      0,
      false,
      false,
      flatGround,
      0.03,
      () => 0.5
    );
    totalCarDmg += res.carDamage;
    totalCharDmg += res.characterDamage;
  }

  assert.ok(totalCarDmg > 0, 'Expected zombie bite to damage car hull');
  assert.ok(totalCharDmg > 0, 'Expected zombie bite to damage character');
  assert.ok(state.closestChaserDist !== null && state.closestChaserDist <= 4);
  assert.ok(state.threatRatio > 0.5, 'Threat ratio should be high when biting right behind');
});

test('shield repulsion destroys biting zombie without hurting car or character', () => {
  const state = createInitialZombieState(true);
  state.spawnTimer = 999;
  const targetX = 20;
  const ground = flatGround(targetX);
  const z = spawnZombie(state, 'runner', targetX - 1.4, ground, true);
  z.attackCooldown = 0;

  let carDmg = 0;
  let charDmg = 0;
  let kills = 0;
  for (let i = 0; i < 25; i++) {
    const res = stepZombieHorde(
      state,
      targetX,
      ground + 1.0,
      0,
      true,
      false,
      flatGround,
      0.03,
      () => 0.5
    );
    carDmg += res.carDamage;
    charDmg += res.characterDamage;
    kills += res.killsThisStep;
  }

  assert.equal(carDmg, 0, 'Shield should prevent car damage');
  assert.equal(charDmg, 0, 'Shield should prevent character damage');
  assert.equal(kills, 1, 'Shield should KO the lunging zombie');
  assert.equal(z.alive, false);
});

test('nitro exhaust scorches zombies chasing directly behind rear bumper', () => {
  const state = createInitialZombieState(true);
  state.spawnTimer = 999;
  const targetX = 40;
  const ground = flatGround(targetX);
  const z = spawnZombie(state, 'runner', targetX - 2.2, ground, true);
  z.attackCooldown = 9;

  let scorchKills = 0;
  for (let i = 0; i < 25; i++) {
    const res = stepZombieHorde(
      state,
      targetX,
      ground + 1.0,
      8,
      false,
      true,
      flatGround,
      0.04,
      () => 0.5
    );
    scorchKills += res.nitroScortchKills;
    if (!z.alive) break;
  }

  assert.equal(scorchKills, 1, 'Expected nitro flames to kill trailing zombie');
  assert.equal(state.kills, 1);
});

test('wave advances every ZOMBIE_KILL_WAVE_STEP kills and KO bodies clean up after duration', () => {
  const state = createInitialZombieState(true);
  state.spawnTimer = 999;
  const targetX = 10;
  const ground = flatGround(targetX);

  for (let i = 0; i < ZOMBIE_KILL_WAVE_STEP; i++) {
    const z = spawnZombie(state, 'walker', targetX - 10 - i, ground, true);
    const killed = damageZombie(state, z, 999, -5, 6);
    assert.equal(killed, true);
    assert.equal(z.koTimer, ZOMBIE_KO_DURATION);
  }

  const res = stepZombieHorde(state, targetX, ground + 1, 0, false, false, flatGround, 0.05, () => 0.5);
  assert.equal(res.waveUp, true);
  assert.equal(state.wave, 2);

  // Advance past KO duration
  for (let i = 0; i < 15; i++) {
    stepZombieHorde(state, targetX, ground + 1, 0, false, false, flatGround, 0.05, () => 0.5);
  }
  assert.equal(state.zombies.length, 0, 'KO zombie corpses should be cleaned up');
});
