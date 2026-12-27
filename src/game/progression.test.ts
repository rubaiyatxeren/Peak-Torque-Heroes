import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTER_ORDER } from './characters';
import { CHALLENGES, MAP_ORDER, MAPS, VEHICLE_ORDER, VEHICLES } from './data';
import {
  calculateRunXp,
  computeEffectiveStats,
  createDefaultSave,
  getChallengeProgress,
  getLevelFromXp,
  getUpgradeCost,
  getXpProgress,
  getXpThresholdForLevel,
  mergeSaves,
  normalizeSave,
} from './progression';

test('XP threshold curve increases strictly and maps back to levels', () => {
  assert.equal(getXpThresholdForLevel(1), 0);
  let prev = 0;
  for (let lv = 2; lv <= 15; lv++) {
    const threshold = getXpThresholdForLevel(lv);
    assert.ok(threshold > prev, `Level ${lv} threshold (${threshold}) should exceed ${prev}`);
    assert.equal(getLevelFromXp(threshold), lv);
    assert.equal(getLevelFromXp(threshold - 1), lv - 1);
    prev = threshold;
  }
});

test('getXpProgress reports accurate ratio within level', () => {
  const lv2 = getXpThresholdForLevel(2);
  const lv3 = getXpThresholdForLevel(3);
  const mid = Math.round((lv2 + lv3) / 2);
  const prog = getXpProgress(mid);
  assert.equal(prog.level, 2);
  assert.ok(prog.ratio > 0.45 && prog.ratio < 0.55);
  assert.equal(prog.isMax, false);
});

test('upgrade costs scale exponentially and stop at max level', () => {
  const buggy = VEHICLES.trail_buggy;
  const c1 = getUpgradeCost(buggy, 'engine', 1);
  const c2 = getUpgradeCost(buggy, 'engine', 2);
  const c5 = getUpgradeCost(buggy, 'engine', 5);
  assert.ok(c2 > c1);
  assert.ok(c5 > c2);
  assert.equal(getUpgradeCost(buggy, 'engine', buggy.maxUpgradeLevel), 0);

  const w1 = getUpgradeCost(buggy, 'weapon', 1);
  const w4 = getUpgradeCost(buggy, 'weapon', 4);
  assert.ok(w4 > w1, 'Weapon Core upgrade costs should scale upward');
  assert.equal(getUpgradeCost(buggy, 'weapon', buggy.maxUpgradeLevel), 0);
});

test('effective stats reflect upgrades including Weapon Core and custom vehicle level perks', () => {
  const buggy = VEHICLES.trail_buggy;
  const base = computeEffectiveStats(
    buggy,
    { engine: 1, suspension: 1, tires: 1, fuel: 1, nitro: 1, weapon: 1 },
    0
  );
  const upgraded = computeEffectiveStats(
    buggy,
    { engine: 5, suspension: 4, tires: 4, fuel: 3, nitro: 3, weapon: 5 },
    0
  );
  const leveled = computeEffectiveStats(
    buggy,
    { engine: 1, suspension: 1, tires: 1, fuel: 1, nitro: 1, weapon: 1 },
    getXpThresholdForLevel(8)
  );

  assert.ok(upgraded.torque > base.torque);
  assert.ok(upgraded.grip > base.grip);
  assert.ok(upgraded.maxFuel > base.maxFuel);
  assert.ok(upgraded.maxNitro > base.maxNitro);
  assert.ok(upgraded.weaponDamage > base.weaponDamage, 'Weapon Core should boost weapon damage');
  assert.ok(upgraded.maxEnergy > base.maxEnergy, 'Weapon Core should boost energy capacity');

  // Level 8 unlocks Tuned Core, Gyro Stabilizer, Overcharged Barrel & Armor Chassis (+30% rollbar resist)
  assert.ok(leveled.torque > base.torque);
  assert.ok(leveled.airTorque > base.airTorque);
  assert.ok(leveled.weaponDamage > base.weaponDamage);
  assert.ok(leveled.rollbarMult >= 1.3);
  assert.ok(leveled.unlockedPerks.length >= 4);
});

