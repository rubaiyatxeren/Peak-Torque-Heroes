import { CHARACTER_ORDER, CHARACTERS, CharacterId } from './characters';
import { CHALLENGES, MAP_ORDER, VEHICLE_ORDER, VEHICLES } from './data';
import {
  ChallengeDef,
  GameSettings,
  MapId,
  PowerType,
  SaveData,
  UpgradeKey,
  UpgradeState,
  VehicleDef,
  VehicleId,
  VehiclePerk,
} from './types';

export const SAVE_STORAGE_KEY = 'peaktorque_save_v1';
export const MAX_VEHICLE_LEVEL = 15;

export function createDefaultSettings(): GameSettings {
  return {
    sfxVolume: 0.85,
    graphicsQuality: 'high',
    dlssMobile: 'ultra_quality',
    realisticGraphics: true,
    bloomFx: true,
    hitFlashFx: true,
    controlStyle: 'pedals',
    screenShake: true,
    showFps: false,
    autoFire: false,
    cameraZoom: 'normal',
    speedUnit: 'kmh',
    targetFps: 60,
    crashCinematic: true,
    motionEffects: true,
    rendererMode: '2d',
  };
}

export function createDefaultUpgrades(): UpgradeState {
  return { engine: 1, suspension: 1, tires: 1, fuel: 1, nitro: 1, weapon: 1 };
}

export function createDefaultSave(): SaveData {
  const vehicles = {} as SaveData['vehicles'];
  for (const id of VEHICLE_ORDER) {
    vehicles[id] = {
      unlocked: id === 'trail_buggy',
      upgrades: createDefaultUpgrades(),
      xp: 0,
      bestDistanceByMap: {},
      totalFlips: 0,
      totalCoins: 0,
      totalKills: 0,
      runsCompleted: 0,
    };
  }

  const unlockedMaps = {} as Record<MapId, boolean>;
  const bestByMap = {} as Record<MapId, number>;
  for (const mapId of MAP_ORDER) {
    unlockedMaps[mapId] = mapId === 'countryside';
    bestByMap[mapId] = 0;
  }

  const unlockedCharacters = {} as Record<CharacterId, boolean>;
  for (const chId of CHARACTER_ORDER) {
    unlockedCharacters[chId] = chId === 'classic';
  }

  return {
    version: 4,
    coins: 650,
    selectedVehicle: 'trail_buggy',
    selectedMap: 'countryside',
    selectedPower: 'laser',
    selectedCharacter: 'classic',
    activePowerSlot: 'vehicle',
    muted: false,
    settings: createDefaultSettings(),
    unlockedMaps,
    unlockedCharacters,
    vehicles,
    bestByMap,
    stats: {
      totalRuns: 0,
      totalDistance: 0,
      totalFlips: 0,
      totalCoinsEarned: 0,
      totalKills: 0,
      totalBosses: 0,
      maxAirtime: 0,
      maxSpeedKmh: 0,
    },
    claimedChallenges: {},
    bestSingleRun: {
      coins: 0,
      flips: 0,
      kills: 0,
      bosses: 0,
      airtime: 0,
      speedKmh: 0,
    },
  };
}

