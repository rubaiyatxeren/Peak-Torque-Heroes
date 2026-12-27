import type { CharacterId } from './characters';

export type GameScreen =
  | 'title'
  | 'playing'
  | 'paused'
  | 'gameover'
  | 'garage'
  | 'maps'
  | 'challenges'
  | 'settings'
  | 'characters'
  | 'invite';

export type VehicleCategory = 'car' | 'bike' | 'spaceship';

export type VehicleId =
  | 'trail_buggy'
  | 'baja_truck'
  | 'dune_crawler'
  | 'lunar_rover'
  | 'drift_ev'
  | 'cyber_gt'
  | 'mecha_rig'
  | 'rally_x'
  | 'monster_v8'
  | 'desert_viper'
  | 'stealth_tank'
  | 'hyper_f1'
  | 'cyber_truck'
  | 'hover_jet'
  | 'neon_bike'
  | 'arctic_sled'
  | 'titan_dozer'
  | 'solaris_coupe'
  | 'apex_hyper'
  | 'phantom_suv'
  | 'cyber_moto'
  | 'dirt_mx'
  | 'nova_chopper'
  | 'star_viper'
  | 'nova_cruiser'
  | 'quantum_ufo'
  | 'valkyrie_gt'
  | 'obsidian_v12'
  | 'tron_pulse'
  | 'golden_valk_bike'
  | 'hellcycle'
  | 'stark_mark_jet'
  | 'milano_starship'
  | 'steam_loco'
  | 'jelly_pod'
  | 'clockwork_trike'
  | 'drill_rig'
  | 'zepp_skiff'
  | 'sand_sailer'
  | 'prism_gt'
  | 'origami_wing'
  | 'magnet_railer'
  | 'bone_chopper'
  | 'cryo_hover_bike'
  | 'lava_dozer'
  | 'pinball_buggy'
  | 'solar_sailer'
  | 'paper_jet'
  | 'biomech_beetle'
  | 'turbo_uni'
  | 'arcade_kart'
  | 'quantum_surf'
  | 'eclipse_dread';

export type MapId =
  | 'countryside'
  | 'red_canyon'
  | 'arctic_glacier'
  | 'lunar_ridge'
  | 'volcanic_caldera'
  | 'neon_highway'
  | 'jungle_ruins'
  | 'alpine_peaks'
  | 'sahara_dunes'
  | 'sakura_valley'
  | 'swamp_bayou'
  | 'crystal_caverns'
  | 'golden_savanna'
  | 'coral_atoll'
  | 'storm_cliffs'
  | 'candy_hills'
  | 'mars_colony'
  | 'titan_ice_moon'
  | 'autumn_forest'
  | 'bamboo_gorge'
  | 'cyber_sewer'
  | 'ancient_pyramids'
  | 'sky_islands'
  | 'toxic_wasteland'
  | 'aurora_fjord'
  | 'obsidian_pit'
  | 'galaxy_road'
  | 'wakanda_spire'
  | 'asgard_bifrost'
  | 'quantum_realm'
  | 'titan_ruins'
  | 'sakaar_arena'
  | 'sanctum_mirror'
  | 'stark_tower'
  | 'kamar_taj'
  | 'sokovia_ruins'
  | 'knowhere_mining'
  | 'madripoor_neon'
  | 'vormir_eclipse'
  | 'gotham_rooftops'
  | 'metropolis_skyline'
  | 'atlantis_trench'
  | 'themyscira_isle'
  | 'central_city'
  | 'oa_citadel'
  | 'apokolips_core'
  | 'batcave_tunnel'
  | 'new_asgard'
  | 'quantum_bridge'
  | 'multiverse_rift'
  | 'madripoor_docks'
  | 'latveria_castle'
  | 'x_mansion_grounds'
  | 'savageland_wilds'
  | 'negative_zone'
  | 'mojo_arena'
  | 'dark_dimension'
  | 'ego_planet'
  | 'xandar_plaza'
  | 'midgard_peaks'
  | 'blood_carnivora'
  | 'rot_greenhouse'
  | 'bone_orchard'
  | 'flesh_bog'
  | 'graveyard_maw'
  | 'stairway_temple'
  | 'pinball_canyon'
  | 'sawblade_quarry'
  | 'floating_archipelago'
  | 'gale_windmill'
  | 'tailwind_express'
  | 'glass_spires'
  | 'rubber_jungle'
  | 'clockwork_gears'
  | 'zero_g_vault'
  | 'magnetic_chasm'
  | 'origami_dunes'
  | 'candy_bounce'
  | 'storm_jetstream'
  | 'mirror_stairs'
  | 'prism_tunnel'
  | 'sinkhole_mesa'
  | 'frost_trampoline'
  | 'tornado_alley'
  | 'time_paradox';