test('challenge progress accurately detects completion and claims', () => {
  const save = createDefaultSave();
  const firstDist = CHALLENGES.find((c) => c.id === 'first_250')!;
  assert.equal(getChallengeProgress(firstDist, save).completed, false);

  save.bestByMap.countryside = 300;
  const prog = getChallengeProgress(firstDist, save);
  assert.equal(prog.completed, true);
  assert.equal(prog.claimed, false);
  assert.equal(prog.ratio, 1);

  save.claimedChallenges[firstDist.id] = true;
  assert.equal(getChallengeProgress(firstDist, save).claimed, true);
});

test('run XP awards bonuses for flips, coins, distance, airtime, and monster kills', () => {
  const small = calculateRunXp({
    distance: 50,
    flips: 0,
    coinsCollected: 20,
    maxAirtime: 0.4,
    kills: 0,
    xpMult: 1,
  });
  const withKills = calculateRunXp({
    distance: 50,
    flips: 0,
    coinsCollected: 20,
    maxAirtime: 0.4,
    kills: 6,
    xpMult: 1,
  });
  const big = calculateRunXp({
    distance: 400,
    flips: 3,
    coinsCollected: 300,
    maxAirtime: 2.1,
    kills: 10,
    xpMult: 1.5,
  });
  assert.ok(small >= 15);
  assert.ok(withKills > small, 'Monster/obstacle kills should award extra XP');
  assert.ok(big > small * 4);
});

test('catalog has 53 vehicles (cars, bikes, spaceships), 85 maps, 81 heroes, 44 challenges, and strict initial unlock gating', () => {
  assert.equal(VEHICLE_ORDER.length, 53);
  assert.equal(MAP_ORDER.length, 85);
  assert.equal(CHARACTER_ORDER.length, 81);
  assert.equal(CHALLENGES.length, 44);
  assert.ok(VEHICLES.steam_loco && VEHICLES.eclipse_dread && VEHICLES.quantum_surf);
  assert.ok(MAPS.stairway_temple?.terrainStyle === 'stepped');
  assert.ok((MAPS.pinball_canyon?.bounceFactor ?? 0) > 1.4);
  assert.ok((MAPS.gale_windmill?.windForce ?? 0) < 0);
  assert.ok((MAPS.tailwind_express?.windForce ?? 0) > 0);
  assert.ok((MAPS.zero_g_vault?.gravityPulse ?? 0) > 0.4);
  assert.ok(CHALLENGES.every((c) => c.rewardCoins <= 4000), 'Challenge coin rewards should stay moderate');
  assert.ok(VEHICLES.hellcycle && VEHICLES.hellcycle.category === 'bike');
  assert.ok(MAPS.midgard_peaks);
  assert.ok(
    MAPS.blood_carnivora &&
      MAPS.rot_greenhouse &&
      MAPS.bone_orchard &&
      MAPS.flesh_bog &&
      MAPS.graveyard_maw,
    'Expected all 5 brutal creepy plant maps'
  );

  // Confirm new categories exist
  const bikes = VEHICLE_ORDER.filter((id) => VEHICLES[id].category === 'bike');
  const ships = VEHICLE_ORDER.filter((id) => VEHICLES[id].category === 'spaceship');
  assert.ok(bikes.length >= 5, 'Expected at least 5 bikes');
  assert.ok(ships.length >= 5, 'Expected at least 5 spaceships');
  assert.ok(
    MAPS.wakanda_spire &&
      MAPS.asgard_bifrost &&
      MAPS.quantum_realm &&
      MAPS.titan_ruins &&
      MAPS.sakaar_arena &&
      MAPS.sanctum_mirror &&
      MAPS.stark_tower &&
      MAPS.kamar_taj &&
      MAPS.sokovia_ruins &&
      MAPS.knowhere_mining &&
      MAPS.madripoor_neon &&
      MAPS.vormir_eclipse
  );

  const save = createDefaultSave();
  assert.equal(save.version, 4);
  assert.equal(save.selectedCharacter, 'classic');
  assert.equal(save.activePowerSlot, 'vehicle');
  assert.equal(save.settings.graphicsQuality, 'high');
  assert.equal(save.settings.dlssMobile, 'ultra_quality');
  assert.equal(save.settings.realisticGraphics, true);
  assert.equal(save.settings.bloomFx, true);
  assert.equal(save.settings.hitFlashFx, true);
  assert.equal(save.settings.controlStyle, 'pedals');
  assert.equal(save.settings.speedUnit, 'kmh');
  assert.equal(save.settings.targetFps, 60);
  assert.equal(save.settings.crashCinematic, true);
  assert.equal(save.settings.motionEffects, true);
  assert.ok(save.settings.sfxVolume > 0 && save.settings.sfxVolume <= 1);

  for (const vid of VEHICLE_ORDER) {
    assert.ok(save.vehicles[vid], `Save must include vehicle ${vid}`);
    assert.equal(save.vehicles[vid].unlocked, vid === 'trail_buggy', `Only trail_buggy should start unlocked, got ${vid}`);
  }
  for (const mid of MAP_ORDER) {
    assert.equal(save.unlockedMaps[mid], mid === 'countryside', `Only countryside should start unlocked, got ${mid}`);
  }
  for (const cid of CHARACTER_ORDER) {
    assert.equal(save.unlockedCharacters[cid], cid === 'classic', `Only classic hero should start unlocked, got ${cid}`);
  }
});