export function normalizeSave(parsed: Partial<SaveData>): SaveData {
  const base = createDefaultSave();

  const mergedVehicles = { ...base.vehicles };
  if (parsed.vehicles) {
    for (const id of VEHICLE_ORDER) {
      const pv = parsed.vehicles[id];
      if (pv) {
        mergedVehicles[id] = {
          unlocked: Boolean(pv.unlocked) || id === 'trail_buggy',
          upgrades: {
            engine: clampInt(pv.upgrades?.engine, 1, 10),
            suspension: clampInt(pv.upgrades?.suspension, 1, 10),
            tires: clampInt(pv.upgrades?.tires, 1, 10),
            fuel: clampInt(pv.upgrades?.fuel, 1, 10),
            nitro: clampInt(pv.upgrades?.nitro, 1, 10),
            weapon: clampInt(pv.upgrades?.weapon, 1, 10),
          },
          xp: Math.max(0, Number(pv.xp) || 0),
          bestDistanceByMap: pv.bestDistanceByMap ?? {},
          totalFlips: Math.max(0, Number(pv.totalFlips) || 0),
          totalCoins: Math.max(0, Number(pv.totalCoins) || 0),
          totalKills: Math.max(0, Number(pv.totalKills) || 0),
          runsCompleted: Math.max(0, Number(pv.runsCompleted) || 0),
        };
      }
    }
  }

  const unlockedMaps = { ...base.unlockedMaps };
  const bestByMap = { ...base.bestByMap };
  for (const m of MAP_ORDER) {
    if (parsed.unlockedMaps && m in parsed.unlockedMaps) {
      unlockedMaps[m] = Boolean(parsed.unlockedMaps[m]) || m === 'countryside';
    }
    if (parsed.bestByMap && Number.isFinite(parsed.bestByMap[m])) {
      bestByMap[m] = Math.max(0, Number(parsed.bestByMap[m]));
    }
  }

  const unlockedCharacters = { ...base.unlockedCharacters };
  for (const chId of CHARACTER_ORDER) {
    if (parsed.unlockedCharacters && chId in parsed.unlockedCharacters) {
      unlockedCharacters[chId] = Boolean(parsed.unlockedCharacters[chId]) || chId === 'classic';
    }
  }
  unlockedCharacters.classic = true;

  const selectedVehicle =
    parsed.selectedVehicle &&
    VEHICLE_ORDER.includes(parsed.selectedVehicle) &&
    mergedVehicles[parsed.selectedVehicle]?.unlocked
      ? parsed.selectedVehicle
      : 'trail_buggy';

  const selectedMap =
    parsed.selectedMap && MAP_ORDER.includes(parsed.selectedMap) && unlockedMaps[parsed.selectedMap]
      ? parsed.selectedMap
      : 'countryside';

  const validPowers: PowerType[] = ['laser', 'fire', 'plasma', 'nova'];
  const selectedPower: PowerType =
    parsed.selectedPower && validPowers.includes(parsed.selectedPower)
      ? parsed.selectedPower
      : 'laser';

  const selectedCharacter: CharacterId =
    parsed.selectedCharacter &&
    CHARACTER_ORDER.includes(parsed.selectedCharacter) &&
    unlockedCharacters[parsed.selectedCharacter]
      ? parsed.selectedCharacter
      : 'classic';

  const activeCharHasPower = Boolean(CHARACTERS[selectedCharacter]?.hasPower);
  const activePowerSlot: 'vehicle' | 'character' =
    !activeCharHasPower
      ? 'vehicle'
      : parsed.activePowerSlot === 'vehicle' || parsed.activePowerSlot === 'character'
      ? parsed.activePowerSlot
      : 'character';

  const ps = parsed.settings;
  const defS = createDefaultSettings();
  const settings: GameSettings = {
    sfxVolume:
      typeof ps?.sfxVolume === 'number' && Number.isFinite(ps.sfxVolume)
        ? Math.max(0, Math.min(1, ps.sfxVolume))
        : defS.sfxVolume,
    graphicsQuality:
      ps?.graphicsQuality === 'low' || ps?.graphicsQuality === 'medium' || ps?.graphicsQuality === 'high'
        ? ps.graphicsQuality
        : defS.graphicsQuality,
    dlssMobile:
      ps?.dlssMobile === 'off' ||
      ps?.dlssMobile === 'ultra_quality' ||
      ps?.dlssMobile === 'balanced' ||
      ps?.dlssMobile === 'performance'
        ? ps.dlssMobile
        : defS.dlssMobile,
    realisticGraphics:
      typeof ps?.realisticGraphics === 'boolean' ? ps.realisticGraphics : defS.realisticGraphics,
    bloomFx: typeof ps?.bloomFx === 'boolean' ? ps.bloomFx : defS.bloomFx,
    hitFlashFx: typeof ps?.hitFlashFx === 'boolean' ? ps.hitFlashFx : defS.hitFlashFx,
    controlStyle:
      ps?.controlStyle === 'pedals' || ps?.controlStyle === 'buttons' ? ps.controlStyle : defS.controlStyle,
    screenShake: typeof ps?.screenShake === 'boolean' ? ps.screenShake : defS.screenShake,
    showFps: typeof ps?.showFps === 'boolean' ? ps.showFps : defS.showFps,
    autoFire: typeof ps?.autoFire === 'boolean' ? ps.autoFire : defS.autoFire,
    cameraZoom:
      ps?.cameraZoom === 'close' || ps?.cameraZoom === 'normal' || ps?.cameraZoom === 'wide'
        ? ps.cameraZoom
        : defS.cameraZoom,
    speedUnit: ps?.speedUnit === 'kmh' || ps?.speedUnit === 'mph' ? ps.speedUnit : defS.speedUnit,
    targetFps: ps?.targetFps === 30 || ps?.targetFps === 60 || ps?.targetFps === 120 ? ps.targetFps : defS.targetFps,
    crashCinematic: typeof ps?.crashCinematic === 'boolean' ? ps.crashCinematic : defS.crashCinematic,
    motionEffects: typeof ps?.motionEffects === 'boolean' ? ps.motionEffects : defS.motionEffects,
    rendererMode:
      ps?.rendererMode === '2d' || ps?.rendererMode === '3d_cartoon' || ps?.rendererMode === '3d'
        ? ps.rendererMode
        : defS.rendererMode,
  };

  return {
    version: 4,
    coins: Math.max(0, Math.min(1_000_000_000, Math.floor(Number(parsed.coins) || 0))),
    selectedVehicle,
    selectedMap,
    selectedPower,
    selectedCharacter,
    activePowerSlot,
    muted: Boolean(parsed.muted),
    settings,
    unlockedMaps,
    unlockedCharacters,
    vehicles: mergedVehicles,
    bestByMap,
    stats: {
      totalRuns: Math.max(0, Number(parsed.stats?.totalRuns) || 0),
      totalDistance: Math.max(0, Number(parsed.stats?.totalDistance) || 0),
      totalFlips: Math.max(0, Number(parsed.stats?.totalFlips) || 0),
      totalCoinsEarned: Math.max(0, Number(parsed.stats?.totalCoinsEarned) || 0),
      totalKills: Math.max(0, Number(parsed.stats?.totalKills) || 0),
      totalBosses: Math.max(0, Number(parsed.stats?.totalBosses) || 0),
      maxAirtime: Math.max(0, Number(parsed.stats?.maxAirtime) || 0),
      maxSpeedKmh: Math.max(0, Number(parsed.stats?.maxSpeedKmh) || 0),
    },
    claimedChallenges: parsed.claimedChallenges ? { ...parsed.claimedChallenges } : {},
    bestSingleRun: {
      coins: Math.max(0, Number(parsed.bestSingleRun?.coins) || 0),
      flips: Math.max(0, Number(parsed.bestSingleRun?.flips) || 0),
      kills: Math.max(0, Number(parsed.bestSingleRun?.kills) || 0),
      bosses: Math.max(0, Number(parsed.bestSingleRun?.bosses) || 0),
      airtime: Math.max(0, Number(parsed.bestSingleRun?.airtime) || 0),
      speedKmh: Math.max(0, Number(parsed.bestSingleRun?.speedKmh) || 0),
    },
  };
}