export type GameMode = 'race' | 'zombies';

export type UpgradeKey = 'engine' | 'suspension' | 'tires' | 'fuel' | 'nitro' | 'weapon';

export type WeatherType =
  | 'none'
  | 'dust'
  | 'snow'
  | 'stars'
  | 'embers'
  | 'neon_rain'
  | 'fireflies'
  | 'petals'
  | 'spores'
  | 'rain'
  | 'aurora_snow';

export type FailReason = 'fuel' | 'crash' | 'manual' | null;

export type PowerType = 'laser' | 'fire' | 'plasma' | 'nova';

export type ObstacleKind =
  | 'slime'
  | 'boar'
  | 'scorpion'
  | 'yeti'
  | 'lava_imp'
  | 'drone'
  | 'bear'
  | 'wolf'
  | 'shark'
  | 'eagle'
  | 'golem'
  | 'dragon'
  | 'spider'
  | 'cactus_beast'
  | 'zombie'
  | 'crawler_horror'
  | 'carnivore_walker'
  | 'crate'
  | 'barrel';

export type VehicleSilhouette =
  | 'buggy'
  | 'truck'
  | 'crawler'
  | 'rover'
  | 'cyber_gt'
  | 'drift_ev'
  | 'mecha_rig'
  | 'f1'
  | 'tank'
  | 'cyber_truck'
  | 'jet'
  | 'monster'
  | 'modern_car'
  | 'bike'
  | 'spaceship';

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type DlssMobileMode = 'off' | 'ultra_quality' | 'balanced' | 'performance';
export type ControlStyle = 'pedals' | 'buttons';
export type CameraZoomMode = 'close' | 'normal' | 'wide';
export type SpeedUnit = 'kmh' | 'mph';
export type TargetFps = 30 | 60 | 120;

export interface GameSettings {
  sfxVolume: number;
  graphicsQuality: GraphicsQuality;
  dlssMobile: DlssMobileMode;
  realisticGraphics: boolean;
  bloomFx: boolean;
  hitFlashFx: boolean;
  controlStyle: ControlStyle;
  screenShake: boolean;
  showFps: boolean;
  autoFire: boolean;
  cameraZoom: CameraZoomMode;
  speedUnit: SpeedUnit;
  targetFps: TargetFps;
  crashCinematic: boolean;
  motionEffects: boolean;
  rendererMode?: '2d' | '3d_cartoon' | '3d';
}

export interface Obstacle {
  id: number;
  kind: ObstacleKind;
  x: number;
  y: number;
  baseX: number;
  patrolRange: number;
  speed: number;
  dir: number;
  radius: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  hitFlash: number;
  animPhase: number;
  coinReward: number;
  xpReward: number;
  isFlying: boolean;
  isDestructibleProp: boolean;
  koTimer: number;
  koVx: number;
  koVy: number;
  koRot: number;
}

export type ProjectileVisualKind =
  | 'fire'
  | 'plasma'
  | 'doom_magic'
  | 'cap_shield'
  | 'mjolnir'
  | 'widow_bite'
  | 'trick_arrow'
  | 'ten_rings'
  | 'claw_slash'
  | 'katana_wave'
  | 'torch_flame'
  | 'starlord_bolt'
  | 'gamora_slash'
  | 'cluster_rocket'
  | 'flora_whip'
  | 'phoenix_wave'
  | 'energy_drain'
  | 'web_shot'
  | 'batarang'
  | 'water_block'
  | 'eldritch_disc'
  | 'chaos_hex'
  | 'illusion_dagger'
  | 'pym_disc'
  | 'tactical_round'
  | 'blade_chaos'
  | 'hellfire_chain'
  | 'crescent_dart'
  | 'glaive_wave'
  | 'emerald_arrow'
  | 'hardlight_fist'
  | 'redwing_wing'
  | 'gatling_bolt'
  | 'sonic_orb'
  | 'chaos_mallet';

export interface Projectile {
  id: number;
  kind: ProjectileVisualKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  pierceLeft: number;
  life: number;
  maxLife: number;
  hitIds: Set<number>;
  color?: string;
  secondaryColor?: string;
  spin?: number;
  boomerang?: boolean;
  returning?: boolean;
  aoeRadius?: number;
}

