import assert from 'node:assert/strict';
import test from 'node:test';
import { CHARACTER_ORDER, CHARACTERS, CharacterId } from './characters';
import { VEHICLES } from './data';
import { CombatContext, createInitialPhysicsState, fireWeaponPower, stepVehiclePhysics } from './physics';
import { computeEffectiveStats, createDefaultSave } from './progression';
import { GameEvent, LightningBoltVfx, Obstacle, Projectile } from './types';

function makeDummyObstacle(id: number, x: number, y: number): Obstacle {
  return {
    id,
    kind: 'slime',
    x,
    y,
    baseX: x,
    patrolRange: 0,
    speed: 0,
    dir: -1,
    radius: 0.9,
    hp: 40,
    maxHp: 40,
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

function makeCombat(characterId: CharacterId, activePowerSlot: 'vehicle' | 'character' = 'character'): CombatContext {
  const obstacles: Obstacle[] = [
    makeDummyObstacle(1, 8, 2.5),
    makeDummyObstacle(2, 14, 2.5),
    makeDummyObstacle(3, 20, 2.5),
  ];
  const projectiles: Projectile[] = [];
  const lightningBolts: LightningBoltVfx[] = [];
  return {
    obstacles,
    projectiles,
    boostPads: [],
    springPads: [],
    laserVfx: { active: false, x1: 0, y1: 0, x2: 0, y2: 0, timer: 0, maxTimer: 0.24, color: '#fff' },
    shockwaveVfx: { active: false, x: 0, y: 0, radius: 0, maxRadius: 10, timer: 0, maxTimer: 0.42 },
    lightningBolts,
    selectedPower: 'laser',
    selectedCharacter: characterId,
    activePowerSlot,
  };
}

test('character roster includes all 81 heroes with classic non-powered starter, MCU/DCU heroes, Kratos, and 20 new power styles', () => {
  assert.equal(CHARACTER_ORDER.length, 81);
  assert.equal(CHARACTERS.kratos.powerMode, 'blades_of_chaos');
  const females = CHARACTER_ORDER.filter((id) => CHARACTERS[id].gender === 'F');
  const males = CHARACTER_ORDER.filter((id) => CHARACTERS[id].gender === 'M');
  assert.ok(females.length >= 13, `Expected >= 13 female characters, got ${females.length}`);
  assert.ok(males.length >= 43, `Expected >= 43 male characters, got ${males.length}`);

  const classic = CHARACTERS.classic;
  assert.ok(classic, 'Missing starter classic character');
  assert.equal(classic.hasPower, false);
  assert.equal(classic.unlockCost, 0);
  assert.equal(classic.blastTheme, 'default');

  const required: CharacterId[] = [
    'classic',
    'spider_man',
    'batman',
    'superman',
    'aquaman',
    'wonder_woman',
    'the_flash',
    'dr_doom',
    'captain_america',
    'thor',
    'hulk',
    'black_widow',
    'hawkeye',
    'shang_chi',
    'wolverine',
    'deadpool',
    'mr_fantastic',
    'invisible_woman',
    'human_torch',
    'the_thing',
    'star_lord',
    'gamora',
    'rocket',
    'groot',
    'mantis',
    'cyclops',
    'storm',
    'jean_grey',
    'magneto',
    'rogue',
    'iron_man',
    'doctor_strange',
    'scarlet_witch',
    'loki',
    'black_panther',
    'captain_marvel',
    'thanos',
    'ant_man',
    'vision',
    'winter_soldier',
  ];
  for (const id of required) {
    assert.ok(CHARACTERS[id], `Missing character ${id}`);
    if (id !== 'classic') {
      assert.equal(CHARACTERS[id].hasPower, true, `${id} should be powered`);
      assert.ok(CHARACTERS[id].unlockCost > 0, `${id} should require unlocking`);
      assert.notEqual(CHARACTERS[id].blastTheme, 'default', `${id} should have a themed crash blast`);
    }
  }
});

test('every powered character fires its own power cleanly; classic falls back to vehicle weapon', () => {
  const save = createDefaultSave();
  const vehicleId = save.selectedVehicle;
  const upgrades = save.vehicles[vehicleId].upgrades;
  const stats = computeEffectiveStats(VEHICLES[vehicleId], upgrades, 0);

  // Classic starter has no character power and should fire vehicle laser instead
  const classicState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
  classicState.energy = classicState.maxEnergy;
  const classicEvents: GameEvent[] = [];
  const classicFired = fireWeaponPower(
    classicState,
    vehicleId,
    stats,
    makeCombat('classic', 'character'),
    classicEvents,
    'countryside'
  );
  assert.equal(classicFired, true);
  assert.equal(classicEvents.some((e) => e.type === 'character_power'), false);
  assert.ok(classicEvents.some((e) => e.type === 'weapon_laser'));

  for (const id of CHARACTER_ORDER) {
    if (!CHARACTERS[id].hasPower) continue;
    const state = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
    state.energy = state.maxEnergy;
    const combat = makeCombat(id, 'character');
    const events: GameEvent[] = [];
    const fired = fireWeaponPower(state, vehicleId, stats, combat, events, 'countryside');
    assert.equal(fired, true, `Character ${id} failed to fire`);
    assert.ok(
      events.some((e) => e.type === 'character_power'),
      `Character ${id} did not emit character_power event`
    );
    assert.ok(state.weaponCooldown > 0, `Character ${id} should enter cooldown`);

    // Empty arena confirms energy cost is deducted cleanly before kill refunds
    const emptyState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
    emptyState.energy = emptyState.maxEnergy;
    const emptyCombat = makeCombat(id, 'character');
    emptyCombat.obstacles = [];
    fireWeaponPower(emptyState, vehicleId, stats, emptyCombat, [], 'countryside');
    assert.ok(emptyState.energy < emptyState.maxEnergy, `Character ${id} should spend energy`);
  }
});

test('new DC/Spider-Verse heroes and classic Avengers trigger their signature mechanics', () => {
  const save = createDefaultSave();
  const vehicleId = save.selectedVehicle;
  const upgrades = save.vehicles[vehicleId].upgrades;
  const stats = computeEffectiveStats(VEHICLES[vehicleId], upgrades, 0);

  // Spider-Man: web shot
  const spideyState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
  const spideyCombat = makeCombat('spider_man', 'character');
  fireWeaponPower(spideyState, vehicleId, stats, spideyCombat, [], 'countryside');
  assert.ok(spideyCombat.projectiles.some((p) => p.kind === 'web_shot'));

  // Batman: boomerang batarang
  const batState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
  const batCombat = makeCombat('batman', 'character');
  fireWeaponPower(batState, vehicleId, stats, batCombat, [], 'countryside');
  assert.ok(batCombat.projectiles.some((p) => p.kind === 'batarang' && p.boomerang));

  // Superman: crimson heat vision laser
  const supState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
  const supCombat = makeCombat('superman', 'character');
  fireWeaponPower(supState, vehicleId, stats, supCombat, [], 'countryside');
  assert.equal(supCombat.laserVfx.active, true);
  assert.equal(supCombat.laserVfx.style, 'heat_vision');

  // Aquaman: water blocks
  const aquaState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
  const aquaCombat = makeCombat('aquaman', 'character');
  fireWeaponPower(aquaState, vehicleId, stats, aquaCombat, [], 'countryside');
  assert.ok(aquaCombat.projectiles.some((p) => p.kind === 'water_block'));

  // Wonder Woman: golden lasso + brief shield
  const wwState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
  const wwCombat = makeCombat('wonder_woman', 'character');
  fireWeaponPower(wwState, vehicleId, stats, wwCombat, [], 'countryside');
  assert.equal(wwCombat.laserVfx.active, true);
  assert.equal(wwCombat.laserVfx.style, 'lasso');
  assert.ok(wwState.shieldTimer >= 1.5);

  // The Flash: lightning bolts + forward surge
  const flashState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
  const flashCombat = makeCombat('the_flash', 'character');
  fireWeaponPower(flashState, vehicleId, stats, flashCombat, [], 'countryside');
  assert.ok((flashCombat.lightningBolts?.length ?? 0) >= 3);
  assert.ok(flashState.boostPadTimer > 0);

  // Thor
  const thorState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
  const thorCombat = makeCombat('thor', 'character');
  fireWeaponPower(thorState, vehicleId, stats, thorCombat, [], 'countryside');
  assert.ok(thorCombat.projectiles.some((p) => p.kind === 'mjolnir' && p.boomerang));
  assert.ok((thorCombat.lightningBolts?.length ?? 0) >= 2);

  // Captain America
  const capState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
  const capCombat = makeCombat('captain_america', 'character');
  fireWeaponPower(capState, vehicleId, stats, capCombat, [], 'countryside');
  assert.ok(capCombat.projectiles.some((p) => p.kind === 'cap_shield' && p.boomerang));
  for (let i = 0; i < 110; i++) {
    stepVehiclePhysics(capState, { gas: false, brake: false, nitro: false, fire: false }, vehicleId, 'countryside', stats, [], 1 / 120, [], capCombat);
  }
  assert.ok(capCombat.projectiles.every((p) => p.returning || capCombat.projectiles.length === 0));

  // Invisible Woman grants shield
  const sueState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
  fireWeaponPower(sueState, vehicleId, stats, makeCombat('invisible_woman', 'character'), [], 'countryside');
  assert.ok(sueState.shieldTimer >= 3.0);

  // Magneto grants magnet
  const magState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
  fireWeaponPower(magState, vehicleId, stats, makeCombat('magneto', 'character'), [], 'countryside');
  assert.ok(magState.magnetTimer >= 3.5);

  // Vehicle power slot still fires classic laser
  const vehState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
  const vehCombat = makeCombat('dr_doom', 'vehicle');
  const vehEvents: GameEvent[] = [];
  fireWeaponPower(vehState, vehicleId, stats, vehCombat, vehEvents, 'countryside');
  assert.ok(vehEvents.some((e) => e.type === 'weapon_laser'));

  // Iron Man: repulsor beam
  const imState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
  const imCombat = makeCombat('iron_man', 'character');
  fireWeaponPower(imState, vehicleId, stats, imCombat, [], 'countryside');
  assert.equal(imCombat.laserVfx.style, 'repulsor');

  // Doctor Strange: eldritch discs + shield
  const dsState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
  const dsCombat = makeCombat('doctor_strange', 'character');
  fireWeaponPower(dsState, vehicleId, stats, dsCombat, [], 'countryside');
  assert.ok(dsCombat.projectiles.some((p) => p.kind === 'eldritch_disc'));
  assert.ok(dsState.shieldTimer >= 2.0);

  // Scarlet Witch: chaos hex + shockwave
  const swState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
  const swCombat = makeCombat('scarlet_witch', 'character');
  fireWeaponPower(swState, vehicleId, stats, swCombat, [], 'countryside');
  assert.ok(swCombat.projectiles.some((p) => p.kind === 'chaos_hex'));
  assert.equal(swCombat.shockwaveVfx.active, true);

  // Thanos: infinity surge shockwave + lightning
  const thState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
  const thCombat = makeCombat('thanos', 'character');
  fireWeaponPower(thState, vehicleId, stats, thCombat, [], 'countryside');
  assert.equal(thCombat.shockwaveVfx.active, true);
  assert.ok((thCombat.lightningBolts?.length ?? 0) >= 2);

  // Kratos: twin fiery Blades of Chaos boomerang projectiles + shockwave
  const krState = createInitialPhysicsState(vehicleId, 'countryside', upgrades, 0);
  const krCombat = makeCombat('kratos', 'character');
  fireWeaponPower(krState, vehicleId, stats, krCombat, [], 'countryside');
  assert.ok(krCombat.projectiles.some((p) => p.kind === 'blade_chaos' && p.boomerang));
  assert.equal(krCombat.shockwaveVfx.active, true);
});