export function mergeSaves(local: SaveData, remote: SaveData): SaveData {
  const normL = normalizeSave(local);
  const normR = normalizeSave(remote);

  const unlockedMaps = {} as Record<MapId, boolean>;
  const bestByMap = {} as Record<MapId, number>;
  for (const m of MAP_ORDER) {
    unlockedMaps[m] = Boolean(normL.unlockedMaps[m] || normR.unlockedMaps[m] || m === 'countryside');
    bestByMap[m] = Math.max(normL.bestByMap[m] ?? 0, normR.bestByMap[m] ?? 0);
  }

  const unlockedCharacters = {} as Record<CharacterId, boolean>;
  for (const chId of CHARACTER_ORDER) {
    unlockedCharacters[chId] = Boolean(
      normL.unlockedCharacters[chId] || normR.unlockedCharacters[chId] || chId === 'classic'
    );
  }

  const vehicles = {} as SaveData['vehicles'];
  for (const id of VEHICLE_ORDER) {
    const vl = normL.vehicles[id];
    const vr = normR.vehicles[id];
    const bestDist: Partial<Record<MapId, number>> = { ...vl.bestDistanceByMap };
    for (const m of MAP_ORDER) {
      const val = Math.max(vl.bestDistanceByMap[m] ?? 0, vr.bestDistanceByMap[m] ?? 0);
      if (val > 0) bestDist[m] = val;
    }
    vehicles[id] = {
      unlocked: Boolean(vl.unlocked || vr.unlocked || id === 'trail_buggy'),
      upgrades: {
        engine: Math.max(vl.upgrades.engine, vr.upgrades.engine),
        suspension: Math.max(vl.upgrades.suspension, vr.upgrades.suspension),
        tires: Math.max(vl.upgrades.tires, vr.upgrades.tires),
        fuel: Math.max(vl.upgrades.fuel, vr.upgrades.fuel),
        nitro: Math.max(vl.upgrades.nitro, vr.upgrades.nitro),
        weapon: Math.max(vl.upgrades.weapon, vr.upgrades.weapon),
      },
      xp: Math.max(vl.xp, vr.xp),
      bestDistanceByMap: bestDist,
      totalFlips: Math.max(vl.totalFlips, vr.totalFlips),
      totalCoins: Math.max(vl.totalCoins, vr.totalCoins),
      totalKills: Math.max(vl.totalKills, vr.totalKills),
      runsCompleted: Math.max(vl.runsCompleted, vr.runsCompleted),
    };
  }

  const claimedChallenges: Record<string, boolean> = { ...normR.claimedChallenges, ...normL.claimedChallenges };

  const selectedVehicle = vehicles[normL.selectedVehicle]?.unlocked
    ? normL.selectedVehicle
    : vehicles[normR.selectedVehicle]?.unlocked
    ? normR.selectedVehicle
    : 'trail_buggy';

  const selectedMap = unlockedMaps[normL.selectedMap]
    ? normL.selectedMap
    : unlockedMaps[normR.selectedMap]
    ? normR.selectedMap
    : 'countryside';

  const selectedCharacter = unlockedCharacters[normL.selectedCharacter]
    ? normL.selectedCharacter
    : unlockedCharacters[normR.selectedCharacter]
    ? normR.selectedCharacter
    : 'classic';

  const activePowerSlot: 'vehicle' | 'character' = CHARACTERS[selectedCharacter]?.hasPower
    ? normL.activePowerSlot
    : 'vehicle';

  return {
    version: 4,
    coins: Math.max(normL.coins, normR.coins),
    selectedVehicle,
    selectedMap,
    selectedPower: normL.selectedPower,
    selectedCharacter,
    activePowerSlot,
    muted: normL.muted,
    settings: { ...normL.settings },
    unlockedMaps,
    unlockedCharacters,
    vehicles,
    bestByMap,
    stats: {
      totalRuns: Math.max(normL.stats.totalRuns, normR.stats.totalRuns),
      totalDistance: Math.max(normL.stats.totalDistance, normR.stats.totalDistance),
      totalFlips: Math.max(normL.stats.totalFlips, normR.stats.totalFlips),
      totalCoinsEarned: Math.max(normL.stats.totalCoinsEarned, normR.stats.totalCoinsEarned),
      totalKills: Math.max(normL.stats.totalKills, normR.stats.totalKills),
      totalBosses: Math.max(normL.stats.totalBosses ?? 0, normR.stats.totalBosses ?? 0),
      maxAirtime: Math.max(normL.stats.maxAirtime, normR.stats.maxAirtime),
      maxSpeedKmh: Math.max(normL.stats.maxSpeedKmh, normR.stats.maxSpeedKmh),
    },
    claimedChallenges,
    bestSingleRun: {
      coins: Math.max(normL.bestSingleRun.coins, normR.bestSingleRun.coins),
      flips: Math.max(normL.bestSingleRun.flips, normR.bestSingleRun.flips),
      kills: Math.max(normL.bestSingleRun.kills, normR.bestSingleRun.kills),
      bosses: Math.max(normL.bestSingleRun.bosses ?? 0, normR.bestSingleRun.bosses ?? 0),
      airtime: Math.max(normL.bestSingleRun.airtime, normR.bestSingleRun.airtime),
      speedKmh: Math.max(normL.bestSingleRun.speedKmh, normR.bestSingleRun.speedKmh),
    },
  };
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return normalizeSave(parsed);
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(save: SaveData): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors
  }
}