export interface LaserBeamVfx {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  timer: number;
  maxTimer: number;
  color: string;
  thickness?: number;
  style?: 'laser' | 'optic' | 'elastic' | 'flora' | 'heat_vision' | 'lasso' | 'repulsor' | 'photon' | 'mind_beam' | 'cosmic_surf' | 'solar_void' | 'emerald_construct' | 'martian_vision' | 'krypton_beam';
}

export interface LightningBoltVfx {
  active: boolean;
  x: number;
  yTop: number;
  yBottom: number;
  timer: number;
  maxTimer: number;
  color: string;
  seed: number;
}

export interface ShockwaveVfx {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  timer: number;
  maxTimer: number;
  color?: string;
}

export interface BoostPad {
  x: number;
  y: number;
  width: number;
  cooldown: number;
}

export interface SpringPad {
  x: number;
  y: number;
  width: number;
  power: number;
  cooldown: number;
  compress: number;
}

export interface VehiclePerk {
  level: number;
  title: string;
  description: string;
  engineBonus?: number;
  gripBonus?: number;
  fuelEfficiency?: number;
  airControlBonus?: number;
  nitroCapacity?: number;
  rollbarStrength?: number;
  coinMagnetBonus?: number;
  weaponDamageBonus?: number;
}

export interface VehicleDef {
  id: VehicleId;
  name: string;
  tagline: string;
  unlockCost: number;
  bodyColor: string;
  accentColor: string;
  secondaryColor: string;
  glowColor?: string;
  helmetColor: string;
  scarfColor: string;
  wheelBase: number;
  rearWheelOffset: number;
  frontWheelOffset: number;
  wheelRadius: number;
  rideHeight: number;
  chassisWidth: number;
  chassisHeight: number;
  driverOffsetX: number;
  driverOffsetY: number;
  mass: number;
  inertia: number;
  springK: number;
  damperC: number;
  maxCompression: number;
  maxExtension: number;
  baseTorque: number;
  maxWheelSpeed: number;
  baseGrip: number;
  baseAirTorque: number;
  baseFuelCapacity: number;
  fuelBurnRate: number;
  baseNitroCapacity: number;
  nitroPower: number;
  baseEnergyCapacity: number;
  baseWeaponDamage: number;
  maxUpgradeLevel: number;
  baseUpgradeCost: Record<UpgradeKey, number>;
  perks: VehiclePerk[];
  rating: {
    power: number;
    grip: number;
    suspension: number;
    fuel: number;
    firepower: number;
  };
  silhouette: VehicleSilhouette;
  category?: VehicleCategory;
  defaultPower: PowerType;
}

export interface MapDef {
  id: MapId;
  name: string;
  subtitle: string;
  unlockCost: number;
  gravity: number;
  gripMultiplier: number;
  fuelSpacing: number;
  coinValueMult: number;
  xpMult: number;
  weather: WeatherType;
  difficultyLabel: string;
  hillAmp1: number;
  hillFreq1: number;
  hillAmp2: number;
  hillFreq2: number;
  hillAmp3: number;
  hillFreq3: number;
  rampChance: number;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  sunColor: string;
  sunGlow: string;
  sunPos: { x: number; y: number };
  hazeColor: string;
  mountainFar: string;
  mountainMid: string;
  mountainNear: string;
  topColor: string;
  topHighlight: string;
  lipColor: string;
  dirtTop: string;
  dirtMid: string;
  dirtDeep: string;
  strataColor: string;
  dustColor: string;
  propKind: 'country' | 'canyon' | 'arctic' | 'lunar' | 'volcano' | 'neon' | 'jungle' | 'creepy';
  enemyPool: ObstacleKind[];
  hasCreepyWalkers?: boolean;
  hasDarknessLights?: boolean;
  hasAurora?: boolean;
  hasCitySkyline?: boolean;
  hasLavaGlow?: boolean;
  hasBifrost?: boolean;
  hasQuantumRings?: boolean;
  hasMirrorShards?: boolean;
  windForce?: number;
  bounceFactor?: number;
  gravityPulse?: number;
  speedBoostBias?: number;
  terrainStyle?: 'stepped' | 'sawtooth' | 'floating' | 'dunes' | 'spires';
}

export interface UpgradeState {
  engine: number;
  suspension: number;
  tires: number;
  fuel: number;
  nitro: number;
  weapon: number;
}

