import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_ORDER, VEHICLES } from './data';
import { CombatContext, createInitialPhysicsState, fireWeaponPower, FIXED_DT, stepVehiclePhysics } from './physics';
import { computeEffectiveStats, createDefaultUpgrades } from './progression';
import {
  generateObstaclesForChunk,
  generatePickupsForChunk,
  getTerrainHeight,
  sampleTerrain,
} from './terrain';
import { GameEvent, Obstacle } from './types';

function makeCombat(obstacles: Obstacle[] = [], selectedPower: CombatContext['selectedPower'] = 'laser'): CombatContext {
  return {
    obstacles,
    projectiles: [],
    boostPads: [],
    springPads: [],
    laserVfx: { active: false, x1: 0, y1: 0, x2: 0, y2: 0, timer: 0, maxTimer: 0.24, color: '#fb7185' },
    shockwaveVfx: { active: false, x: 0, y: 0, radius: 0, maxRadius: 13.5, timer: 0, maxTimer: 0.42 },
    selectedPower,
  };
}

function makeTestObstacle(id: number, x: number, y: number, hp = 40): Obstacle {
  return {
    id,
    kind: 'slime',
    x,
    y,
    baseX: x,
    patrolRange: 0,
    speed: 0,
    dir: 1,
    radius: 0.85,
    hp,
    maxHp: hp,
    alive: true,
    hitFlash: 0,
    animPhase: 0,
    coinReward: 25,
    xpReward: 10,
    isFlying: false,
    isDestructibleProp: false,
    koTimer: 0,
    koVx: 0,
    koVy: 0,
    koRot: 0,
  };
}

test('terrain is continuous and starts flat at launch pad across all 85 maps', () => {
  assert.equal(MAP_ORDER.length, 85);
  for (const mapId of MAP_ORDER) {
    assert.ok(Math.abs(getTerrainHeight(mapId, 0)) < 0.001, `${mapId} start should be flat`);
    assert.ok(Math.abs(getTerrainHeight(mapId, 4)) < 0.001, `${mapId} launch pad should be flat`);
    const s = sampleTerrain(mapId, 120);
    assert.ok(Number.isFinite(s.height) && Number.isFinite(s.nx) && Number.isFinite(s.ny));
    assert.ok(Math.abs(Math.hypot(s.nx, s.ny) - 1) < 0.001, 'Normal must be unit length');
    assert.ok(s.ny > 0, 'Normal must point upward');
  }
});

test('pickup generator places guaranteed fuel can near x=88m and coins along hills', () => {
  const chunk0 = generatePickupsForChunk('countryside', 0);
  const chunk1 = generatePickupsForChunk('countryside', 1);
  const all = [...chunk0, ...chunk1];
  assert.ok(all.some((p) => p.kind === 'fuel' && p.x > 80 && p.x < 96), 'Early fuel can expected');
  const valuables = all.filter((p) => p.kind === 'coin' || p.kind === 'gem');
  assert.ok(valuables.length >= 10, 'Coins expected');
  assert.ok(valuables.every((p) => p.value <= 80), 'Individual coin/gem values should stay moderate');
});

test('obstacles spawn safely past launch pad (x >= 28m) for every map', () => {
  for (const mapId of MAP_ORDER) {
    const obs0 = generateObstaclesForChunk(mapId, 0);
    const obs1 = generateObstaclesForChunk(mapId, 1);
    const all = [...obs0, ...obs1];
    assert.ok(all.length > 0, `${mapId} should spawn monsters/obstacles`);
    for (const o of all) {
      assert.ok(o.x >= 28, `${mapId} obstacle spawned too close to launch: x=${o.x}`);
    }
  }
});

test('vehicle survives first 5 seconds on launch pad with zero input', () => {
  const upgrades = createDefaultUpgrades();
  const stats = computeEffectiveStats(VEHICLES.trail_buggy, upgrades, 0);
  const state = createInitialPhysicsState('trail_buggy', 'countryside', upgrades, 0);
  const events: GameEvent[] = [];

  for (let i = 0; i < 5 * 120; i++) {
    stepVehiclePhysics(
      state,
      { gas: false, brake: false, nitro: false, fire: false },
      'trail_buggy',
      'countryside',
      stats,
      [],
      FIXED_DT,
      events
    );
  }

  assert.equal(state.crashed, false, 'Vehicle should not crash at idle');
  assert.equal(state.health, 100, 'Vehicle should take zero damage at idle');
  assert.ok(Number.isFinite(state.x) && Number.isFinite(state.y), 'Positions stay finite');
});