test('normalizeSave and mergeSaves preserve unlocks losslessly and guard non-powered classic slot', () => {
  const normalized = normalizeSave({
    selectedCharacter: 'spider_man',
    activePowerSlot: 'character',
    unlockedCharacters: {} as Record<string, boolean>,
    settings: {
      ...createDefaultSave().settings,
      dlssMobile: 'balanced',
      realisticGraphics: false,
      bloomFx: false,
      hitFlashFx: false,
    },
  });
  assert.equal(normalized.selectedCharacter, 'classic');
  assert.equal(normalized.activePowerSlot, 'vehicle');
  assert.equal(normalized.unlockedCharacters.classic, true);
  assert.equal(normalized.settings.dlssMobile, 'balanced');
  assert.equal(normalized.settings.realisticGraphics, false);
  assert.equal(normalized.settings.bloomFx, false);
  assert.equal(normalized.settings.hitFlashFx, false);

  const local = createDefaultSave();
  local.coins = 1200;
  local.unlockedMaps.asgard_bifrost = true;
  local.unlockedCharacters.spider_man = true;
  local.bestByMap.countryside = 350;
  local.vehicles.trail_buggy.upgrades.engine = 4;

  const remote = createDefaultSave();
  remote.coins = 2500;
  remote.unlockedMaps.quantum_realm = true;
  remote.unlockedCharacters.batman = true;
  remote.vehicles.cyber_moto.unlocked = true;
  remote.bestByMap.countryside = 500;
  remote.vehicles.trail_buggy.upgrades.engine = 2;
  remote.vehicles.trail_buggy.upgrades.tires = 5;

  const merged = mergeSaves(local, remote);
  assert.equal(merged.coins, 2500);
  assert.equal(merged.unlockedMaps.asgard_bifrost, true);
  assert.equal(merged.unlockedMaps.quantum_realm, true);
  assert.equal(merged.unlockedCharacters.spider_man, true);
  assert.equal(merged.unlockedCharacters.batman, true);
  assert.equal(merged.vehicles.cyber_moto.unlocked, true);
  assert.equal(merged.bestByMap.countryside, 500);
  assert.equal(merged.vehicles.trail_buggy.upgrades.engine, 4);
  assert.equal(merged.vehicles.trail_buggy.upgrades.tires, 5);
});
