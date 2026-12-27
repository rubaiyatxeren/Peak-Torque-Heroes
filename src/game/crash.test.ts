import assert from 'node:assert/strict';
import { test } from 'node:test';
import { VEHICLES } from './data';
import { createInitialPhysicsState, stepVehiclePhysics } from './physics';
import { computeEffectiveStats, createDefaultSave, normalizeSave } from './progression';
import { sampleTerrain } from './terrain';
import type { GameEvent, InputState } from './types';

const NO_INPUT: InputState = { gas: false, brake: false, nitro: false, fire: false };

function makeState(mapId = 'countryside' as const) {
  const save = createDefaultSave();
  const vehicleId = save.selectedVehicle;
  const upgrades = save.vehicles[vehicleId].upgrades;
  const stats = computeEffectiveStats(VEHICLES[vehicleId], upgrades, 0);
  const state = createInitialPhysicsState(vehicleId, mapId, upgrades, 0);
  return { state, stats, vehicleId, vehicle: VEHICLES[vehicleId] };
}

test('upside-down roof slam crashes fatally in a single hit without upward launch', () => {
  const { state, stats, vehicleId } = makeState('countryside');
  const g = sampleTerrain('countryside', state.x);
  state.angle = Math.PI; // completely inverted
  state.y = g.height + 0.9; // helmet intersects terrain on first step
  state.vy = -6.0;
  state.vx = 5.0;

  const events: GameEvent[] = [];
  stepVehiclePhysics(state, NO_INPUT, vehicleId, 'countryside', stats, [], 1 / 60, events);

  assert.equal(state.crashed, true, 'inverted slam should crash immediately on first impact');
  assert.equal(state.failReason, 'crash');
  assert.equal(state.health, 0);
  assert.ok(state.vy <= 0.55, `expected damped vy after fatal crash, got ${state.vy}`);
  assert.ok(events.some((e) => e.type === 'crash'), 'expected crash event to be emitted');
});

test('active shield absorbs inverted roof slam with zero damage', () => {
  const { state, stats, vehicleId } = makeState('countryside');
  const g = sampleTerrain('countryside', state.x);
  state.angle = Math.PI;
  state.y = g.height + 0.9;
  state.vy = -6.0;
  state.shieldTimer = 2.0;

  const events: GameEvent[] = [];
  stepVehiclePhysics(state, NO_INPUT, vehicleId, 'countryside', stats, [], 1 / 60, events);

  assert.equal(state.crashed, false);
  assert.equal(state.health, 100);
  assert.ok(!events.some((e) => e.type === 'crash' || e.type === 'hurt'));
});

test('upright vehicle resting on ground does not take false driver damage', () => {
  const { state, stats, vehicleId } = makeState('countryside');
  const events: GameEvent[] = [];
  for (let i = 0; i < 12; i++) {
    stepVehiclePhysics(state, NO_INPUT, vehicleId, 'countryside', stats, [], 1 / 60, events);
  }
  assert.equal(state.crashed, false);
  assert.equal(state.health, 100);
});

test('crashed vehicle does not fire weapons when fire input is held', () => {
  const { state, stats, vehicleId } = makeState('countryside');
  state.crashed = true;
  state.failReason = 'crash';
  const beforeEnergy = state.energy;
  const combat = {
    obstacles: [],
    projectiles: [],
    boostPads: [],
    springPads: [],
    laserVfx: { active: false, x1: 0, y1: 0, x2: 0, y2: 0, timer: 0, maxTimer: 0.2, color: '#fff' },
    shockwaveVfx: { active: false, x: 0, y: 0, radius: 0, maxRadius: 8, timer: 0, maxTimer: 0.3, color: '#fff' },
    lightningBolts: [],
    selectedPower: 'laser' as const,
  };
  const events: GameEvent[] = [];
  stepVehiclePhysics(
    state,
    { gas: true, brake: false, nitro: true, fire: true },
    vehicleId,
    'countryside',
    stats,
    [],
    1 / 60,
    events,
    combat
  );
  assert.equal(combat.projectiles.length, 0);
  assert.equal(state.energy, beforeEnergy);
  assert.equal(state.nitroActive, false);
});

test('rendererMode defaults to Classic 2D and preserves 3D modes', () => {
  const dflt = createDefaultSave();
  assert.equal(dflt.settings?.rendererMode, '2d');

  const toon = normalizeSave({ settings: { ...dflt.settings!, rendererMode: '3d_cartoon' } });
  assert.equal(toon.settings?.rendererMode, '3d_cartoon');

  const pbr = normalizeSave({ settings: { ...dflt.settings!, rendererMode: '3d' } });
  assert.equal(pbr.settings?.rendererMode, '3d');
});