test('holding gas accelerates vehicle forward and consumes fuel', () => {
  const upgrades = createDefaultUpgrades();
  const stats = computeEffectiveStats(VEHICLES.trail_buggy, upgrades, 0);
  const state = createInitialPhysicsState('trail_buggy', 'countryside', upgrades, 0);
  const initialFuel = state.fuel;
  const pickups = [...generatePickupsForChunk('countryside', 0), ...generatePickupsForChunk('countryside', 1)];
  const events: GameEvent[] = [];

  for (let i = 0; i < 4 * 120; i++) {
    stepVehiclePhysics(
      state,
      { gas: true, brake: false, nitro: false, fire: false },
      'trail_buggy',
      'countryside',
      stats,
      pickups,
      FIXED_DT,
      events
    );
  }

  assert.ok(state.x > 25, `Expected vehicle to move far forward, got x=${state.x.toFixed(2)}`);
  assert.ok(state.fuel < initialFuel, 'Fuel should decrease when throttling');
  assert.ok(state.coinsRun > 0, 'Vehicle should collect coins along the first hills');
});

test('out of fuel eventually ends the run cleanly', () => {
  const upgrades = createDefaultUpgrades();
  const stats = computeEffectiveStats(VEHICLES.trail_buggy, upgrades, 0);
  const state = createInitialPhysicsState('trail_buggy', 'countryside', upgrades, 0);
  state.fuel = 0.2;
  const events: GameEvent[] = [];

  for (let i = 0; i < 6 * 120; i++) {
    stepVehiclePhysics(
      state,
      { gas: true, brake: false, nitro: false, fire: false },
      'trail_buggy',
      'countryside',
      stats,
      [],
      FIXED_DT,
      events
    );
  }

  assert.equal(state.crashed, true);
  assert.equal(state.failReason, 'fuel');
});

test('nitro boost delivers stronger forward surge than normal throttle', () => {
  const upgrades = createDefaultUpgrades();
  const stats = computeEffectiveStats(VEHICLES.baja_truck, upgrades, 0);
  const normal = createInitialPhysicsState('baja_truck', 'countryside', upgrades, 0);
  const boosted = createInitialPhysicsState('baja_truck', 'countryside', upgrades, 0);

  for (let i = 0; i < 2 * 120; i++) {
    stepVehiclePhysics(normal, { gas: true, brake: false, nitro: false, fire: false }, 'baja_truck', 'countryside', stats, [], FIXED_DT, []);
    stepVehiclePhysics(boosted, { gas: true, brake: false, nitro: true, fire: false }, 'baja_truck', 'countryside', stats, [], FIXED_DT, []);
  }

  assert.ok(boosted.x > normal.x + 8, `Boosted (${boosted.x.toFixed(1)}) should outrun normal (${normal.x.toFixed(1)})`);
  assert.ok(boosted.nitro < normal.nitro, 'Nitro gauge should drain when active');
});

test('laser beam penetrates and defeats multiple aligned obstacles in one shot', () => {
  const upgrades = createDefaultUpgrades();
  const stats = computeEffectiveStats(VEHICLES.cyber_gt, upgrades, 0);
  const state = createInitialPhysicsState('cyber_gt', 'countryside', upgrades, 0);
  state.angle = 0;
  const o1 = makeTestObstacle(1, state.x + 6, state.y + 0.55, 35);
  const o2 = makeTestObstacle(2, state.x + 14, state.y + 0.55, 35);
  const o3 = makeTestObstacle(3, state.x + 22, state.y + 0.55, 35);
  const combat = makeCombat([o1, o2, o3], 'laser');
  const events: GameEvent[] = [];

  const fired = fireWeaponPower(state, 'cyber_gt', stats, combat, events);
  assert.equal(fired, true);
  assert.equal(combat.laserVfx.active, true);
  assert.equal(o1.alive, false);
  assert.equal(o2.alive, false);
  assert.equal(o3.alive, false);
  assert.equal(state.killsRun, 3);
  assert.ok(state.bonusCoinsRun >= 75);
});

test('shockwave nova clears nearby enemies and activates speed boost', () => {
  const upgrades = createDefaultUpgrades();
  const stats = computeEffectiveStats(VEHICLES.mecha_rig, upgrades, 0);
  const state = createInitialPhysicsState('mecha_rig', 'countryside', upgrades, 0);
  const near = makeTestObstacle(1, state.x + 5, state.y, 45);
  const behind = makeTestObstacle(2, state.x - 6, state.y, 45);
  const far = makeTestObstacle(3, state.x + 25, state.y, 45);
  const combat = makeCombat([near, behind, far], 'nova');
  const events: GameEvent[] = [];

  const fired = fireWeaponPower(state, 'mecha_rig', stats, combat, events);
  assert.equal(fired, true);
  assert.equal(combat.shockwaveVfx.active, true);
  assert.equal(near.alive, false);
  assert.equal(behind.alive, false);
  assert.equal(far.alive, true, 'Far enemy beyond nova radius should survive');
  assert.ok(state.boostPadTimer > 0, 'Nova should grant brief forward surge');
});