function clampInt(val: unknown, min: number, max: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function getXpThresholdForLevel(level: number): number {
  if (level <= 1) return 0;
  const n = Math.min(level, MAX_VEHICLE_LEVEL) - 1;
  return Math.round(115 * n + 65 * n * n);
}

export function getLevelFromXp(xp: number): number {
  const safeXp = Math.max(0, xp);
  let level = 1;
  while (level < MAX_VEHICLE_LEVEL && safeXp >= getXpThresholdForLevel(level + 1)) {
    level++;
  }
  return level;
}

export function getXpProgress(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  xpInLevel: number;
  xpNeeded: number;
  ratio: number;
  isMax: boolean;
} {
  const safeXp = Math.max(0, xp);
  const level = getLevelFromXp(safeXp);
  const isMax = level >= MAX_VEHICLE_LEVEL;
  const currentLevelXp = getXpThresholdForLevel(level);
  const nextLevelXp = isMax ? currentLevelXp : getXpThresholdForLevel(level + 1);
  const xpInLevel = safeXp - currentLevelXp;
  const xpNeeded = Math.max(1, nextLevelXp - currentLevelXp);
  const ratio = isMax ? 1 : Math.max(0, Math.min(1, xpInLevel / xpNeeded));
  return { level, currentLevelXp, nextLevelXp, xpInLevel, xpNeeded, ratio, isMax };
}

export function getUnlockedPerks(vehicle: VehicleDef, level: number): VehiclePerk[] {
  return vehicle.perks.filter((perk) => level >= perk.level);
}

export function getVehiclePerkModifiers(vehicle: VehicleDef, level: number) {
  let engineBonus = 0;
  let gripBonus = 0;
  let fuelEfficiency = 0;
  let airControlBonus = 0;
  let nitroCapacity = 0;
  let rollbarStrength = 0;
  let coinMagnetBonus = 0;
  let weaponDamageBonus = 0;

  for (const perk of vehicle.perks) {
    if (level >= perk.level) {
      engineBonus += perk.engineBonus ?? 0;
      gripBonus += perk.gripBonus ?? 0;
      fuelEfficiency += perk.fuelEfficiency ?? 0;
      airControlBonus += perk.airControlBonus ?? 0;
      nitroCapacity += perk.nitroCapacity ?? 0;
      rollbarStrength += perk.rollbarStrength ?? 0;
      coinMagnetBonus += perk.coinMagnetBonus ?? 0;
      weaponDamageBonus += perk.weaponDamageBonus ?? 0;
    }
  }

  return {
    engineMult: 1 + engineBonus,
    gripMult: 1 + gripBonus,
    fuelBurnMult: Math.max(0.55, 1 - fuelEfficiency),
    airControlMult: 1 + airControlBonus,
    nitroCapMult: 1 + nitroCapacity,
    rollbarMult: 1 + rollbarStrength,
    coinMagnetExtra: coinMagnetBonus,
    weaponDmgMult: 1 + weaponDamageBonus,
  };
}

export function getUpgradeCost(vehicle: VehicleDef, key: UpgradeKey, currentLevel: number): number {
  if (currentLevel >= vehicle.maxUpgradeLevel) return 0;
  const base = vehicle.baseUpgradeCost[key];
  return Math.round((base * Math.pow(1.48, currentLevel - 1)) / 10) * 10;
}

export interface EffectiveVehicleStats {
  torque: number;
  maxWheelSpeed: number;
  springK: number;
  damperC: number;
  grip: number;
  airTorque: number;
  maxFuel: number;
  fuelBurnRate: number;
  maxNitro: number;
  nitroPower: number;
  maxEnergy: number;
  weaponDamage: number;
  energyRegen: number;
  rollbarMult: number;
  coinMagnetRadius: number;
  level: number;
  unlockedPerks: VehiclePerk[];
}

export function computeEffectiveStats(
  vehicle: VehicleDef,
  upgrades: UpgradeState,
  xp: number
): EffectiveVehicleStats {
  const level = getLevelFromXp(xp);
  const perks = getVehiclePerkModifiers(vehicle, level);
  const levelScale = 1 + (level - 1) * 0.018;

  const engLv = upgrades.engine - 1;
  const susLv = upgrades.suspension - 1;
  const tireLv = upgrades.tires - 1;
  const fuelLv = upgrades.fuel - 1;
  const nitLv = upgrades.nitro - 1;
  const wepLv = (upgrades.weapon ?? 1) - 1;

  return {
    torque: vehicle.baseTorque * (1 + engLv * 0.088) * perks.engineMult * levelScale,
    maxWheelSpeed: vehicle.maxWheelSpeed * (1 + engLv * 0.048) * (1 + (level - 1) * 0.01),
    springK: vehicle.springK * (1 + susLv * 0.055),
    damperC: vehicle.damperC * (1 + susLv * 0.075),
    grip: vehicle.baseGrip * (1 + tireLv * 0.08) * perks.gripMult,
    airTorque: vehicle.baseAirTorque * (1 + susLv * 0.04) * perks.airControlMult,
    maxFuel: vehicle.baseFuelCapacity * (1 + fuelLv * 0.1),
    fuelBurnRate: vehicle.fuelBurnRate * (1 - fuelLv * 0.028) * perks.fuelBurnMult,
    maxNitro: vehicle.baseNitroCapacity * (1 + nitLv * 0.12) * perks.nitroCapMult,
    nitroPower: vehicle.nitroPower * (1 + nitLv * 0.09),
    maxEnergy: vehicle.baseEnergyCapacity * (1 + wepLv * 0.1),
    weaponDamage: vehicle.baseWeaponDamage * (1 + wepLv * 0.18) * perks.weaponDmgMult,
    energyRegen: 14 + wepLv * 2.2,
    rollbarMult: perks.rollbarMult,
    coinMagnetRadius: 1.7 + perks.coinMagnetExtra,
    level,
    unlockedPerks: getUnlockedPerks(vehicle, level),
  };
}

export function calculateRunXp(params: {
  distance: number;
  flips: number;
  kills?: number;
  coinsCollected: number;
  maxAirtime: number;
  xpMult: number;
}): number {
  const distXp = params.distance * 0.42;
  const flipXp = params.flips * 45;
  const killXp = (params.kills ?? 0) * 28;
  const coinXp = params.coinsCollected * 0.28;
  const airXp = Math.max(0, params.maxAirtime - 0.8) * 35;
  return Math.max(15, Math.round((distXp + flipXp + killXp + coinXp + airXp) * params.xpMult));
}

export function getChallengeProgress(
  challenge: ChallengeDef,
  save: SaveData
): { current: number; target: number; ratio: number; completed: boolean; claimed: boolean } {
  let current = 0;
  switch (challenge.metric) {
    case 'distance':
      current = Math.max(...MAP_ORDER.map((m) => save.bestByMap[m] ?? 0), 0);
      break;
    case 'coins_run':
      current = save.bestSingleRun.coins;
      break;
    case 'flips_run':
      current = save.bestSingleRun.flips;
      break;
    case 'kills_run':
      current = save.bestSingleRun.kills;
      break;
    case 'airtime_run':
      current = save.bestSingleRun.airtime;
      break;
    case 'speed_run':
      current = save.bestSingleRun.speedKmh;
      break;
    case 'total_distance':
      current = save.stats.totalDistance;
      break;
    case 'total_flips':
      current = save.stats.totalFlips;
      break;
    case 'total_coins':
      current = save.stats.totalCoinsEarned;
      break;
    case 'total_kills':
      current = save.stats.totalKills;
      break;
    case 'map_distance':
      current = challenge.mapId ? save.bestByMap[challenge.mapId] ?? 0 : 0;
      break;
    case 'vehicle_level':
      current = Math.max(...VEHICLE_ORDER.map((v) => getLevelFromXp(save.vehicles[v].xp)), 1);
      break;
    case 'bosses_run':
      current = save.bestSingleRun.bosses ?? 0;
      break;
    case 'total_bosses':
      current = save.stats.totalBosses ?? 0;
      break;
  }

  const completed = current >= challenge.target;
  const claimed = Boolean(save.claimedChallenges[challenge.id]);
  const ratio = Math.max(0, Math.min(1, current / Math.max(1, challenge.target)));
  return { current, target: challenge.target, ratio, completed, claimed };
}

export function countClaimableChallenges(save: SaveData): number {
  let count = 0;
  for (const ch of CHALLENGES) {
    const prog = getChallengeProgress(ch, save);
    if (prog.completed && !prog.claimed) count++;
  }
  return count;
}

export function canAffordAnyUpgrade(save: SaveData, vehicleId: VehicleId): boolean {
  const v = VEHICLES[vehicleId];
  const p = save.vehicles[vehicleId];
  if (!p.unlocked) return false;
  const keys: UpgradeKey[] = ['engine', 'suspension', 'tires', 'fuel', 'nitro', 'weapon'];
  return keys.some((k) => p.upgrades[k] < v.maxUpgradeLevel && save.coins >= getUpgradeCost(v, k, p.upgrades[k]));
}