export interface VehicleProgress {
  unlocked: boolean;
  upgrades: UpgradeState;
  xp: number;
  bestDistanceByMap: Partial<Record<MapId, number>>;
  totalFlips: number;
  totalCoins: number;
  totalKills: number;
  runsCompleted: number;
}

export type ChallengeMetric =
  | 'distance'
  | 'coins_run'
  | 'flips_run'
  | 'airtime_run'
  | 'speed_run'
  | 'kills_run'
  | 'total_distance'
  | 'total_flips'
  | 'total_coins'
  | 'total_kills'
  | 'map_distance'
  | 'vehicle_level'
  | 'bosses_run'
  | 'total_bosses';

export interface ChallengeDef {
  id: string;
  title: string;
  description: string;
  metric: ChallengeMetric;
  target: number;
  rewardCoins: number;
  rewardXp: number;
  mapId?: MapId;
  vehicleId?: VehicleId;
}

export interface SaveData {
  version: number;
  coins: number;
  selectedVehicle: VehicleId;
  selectedMap: MapId;
  selectedPower: PowerType;
  selectedCharacter: CharacterId;
  activePowerSlot: 'vehicle' | 'character';
  muted: boolean;
  settings: GameSettings;
  unlockedMaps: Record<MapId, boolean>;
  unlockedCharacters: Record<CharacterId, boolean>;
  vehicles: Record<VehicleId, VehicleProgress>;
  bestByMap: Record<MapId, number>;
  stats: {
    totalRuns: number;
    totalDistance: number;
    totalFlips: number;
    totalCoinsEarned: number;
    totalKills: number;
    totalBosses?: number;
    maxAirtime: number;
    maxSpeedKmh: number;
  };
  claimedChallenges: Record<string, boolean>;
  bestSingleRun: {
    coins: number;
    flips: number;
    kills: number;
    bosses?: number;
    airtime: number;
    speedKmh: number;
  };
}

export interface WheelState {
  localX: number;
  worldX: number;
  worldY: number;
  compression: number;
  prevCompression: number;
  grounded: boolean;
  groundNormalX: number;
  groundNormalY: number;
  angle: number;
  angVel: number;
  slipRatio: number;
  contactX: number;
  contactY: number;
}

export interface DriverHeadState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angVel: number;
  impactCooldown: number;
}

export interface PhysicsState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angVel: number;
  rear: WheelState;
  front: WheelState;
  head: DriverHeadState;
  fuel: number;
  maxFuel: number;
  nitro: number;
  maxNitro: number;
  nitroActive: boolean;
  energy: number;
  maxEnergy: number;
  magnetTimer: number;
  shieldTimer: number;
  comboMultiplier: number;
  comboTimer: number;
  weaponCooldown: number;
  weaponRecoil: number;
  braking: boolean;
  killsRun: number;
  killStreak: number;
  killStreakTimer: number;
  boostPadTimer: number;
  rpm: number;
  speedKmh: number;
  distance: number;
  maxDistance: number;
  coinsRun: number;
  coinCombo: number;
  coinComboTimer: number;
  scoreRun: number;
  bonusCoinsRun: number;
  flipsRun: number;
  airTime: number;
  airMaxThisJump: number;
  airAngleAccum: number;
  airSpinCount: number;
  wasAirborne: boolean;
  maxSpeedKmh: number;
  wheelieTime: number;
  lastCheckpointDist: number;
  crashed: boolean;
  outOfFuelTimer: number;
  failReason: FailReason;
  hitstopTimer: number;
  shakeTrauma: number;
  health: number;
  elapsedTime: number;
  nextMilestoneDist: number;
  leveledUpThisRun: boolean;
  previousLevelAtStart: number;
  newLevelAtEnd: number;
  hurtFlash: number;
}

export interface InputState {
  gas: boolean;
  brake: boolean;
  nitro: boolean;
  fire: boolean;
  left?: boolean;
  right?: boolean;
  jump?: boolean;
}

export interface PickupItem {
  id: number;
  kind: 'coin' | 'gem' | 'fuel' | 'energy' | 'magnet' | 'shield';
  value: number;
  x: number;
  y: number;
  collected: boolean;
  bobOffset: number;
}

