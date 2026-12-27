import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyDamageToBoss,
  BOSS_RESPAWN_GAP,
  CAR_REPAIR_DURATION,
  completeBossDefeat,
  computeFinisherCamera,
  createInitialBossState,
  enterCarRepairPhase,
  enterOnFootPhase,
  FIRST_BOSS_DISTANCE,
  getFinisherBeat,
  pickBossForEncounter,
  shouldSpawnBoss,
  startBossEncounter,
  stepOnFootHero,
  VILLAIN_ORDER,
  VILLAINS,
} from './bosses';

test('roster defines all 10 giant MCU and DCU villains with high HP pools and rewards', () => {
  assert.equal(VILLAIN_ORDER.length, 10);
  const expected = [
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
  for (const id of expected) {
    const v = VILLAINS[id as keyof typeof VILLAINS];
    assert.ok(v, `Missing villain ${id}`);
    assert.ok(v.maxHp >= 950, `Expected high HP pool for ${id}, got ${v.maxHp}`);
    assert.ok(v.scale > 1.1);
    assert.ok(v.coinReward > 0 && v.xpReward > 0);
  }
  assert.equal(VILLAINS.darkseid.universe, 'DCU');
  assert.equal(VILLAINS.doomsday.universe, 'DCU');
  assert.equal(VILLAINS.brainiac.universe, 'DCU');
  assert.equal(VILLAINS.galactus.universe, 'MCU');
});

test('boss spawns every 500m and cycles through all 10 MCU and DCU villains', () => {
  const boss = createInitialBossState();
  assert.equal(FIRST_BOSS_DISTANCE, 500);
  assert.equal(BOSS_RESPAWN_GAP, 500);
  assert.equal(shouldSpawnBoss(499, boss), false);
  assert.equal(shouldSpawnBoss(500, boss), true);

  const first = startBossEncounter(boss, 'midgard_peaks', 500, 2);
  assert.equal(boss.phase, 'approaching');
  assert.equal(first.id, pickBossForEncounter(0, 'midgard_peaks'));

  const seen = new Set<string>();
  for (let i = 0; i < 10; i++) {
    seen.add(pickBossForEncounter(i, 'gotham_rooftops'));
  }
  assert.equal(seen.size, 10, 'Encounter rotation should cover all 10 villains');

  completeBossDefeat(boss, 580);
  assert.equal(boss.phase, 'inactive');
  assert.equal(boss.bossesDefeated, 1);
  assert.ok(boss.nextSpawnDist >= 580 + 500);
});

test('car is destroyed at 50% villain HP, finisher triggers at 0%, then 3s magic repair runs', () => {
  const boss = createInitialBossState();
  startBossEncounter(boss, 'stark_tower', 1000, 0);
  boss.phase = 'phase1_car';

  const partial = applyDamageToBoss(boss, boss.maxHp * 0.25);
  assert.equal(partial, 'hit');
  assert.equal(boss.phase, 'phase1_car');

  const breakCar = applyDamageToBoss(boss, boss.maxHp * 0.8);
  assert.equal(breakCar, 'trigger_car_destroy');
  assert.equal(boss.phase, 'car_destroy_fx');
  assert.ok(boss.hp >= Math.round(boss.maxHp * 0.5));

  enterOnFootPhase(boss, 1005, 1.5, 0.1, () => 0);
  assert.equal(boss.phase, 'phase2_onfoot');
  assert.equal(boss.wreckedCar.active, true);

  const finisher = applyDamageToBoss(boss, boss.hp + 50, '#f97316', '#ef4444');
  assert.equal(finisher, 'trigger_finisher');
  assert.equal(boss.phase, 'finisher_cine');
  assert.equal(boss.hp, 0);
  assert.equal(boss.finisher.beat, 'charge');

  enterCarRepairPhase(boss, '#f97316', '#ef4444');
  assert.equal(boss.phase, 'car_repair_cine');
  assert.equal(boss.repair.duration, CAR_REPAIR_DURATION);
  assert.equal(CAR_REPAIR_DURATION, 3.0);

  completeBossDefeat(boss, 1010);
  assert.equal(boss.phase, 'inactive');
  assert.equal(boss.wreckedCar.active, false);
});

test('on-foot hero physics supports left/right run, double jump, and arena bounds', () => {
  const boss = createInitialBossState();
  enterOnFootPhase(boss, 1000, 0, 0, () => 0);
  const h = boss.onFoot;
  h.y = 0;
  h.grounded = true;
  h.jumpsLeft = 2;

  for (let i = 0; i < 20; i++) {
    stepOnFootHero(h, { left: false, right: true, jump: i === 0 }, 1000, () => 0, 1 / 60);
  }
  assert.ok(h.x > 996.4, 'Hero should run rightward');
  assert.ok(h.y > 0.5, 'Hero should jump off ground');
  assert.equal(h.facing, 1);

  h.vy = 2;
  stepOnFootHero(h, { left: true, right: false, jump: true }, 1000, () => 0, 1 / 60);
  assert.equal(h.jumpsLeft, 0);
  assert.equal(h.facing, -1);

  for (let i = 0; i < 180; i++) {
    stepOnFootHero(h, { left: true, right: false, jump: false }, 1000, () => 0, 1 / 60);
  }
  assert.ok(h.x >= 1000 - 12.6, 'Hero stays clamped inside boss arena');
});

test('finisher camera produces smooth subtle cinematic angle, zoom, and letterbox ratios', () => {
  const dur = 2.65;
  assert.equal(getFinisherBeat(0.2, dur), 'charge');
  assert.equal(getFinisherBeat(1.2, dur), 'strike');
  assert.equal(getFinisherBeat(2.3, dur), 'shatter');

  const camCharge = computeFinisherCamera(
    { elapsed: 0.6, duration: dur, beat: 'charge', heroPowerColor: '#facc15', heroSecondary: '#fff', rewardClaimed: false },
    1000,
    2,
    1014,
    5,
    24
  );
  assert.ok(camCharge.zoom > 26);
  assert.ok(camCharge.tilt < 0 && Math.abs(camCharge.tilt) <= 0.04);
  assert.ok(camCharge.letterbox > 0.9);

  const camStrike = computeFinisherCamera(
    { elapsed: 1.4, duration: dur, beat: 'strike', heroPowerColor: '#facc15', heroSecondary: '#fff', rewardClaimed: false },
    1000,
    2,
    1014,
    5,
    24
  );
  assert.ok(camStrike.tilt > 0 && Math.abs(camStrike.tilt) <= 0.04);
  assert.ok(camStrike.targetX > 1000);
});