test('fireball projectile moves forward and eliminates obstacle in its path', () => {
  const upgrades = createDefaultUpgrades();
  const stats = computeEffectiveStats(VEHICLES.drift_ev, upgrades, 0);
  const state = createInitialPhysicsState('drift_ev', 'countryside', upgrades, 0);
  state.angle = 0;
  const target = makeTestObstacle(10, state.x + 8, state.y + 0.65, 30);
  const combat = makeCombat([target], 'fire');
  const events: GameEvent[] = [];

  const fired = fireWeaponPower(state, 'drift_ev', stats, combat, events);
  assert.equal(fired, true);
  assert.equal(combat.projectiles.length, 1);

  for (let i = 0; i < 60; i++) {
    stepVehiclePhysics(
      state,
      { gas: false, brake: false, nitro: false, fire: false },
      'drift_ev',
      'countryside',
      stats,
      [],
      FIXED_DT,
      events,
      combat
    );
  }

  assert.equal(target.alive, false, 'Fireball should hit and destroy obstacle');
  assert.ok(state.killsRun >= 1);
});

test('boost pad grants forward surge timer when driven over', () => {
  const upgrades = createDefaultUpgrades();
  const stats = computeEffectiveStats(VEHICLES.drift_ev, upgrades, 0);
  const state = createInitialPhysicsState('drift_ev', 'countryside', upgrades, 0);
  const combat = makeCombat([], 'laser');
  combat.boostPads.push({ x: 3, y: getTerrainHeight('countryside', 3), width: 4.5, cooldown: 0 });
  const events: GameEvent[] = [];

  for (let i = 0; i < 120; i++) {
    stepVehiclePhysics(
      state,
      { gas: true, brake: false, nitro: false, fire: false },
      'drift_ev',
      'countryside',
      stats,
      [],
      FIXED_DT,
      events,
      combat
    );
  }

  assert.ok(events.some((e) => e.type === 'boost_pad'), 'Boost pad event should fire');
});

test('spring pad launches vehicle upward and emits spring_pad event', () => {
  const upgrades = createDefaultUpgrades();
  const stats = computeEffectiveStats(VEHICLES.trail_buggy, upgrades, 0);
  const state = createInitialPhysicsState('trail_buggy', 'countryside', upgrades, 0);
  const combat = makeCombat([], 'laser');
  combat.springPads!.push({ x: state.x, y: state.y, width: 3.4, power: 16, cooldown: 0, compress: 0 });
  const events: GameEvent[] = [];

  stepVehiclePhysics(
    state,
    { gas: false, brake: false, nitro: false, fire: false },
    'trail_buggy',
    'countryside',
    stats,
    [],
    FIXED_DT,
    events,
    combat
  );

  assert.ok(state.vy >= 15, `Expected spring launch vy >= 15, got ${state.vy}`);
  assert.ok(events.some((e) => e.type === 'spring_pad'), 'spring_pad event should fire');
});

test('magnet pickup activates magnetTimer and pulls distant coins', () => {
  const upgrades = createDefaultUpgrades();
  const stats = computeEffectiveStats(VEHICLES.trail_buggy, upgrades, 0);
  const state = createInitialPhysicsState('trail_buggy', 'countryside', upgrades, 0);
  const events: GameEvent[] = [];
  const pickups = [
    { id: 1, kind: 'magnet' as const, x: state.x, y: state.y, value: 0, collected: false, bobOffset: 0 },
    { id: 2, kind: 'coin' as const, x: state.x + 8, y: state.y, value: 10, collected: false, bobOffset: 0 },
  ];

  const initialCoinX = pickups[1].x;
  stepVehiclePhysics(state, { gas: false, brake: false, nitro: false, fire: false }, 'trail_buggy', 'countryside', stats, pickups, FIXED_DT, events);
  assert.ok(state.magnetTimer >= 7.9, 'Magnet pickup should grant 8s magnet timer');
  assert.ok(events.some((e) => e.type === 'magnet'));

  for (let i = 0; i < 20; i++) {
    stepVehiclePhysics(state, { gas: false, brake: false, nitro: false, fire: false }, 'trail_buggy', 'countryside', stats, pickups, FIXED_DT, events);
  }
  assert.ok(pickups[1].x < initialCoinX - 0.5, 'Active magnet should pull distant coin closer');
});

test('energy shield lets vehicle smash monsters with zero hull damage and increments combo', () => {
  const upgrades = createDefaultUpgrades();
  const stats = computeEffectiveStats(VEHICLES.trail_buggy, upgrades, 0);
  const state = createInitialPhysicsState('trail_buggy', 'countryside', upgrades, 0);
  state.shieldTimer = 10;
  const monster = makeTestObstacle(77, state.x + 0.5, state.y, 100);
  const combat = makeCombat([monster], 'laser');
  const events: GameEvent[] = [];

  stepVehiclePhysics(state, { gas: false, brake: false, nitro: false, fire: false }, 'trail_buggy', 'countryside', stats, [], FIXED_DT, events, combat);
  assert.equal(monster.alive, false, 'Shielded vehicle should KO monster on contact');
  assert.equal(state.health, 100, 'Shield should prevent all collision damage');
  assert.ok(state.comboMultiplier > 1, 'KO should increase combo multiplier');
});