export interface ScenicProp {
  x: number;
  y: number;
  kind:
    | 'pine'
    | 'oak'
    | 'bush'
    | 'rock'
    | 'cactus'
    | 'mesa_shrub'
    | 'windmill'
    | 'sign_dist'
    | 'crystal'
    | 'crater_rock'
    | 'flag'
    | 'lamp'
    | 'lava_vent'
    | 'neon_sign'
    | 'jungle_palm'
    | 'ruin_pillar'
    | 'carnivore_plant'
    | 'eyeball_stalk'
    | 'rib_arch'
    | 'dead_oak'
    | 'spore_pod'
    | 'tombstone';
  scale: number;
  variant: number;
  label?: string;
}

export interface GameEvent {
  type:
    | 'coin'
    | 'fuel'
    | 'energy'
    | 'magnet'
    | 'shield'
    | 'flip'
    | 'airtime'
    | 'wheelie'
    | 'milestone'
    | 'land'
    | 'crash'
    | 'hurt'
    | 'nitro_start'
    | 'out_of_fuel'
    | 'new_record'
    | 'weapon_laser'
    | 'weapon_fire'
    | 'weapon_plasma'
    | 'weapon_nova'
    | 'enemy_hit'
    | 'enemy_kill'
    | 'boost_pad'
    | 'spring_pad'
    | 'character_power'
    | 'boss_spawn'
    | 'boss_hit'
    | 'boss_car_destroy'
    | 'boss_finisher'
    | 'boss_defeat'
    | 'zombie_kill'
    | 'zombie_bite';
  value?: number;
  label?: string;
  x?: number;
  y?: number;
  intensity?: number;
  kind?: ObstacleKind;
}

export interface RunSnapshot {
  vehicleId: VehicleId;
  mapId: MapId;
  failReason: FailReason;
  distance: number;
  bestDistance: number;
  isNewRecord: boolean;
  coinsCollected: number;
  bonusCoins: number;
  totalCoinsAwarded: number;
  flips: number;
  kills: number;
  maxAirtime: number;
  maxSpeedKmh: number;
  xpEarned: number;
  previousLevel: number;
  newLevel: number;
  leveledUp: boolean;
  unlockedPerks: VehiclePerk[];
  newlyClaimableChallenges: number;
  durationSec: number;
  gameMode?: GameMode;
  zombiesKilled?: number;
  zombieWave?: number;
}

export interface HudSnapshot {
  coinsTotal: number;
  coinsRun: number;
  distance: number;
  bestDistance: number;
  fuelRatio: number;
  nitroRatio: number;
  nitroActive: boolean;
  energyRatio: number;
  magnetRatio: number;
  shieldRatio: number;
  comboMultiplier: number;
  selectedPower: PowerType;
  selectedCharacter?: CharacterId;
  activePowerSlot?: 'vehicle' | 'character';
  powerReady: boolean;
  speedKmh: number;
  rpm: number;
  flips: number;
  kills: number;
  healthRatio: number;
  vehicleLevel: number;
  vehicleXpRatio: number;
  calloutText: string;
  calloutSub: string;
  calloutColor: string;
  calloutKey: number;
  lowFuel: boolean;
  airborne: boolean;
  coinCombo: number;
  fps: number;
  mapProgressToNextMilestone: number;
  nextMilestoneDist: number;
  crashing?: boolean;
  crashProgress?: number;
  crashRemainingSec?: number;
  rivalName?: string;
  rivalDistance?: number;
  rivalStatus?: 'waiting' | 'racing' | 'crashed';
  bossActive?: boolean;
  bossName?: string;
  bossTitle?: string;
  bossHp?: number;
  bossMaxHp?: number;
  bossPhase?: 'inactive' | 'approaching' | 'phase1_car' | 'car_destroy_fx' | 'phase2_onfoot' | 'finisher_cine' | 'car_repair_cine' | 'defeated';
  bossColor?: string;
  bossSecondary?: string;
  bossGlow?: string;
  bossHitFlash?: number;
  onFootHpRatio?: number;
  onFootEnergyRatio?: number;
  bossesDefeated?: number;
  nextBossDist?: number;
  finisherBeat?: 'charge' | 'strike' | 'shatter';
  repairProgress?: number;
  gameMode?: GameMode;
  zombiesKilled?: number;
  zombieWave?: number;
  zombiesAlive?: number;
  zombieThreatRatio?: number;
  closestChaserDist?: number | null;
}

export interface RivalRacerState {
  name: string;
  vehicleId: VehicleId;
  characterId: CharacterId;
  distance: number;
  y: number;
  angle: number;
  speedKmh: number;
  status: 'waiting' | 'racing' | 'crashed';
}

