import { SoundEngine } from './audio';
import {
  applyDamageToBoss,
  BOSS_APPROACH_DURATION,
  type BossBattleState,
  CAR_DESTROY_DURATION,
  completeBossDefeat,
  computeFinisherCamera,
  createInitialBossState,
  enterCarRepairPhase,
  enterOnFootPhase,
  getFinisherBeat,
  shouldSpawnBoss,
  startBossEncounter,
  stepOnFootHero,
  VILLAINS,
} from './bosses';
import { CHARACTERS, CharacterId } from './characters';
import { afterDraw, canCreateWebGL } from './three/glUtils';
import { ThreeWorldRenderer } from './three/ThreeWorldRenderer';
import {
  BOARDING_DURATION,
  type BoardingState,
  createInactiveBoardingState,
  getBoardingStyle,
  getStandingHeroWorldX,
} from './characterIdle';
import {
  CRASH_SKIP_READY_TIME,
  CrashSequenceState,
  createCrashSequence,
  createInactiveCrashState,
  getCrashProgress,
  getCrashRemainingSeconds,
  stepCrashSequence,
} from './crash';
import { MAPS, POWER_META, VEHICLES } from './data';
import { getTerrainHeight, sampleTerrain } from './terrain';
import { createInitialPhysicsState, FIXED_DT, stepVehiclePhysics } from './physics';
import {
  calculateRunXp,
  computeEffectiveStats,
  countClaimableChallenges,
  getLevelFromXp,
  getUnlockedPerks,
  getXpProgress,
  persistSave,
} from './progression';
import { CameraState, GameRenderer, ParticleSystem } from './renderer';
import {
  CHUNK_SIZE,
  generateBoostPadsForChunk,
  generateObstaclesForChunk,
  generatePickupsForChunk,
  generatePropsForChunk,
  generateSpringPadsForChunk,
} from './terrain';
import {
  BoostPad,
  GameEvent,
  GameMode,
  HudSnapshot,
  InputState,
  LaserBeamVfx,
  LightningBoltVfx,
  MapId,
  Obstacle,
  PhysicsState,
  PickupItem,
  PowerType,
  Projectile,
  RivalRacerState,
  RunSnapshot,
  SaveData,
  ScenicProp,
  ShockwaveVfx,
  SpringPad,
  VehicleId,
} from './types';
import {
  createInitialZombieState,
  damageZombie,
  getChasingZombieBehind,
  spawnZombie,
  stepZombieHorde,
  type ZombieModeState,
} from './zombies';

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onRunEnd: (snapshot: RunSnapshot, updatedSave: SaveData) => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new GameRenderer();
  private particles = new ParticleSystem();
  public sound = new SoundEngine();
  private callbacks: EngineCallbacks;

  private save: SaveData;
  private mode: 'title' | 'playing' | 'paused' | 'gameover' = 'title';
  private vehicleId: VehicleId;
  private mapId: MapId;
  private selectedPower: PowerType;
  private selectedCharacter: CharacterId;
  private activePowerSlot: 'vehicle' | 'character';
  private physics: PhysicsState;
  private input: InputState = { gas: false, brake: false, nitro: false, fire: false };

  private pickups: PickupItem[] = [];
  private props: ScenicProp[] = [];
  private obstacles: Obstacle[] = [];
  private projectiles: Projectile[] = [];
  private boostPads: BoostPad[] = [];
  private springPads: SpringPad[] = [];
  private laserVfx: LaserBeamVfx = { active: false, x1: 0, y1: 0, x2: 0, y2: 0, timer: 0, maxTimer: 0.24, color: '#fb7185' };
  private shockwaveVfx: ShockwaveVfx = { active: false, x: 0, y: 0, radius: 0, maxRadius: 13.5, timer: 0, maxTimer: 0.42 };
  private lightningBolts: LightningBoltVfx[] = [];
  private loadedChunks = new Set<number>();

  private camera: CameraState = { x: 0, y: 2, zoom: 28, shakeX: 0, shakeY: 0 };
  private rafId: number | null = null;
  private lastFrameTime = 0;
  private accumulator = 0;
  private worldTime = 0;
  private lastHudEmit = 0;
  private pendingEvents: GameEvent[] = [];
  private runFinalized = false;
  private endDelayTimer = 0;
  private dustEmitTimer = 0;
  private exhaustEmitTimer = 0;
  private smoothedFps = 60;
  private lastRenderTime = 0;
  private crash: CrashSequenceState = createInactiveCrashState();
  private boarding: BoardingState = createInactiveBoardingState();
  private boss: BossBattleState = createInitialBossState();
  private bossWeaponHitCooldown = 0;
  private gameMode: GameMode = 'race';
  private zombieState: ZombieModeState = createInitialZombieState(false);
  private dizzySoundPlayed = false;
  private rivalTarget: RivalRacerState | null = null;
  private rivalSmooth: RivalRacerState | null = null;

  private calloutText = '';
  private calloutSub = '';
  private calloutColor = '#fde047';
  private calloutKey = 0;
  private calloutTimer = 0;

  private width = 1280;
  private height = 720;
  private resizeObserver: ResizeObserver | null = null;
  private threeMount: HTMLElement | null = null;
  private threeRenderer: ThreeWorldRenderer | null = null;
  private softwareTimerIds = new Set<number>();
  private readonly activeParticles3D: Array<{ x: number; y: number; size: number; color: string; alpha: number; life: number; maxLife: number }> = [];
  private destroyed = false;

  constructor(
    canvas: HTMLCanvasElement,
    save: SaveData,
    callbacks: EngineCallbacks,
    threeMount?: HTMLElement | null
  ) {
    this.canvas = canvas;
    this.threeMount = threeMount ?? null;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Could not initialize 2D canvas context');
    this.ctx = context;
    this.save = save;
    this.callbacks = callbacks;
    this.vehicleId = save.selectedVehicle;
    this.mapId = save.selectedMap;
    this.selectedPower = save.selectedPower;
    this.selectedCharacter = save.selectedCharacter ?? 'classic';
    this.activePowerSlot = CHARACTERS[this.selectedCharacter]?.hasPower
      ? (save.activePowerSlot ?? 'character')
      : 'vehicle';
    this.sound.setMuted(save.muted);
    this.sound.setVolume(save.settings?.sfxVolume ?? 0.85);

    this.physics = createInitialPhysicsState(
      this.vehicleId, this.mapId,
      save.vehicles[this.vehicleId].upgrades, save.vehicles[this.vehicleId].xp
    );

    this.resize();
    this.syncRendererMode();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.canvas);
    this.ensureChunksAround(0);
    this.resetCameraImmediate();
    this.render();
  }

  private syncRendererMode(): void {
    const mode = this.save.settings?.rendererMode ?? '2d';
    const wants3D = mode !== '2d';
    if (wants3D && this.threeMount && canCreateWebGL()) {
      if (!this.threeRenderer) {
        try {
          this.threeRenderer = new ThreeWorldRenderer(this.threeMount, this.width, this.height);
        } catch {
          this.threeRenderer = null;
        }
      }
    }
    const using3D = Boolean(wants3D && this.threeRenderer && this.threeMount);
    if (this.threeMount) {
      this.threeMount.style.display = using3D ? 'block' : 'none';
    }
    this.canvas.style.opacity = using3D ? '0' : '1';
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    const nowInit = performance.now();
    this.lastFrameTime = nowInit;
    this.lastRenderTime = nowInit;
    const tick = (now: number) => {
      const targetFps = this.save.settings?.targetFps ?? 60;
      // 30 => ~33.33ms, 60 => ~16.67ms, 120 => native full refresh (capped ~8.33ms)
      const minIntervalMs = targetFps === 30 ? 33.33 : targetFps === 60 ? 16.67 : 0;
      const elapsedSinceRender = now - this.lastRenderTime;
      if (minIntervalMs > 0 && elapsedSinceRender < minIntervalMs - 1.5) {
        this.rafId = requestAnimationFrame(tick);
        return;
      }

      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      this.lastRenderTime = now;
      if (rawDt > 0.001) {
        const instFps = Math.min(240, 1 / rawDt);
        this.smoothedFps = this.smoothedFps * 0.9 + instFps * 0.1;
      }
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      this.update(dt, now);
      this.render();
      if (this.isUsing3D() && this.threeRenderer?.isSoftwareGl) {
        afterDraw(
          this.threeRenderer.renderer,
          () => {
            if (!this.destroyed) this.rafId = requestAnimationFrame(tick);
          },
          (id) => this.softwareTimerIds.add(id)
        );
        this.rafId = null;
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private isUsing3D(): boolean {
    return Boolean((this.save.settings?.rendererMode ?? '2d') !== '2d' && this.threeRenderer && this.threeMount);
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.softwareTimerIds.forEach((id) => clearTimeout(id));
    this.softwareTimerIds.clear();
    this.threeRenderer?.dispose();
    this.threeRenderer = null;
    this.resizeObserver?.disconnect();
    this.sound.updateEngine(0, false, false);
  }

  public resize(): void {
    const baseDpr = window.devicePixelRatio || 1;
    const dlss = this.save?.settings?.dlssMobile ?? 'ultra_quality';
    const dpr =
      dlss === 'off'
        ? Math.min(2, baseDpr)
        : dlss === 'ultra_quality'
        ? Math.min(1.75, Math.max(0.85, baseDpr * 0.96))
        : dlss === 'balanced'
        ? Math.min(1.35, Math.max(0.75, baseDpr * 0.8))
        : Math.min(1.0, Math.max(0.6, baseDpr * 0.65));
    const cw = this.canvas.clientWidth || this.canvas.parentElement?.clientWidth || window.innerWidth;
    const ch = this.canvas.clientHeight || this.canvas.parentElement?.clientHeight || window.innerHeight;
    const w = Math.max(320, Math.round(cw));
    const h = Math.max(240, Math.round(ch));
    this.width = w;
    this.height = h;
    const tw = Math.round(w * dpr);
    const th = Math.round(h * dpr);
    if (this.canvas.width !== tw || this.canvas.height !== th) {
      this.canvas.width = tw;
      this.canvas.height = th;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'high';
    this.threeRenderer?.resize(w, h);
  }

  public updateSave(save: SaveData): void {
    const prevDlss = this.save.settings?.dlssMobile;
    this.save = save;
    this.selectedPower = save.selectedPower;
    this.selectedCharacter = save.selectedCharacter ?? 'classic';
    this.activePowerSlot = CHARACTERS[this.selectedCharacter]?.hasPower
      ? (save.activePowerSlot ?? 'character')
      : 'vehicle';
    this.sound.setMuted(save.muted);
    this.sound.setVolume(save.settings?.sfxVolume ?? 0.85);
    if (prevDlss !== save.settings?.dlssMobile) {
      this.resize();
    }
    this.syncRendererMode();
    if (this.mode === 'title') {
      const changed = this.vehicleId !== save.selectedVehicle || this.mapId !== save.selectedMap;
      this.vehicleId = save.selectedVehicle;
      this.mapId = save.selectedMap;
      if (changed) this.resetWorld();
    }
  }

  public setSelectedPower(power: PowerType): void {
    this.selectedPower = power;
    this.activePowerSlot = 'vehicle';
    this.emitHud(true);
  }

  public setSelectedCharacter(characterId: CharacterId): void {
    this.selectedCharacter = characterId;
    if (!CHARACTERS[characterId]?.hasPower) {
      this.activePowerSlot = 'vehicle';
    }
    this.emitHud(true);
  }

  public setActivePowerSlot(slot: 'vehicle' | 'character'): void {
    if (slot === 'character' && !CHARACTERS[this.selectedCharacter]?.hasPower) {
      this.activePowerSlot = 'vehicle';
    } else {
      this.activePowerSlot = slot;
    }
    this.emitHud(true);
  }

  public setRival(rival: RivalRacerState | null): void {
    this.rivalTarget = rival;
    if (!rival) {
      this.rivalSmooth = null;
      return;
    }
    if (!this.rivalSmooth || this.rivalSmooth.name !== rival.name) {
      this.rivalSmooth = { ...rival };
    } else {
      this.rivalSmooth.vehicleId = rival.vehicleId;
      this.rivalSmooth.characterId = rival.characterId;
      this.rivalSmooth.speedKmh = rival.speedKmh;
      this.rivalSmooth.status = rival.status;
    }
  }

  public getRacerTelemetry(): {
    distance: number;
    y: number;
    angle: number;
    speedKmh: number;
    status: 'racing' | 'crashed';
  } {
    return {
      distance: Math.max(0, this.physics.x),
      y: this.physics.y,
      angle: this.physics.angle,
      speedKmh: this.physics.speedKmh,
      status: this.physics.crashed ? 'crashed' : 'racing',
    };
  }

  public setMode(mode: 'title' | 'playing' | 'paused' | 'gameover'): void {
    this.mode = mode;
    if (mode !== 'playing') this.sound.updateEngine(0, false, false);
    if (mode === 'title') {
      this.clearInput();
      this.resetWorld();
    }
  }

  public setGameMode(mode: GameMode): void {
    this.gameMode = mode;
    this.emitHud(true);
  }

  public startRun(mapOverride?: MapId, skipBoarding = false, modeOverride?: GameMode): void {
    if (modeOverride) this.gameMode = modeOverride;
    const cameFromTitle = this.mode === 'title';
    this.sound.unlock();
    this.vehicleId = this.save.selectedVehicle;
    this.mapId = mapOverride ?? this.save.selectedMap;
    this.selectedPower = this.save.selectedPower;
    this.selectedCharacter = this.save.selectedCharacter ?? 'classic';
    this.activePowerSlot = CHARACTERS[this.selectedCharacter]?.hasPower
      ? (this.save.activePowerSlot ?? 'character')
      : 'vehicle';
    this.clearInput();
    this.resetWorld();
    if (cameFromTitle && !skipBoarding) {
      const vehicle = VEHICLES[this.vehicleId];
      const startX = getStandingHeroWorldX(this.physics.x, vehicle.chassisWidth);
      const startY = getTerrainHeight(this.mapId, startX);
      this.boarding = {
        active: true,
        elapsed: 0,
        duration: BOARDING_DURATION,
        startX,
        startY,
        style: getBoardingStyle(this.selectedCharacter),
        landedBurstDone: false,
      };
      // Keep the close-up hero + car camera right at t=0 of boarding so the zoom-out feels cinematic!
      const minSide = Math.min(this.width, this.height);
      const closeZoom = Math.min(44, Math.max(22, minSide / 12.6));
      this.camera.x = (startX + this.physics.x) * 0.5 + 0.35;
      this.camera.y = Math.max(startY, this.physics.y) + 0.82;
      this.camera.zoom = closeZoom;
    } else {
      this.boarding = createInactiveBoardingState();
    }
    this.mode = 'playing';
    this.runFinalized = false;
    this.endDelayTimer = 0;
    this.emitHud(true);
  }

  public setInput(partial: Partial<InputState>): void {
    if (partial.gas !== undefined) this.input.gas = partial.gas;
    if (partial.brake !== undefined) this.input.brake = partial.brake;
    if (partial.nitro !== undefined) this.input.nitro = partial.nitro;
    if (partial.fire !== undefined) this.input.fire = partial.fire;
    if (partial.left !== undefined) this.input.left = partial.left;
    if (partial.right !== undefined) this.input.right = partial.right;
    if (partial.jump !== undefined) this.input.jump = partial.jump;
  }

  public clearInput(): void {
    this.input.gas = false;
    this.input.brake = false;
    this.input.nitro = false;
    this.input.fire = false;
    this.input.left = false;
    this.input.right = false;
    this.input.jump = false;
  }

  public skipCrashSequence(): void {
    if (this.crash.active && !this.runFinalized && this.crash.elapsed >= CRASH_SKIP_READY_TIME) {
      this.crash.elapsed = this.crash.duration;
      this.runFinalized = true;
      this.finalizeRun();
    }
  }

  public endRunNow(): void {
    if (this.runFinalized) return;
    this.crash.active = false;
    this.physics.crashed = true;
    this.physics.failReason = 'manual';
    this.runFinalized = true;
    this.clearInput();
    this.finalizeRun();
  }

  private resetWorld(): void {
    this.particles.clear();
    this.pickups = [];
    this.props = [];
    this.obstacles = [];
    this.projectiles = [];
    this.boostPads = [];
    this.springPads = [];
    this.laserVfx.active = false;
    this.shockwaveVfx.active = false;
    this.lightningBolts = [];
    this.loadedChunks.clear();
    this.pendingEvents = [];
    this.calloutText = '';
    this.calloutTimer = 0;
    this.crash = createInactiveCrashState();
    this.boarding = createInactiveBoardingState();
    this.boss = createInitialBossState();
    this.bossWeaponHitCooldown = 0;
    this.zombieState = createInitialZombieState(this.gameMode === 'zombies');
    if (this.zombieState.active) {
      // Seed an opening chasing zombie pack behind the car so Zombies mode hits hard immediately
      const z1X = -9.5;
      const z2X = -15.0;
      spawnZombie(this.zombieState, 'walker', z1X, getTerrainHeight(this.mapId, z1X), true);
      spawnZombie(this.zombieState, 'runner', z2X, getTerrainHeight(this.mapId, z2X), true);
      this.zombieState.spawnTimer = 1.6;
    }
    this.dizzySoundPlayed = false;

    const vp = this.save.vehicles[this.vehicleId];
    this.physics = createInitialPhysicsState(this.vehicleId, this.mapId, vp.upgrades, vp.xp);
    this.ensureChunksAround(0);
    this.resetCameraImmediate();
  }

  private resetCameraImmediate(): void {
    const vehicle = VEHICLES[this.vehicleId];
    const minSide = Math.min(this.width, this.height);
    if (this.mode === 'title') {
      const heroX = getStandingHeroWorldX(this.physics.x, vehicle.chassisWidth);
      const heroY = getTerrainHeight(this.mapId, heroX);
      const closeZoom = Math.min(44, Math.max(22, minSide / 12.6));
      this.camera.x = (heroX + this.physics.x) * 0.5 + 0.35;
      this.camera.y = Math.max(heroY, this.physics.y) + 0.82;
      this.camera.zoom = closeZoom;
    } else {
      const baseZoom = Math.min(34, Math.max(19, minSide / 19));
      this.camera.x = this.physics.x + 4.2;
      this.camera.y = this.physics.y + 0.6;
      this.camera.zoom = baseZoom;
    }
    this.camera.shakeX = 0;
    this.camera.shakeY = 0;
    this.camera.tilt = 0;
    this.camera.letterbox = 0;
  }

  private ensureChunksAround(x: number): void {
    const center = Math.floor(x / CHUNK_SIZE);
    for (let c = Math.max(-1, center - 1); c <= center + 3; c++) {
      if (this.loadedChunks.has(c)) continue;
      this.loadedChunks.add(c);
      this.pickups.push(...generatePickupsForChunk(this.mapId, c));
      this.props.push(...generatePropsForChunk(this.mapId, c));
      this.obstacles.push(...generateObstaclesForChunk(this.mapId, c));
      this.boostPads.push(...generateBoostPadsForChunk(this.mapId, c));
      this.springPads.push(...generateSpringPadsForChunk(this.mapId, c));
    }
    const minX = x - 110;
    if (this.pickups.length > 260) this.pickups = this.pickups.filter((p) => p.x >= minX && !p.collected);
    if (this.props.length > 220) this.props = this.props.filter((p) => p.x >= minX);
    if (this.obstacles.length > 90) this.obstacles = this.obstacles.filter((o) => o.x >= minX && (o.alive || o.koTimer > 0));
    if (this.boostPads.length > 30) this.boostPads = this.boostPads.filter((b) => b.x >= minX);
    if (this.springPads.length > 30) this.springPads = this.springPads.filter((s) => s.x >= minX);
  }

  private update(dt: number, now: number): void {
    this.worldTime += dt;
    if (this.mode === 'paused') return;

    const vp = this.save.vehicles[this.vehicleId];
    const vehicle = VEHICLES[this.vehicleId];
    const map = MAPS[this.mapId];
    const stats = computeEffectiveStats(vehicle, vp.upgrades, vp.xp);

    if (this.mode === 'title') {
      this.accumulator += dt;
      while (this.accumulator >= FIXED_DT) {
        this.accumulator -= FIXED_DT;
        stepVehiclePhysics(this.physics, { gas: false, brake: false, nitro: false, fire: false }, this.vehicleId, this.mapId, stats, [], FIXED_DT, []);
      }
      this.exhaustEmitTimer += dt;
      if (this.exhaustEmitTimer > 0.24) {
        this.exhaustEmitTimer = 0;
        this.particles.spawn({
          x: this.physics.x - vehicle.chassisWidth * 0.52,
          y: this.physics.y + 0.12,
          vx: -1.1 - Math.random() * 0.8, vy: 0.7 + Math.random() * 0.5,
          life: 0.75, size: 0.14, sizeEnd: 0.55, color: 'rgba(241,245,249,0.75)', alpha: 0.45,
        });
        // Subtle ambient power sparkles around the standing hero outside the car
        const heroDef = CHARACTERS[this.selectedCharacter] ?? CHARACTERS.classic;
        if (heroDef.hasPower) {
          const heroX = getStandingHeroWorldX(this.physics.x, vehicle.chassisWidth);
          const heroY = getTerrainHeight(this.mapId, heroX);
          this.particles.spawn({
            x: heroX + (Math.random() - 0.5) * 1.1,
            y: heroY + 0.35 + Math.random() * 1.35,
            vx: (Math.random() - 0.5) * 0.7,
            vy: 0.7 + Math.random() * 0.9,
            life: 0.65,
            size: 0.11,
            sizeEnd: 0.02,
            color: heroDef.powerColor,
            alpha: 0.85,
            kind: 'spark',
            gravityScale: -0.1,
          });
        }
      }
      this.particles.update(dt, map.gravity);
      this.updateCamera(dt, true);
      return;
    }

    // Hero boarding sequence right after tapping Race Now (runs cleanly inside 'playing')
    if (this.boarding.active) {
      const accel = this.input.gas || this.input.nitro || this.input.fire ? 1.85 : 1.0;
      this.boarding.elapsed += dt * accel;
      this.accumulator += dt;
      while (this.accumulator >= FIXED_DT) {
        this.accumulator -= FIXED_DT;
        stepVehiclePhysics(this.physics, { gas: false, brake: false, nitro: false, fire: false }, this.vehicleId, this.mapId, stats, [], FIXED_DT, []);
      }
      this.particles.update(dt, map.gravity);
      this.updateCamera(dt, false);
      if (this.boarding.elapsed >= this.boarding.duration) {
        this.boarding.active = false;
        this.boarding.landedBurstDone = true;
        // Suspension dip + hero seat-in burst + engine roar!
        this.physics.vy -= 1.45;
        this.physics.shakeTrauma = Math.max(this.physics.shakeTrauma, 0.28);
        const heroDef = CHARACTERS[this.selectedCharacter] ?? CHARACTERS.classic;
        for (let i = 0; i < 10; i++) {
          const ang = (Math.PI * 2 * i) / 10;
          this.particles.spawn({
            x: this.physics.x + vehicle.driverOffsetX,
            y: this.physics.y + vehicle.driverOffsetY,
            vx: Math.cos(ang) * (1.8 + Math.random() * 1.4),
            vy: Math.sin(ang) * 1.4 + 1.0,
            life: 0.42,
            size: 0.14,
            sizeEnd: 0.02,
            color: heroDef.hasPower ? heroDef.powerColor : '#fde047',
            alpha: 0.9,
            kind: 'spark',
            gravityScale: 0.4,
          });
        }
        this.sound.playLand(0.65);
        // Play realistic engine-start ignition sound right when the hero sits on the driving seat!
        this.sound.playCarStartIgnition();
        if (heroDef.hasPower && this.boarding.style !== 'jump') {
          this.sound.playNitroBurst();
        }
      }
      return;
    }

    this.accumulator += dt;
    this.pendingEvents.length = 0;
    const combat = {
      obstacles: this.obstacles,
      projectiles: this.projectiles,
      boostPads: this.boostPads,
      springPads: this.springPads,
      laserVfx: this.laserVfx,
      shockwaveVfx: this.shockwaveVfx,
      lightningBolts: this.lightningBolts,
      selectedPower: this.selectedPower,
      selectedCharacter: this.selectedCharacter,
      activePowerSlot: this.activePowerSlot,
    };

    const autoFireReady =
      Boolean(this.save.settings?.autoFire) &&
      !this.physics.crashed &&
      this.obstacles.some((o) => o.alive && o.x > this.physics.x + 1.5 && o.x - this.physics.x < 24 && Math.abs(o.y - this.physics.y) < 4.5);

    const frameInput: InputState = autoFireReady ? { ...this.input, fire: true } : this.input;

    // During car-destroy, Phase 2 on-foot, cinematic finisher, or 3s magic car repair, boss mode drives the action!
    const freezeVehicle =
      this.boss.phase === 'car_destroy_fx' ||
      this.boss.phase === 'phase2_onfoot' ||
      this.boss.phase === 'finisher_cine' ||
      this.boss.phase === 'car_repair_cine';

    if (!freezeVehicle) {
      while (this.accumulator >= FIXED_DT) {
        this.accumulator -= FIXED_DT;
        stepVehiclePhysics(
          this.physics, frameInput, this.vehicleId, this.mapId,
          stats, this.pickups, FIXED_DT, this.pendingEvents, combat
        );
      }
      this.ensureChunksAround(this.physics.x);
      this.processEvents(this.pendingEvents);
      this.emitDrivingParticles(dt, vehicle, map);
    } else {
      this.accumulator = 0;
      this.physics.shakeTrauma = Math.max(0, this.physics.shakeTrauma - dt * 2.8);
      this.sound.updateEngine(0, false, false);
    }

    this.stepBossEncounter(dt, stats, map);
    this.stepZombieMode(dt, stats);
    this.particles.update(dt, map.gravity);
    if (this.rivalTarget && this.rivalSmooth) {
      const k = Math.min(1, dt * 6.5);
      this.rivalSmooth.distance += (this.rivalTarget.distance - this.rivalSmooth.distance) * k;
      this.rivalSmooth.y += (this.rivalTarget.y - this.rivalSmooth.y) * k;
      this.rivalSmooth.angle += (this.rivalTarget.angle - this.rivalSmooth.angle) * k;
      this.rivalSmooth.speedKmh = this.rivalTarget.speedKmh;
      this.rivalSmooth.status = this.rivalTarget.status;
    }
    this.updateCamera(dt, false);

    const pitchScale = vehicle.id === 'baja_truck' ? 0.78 : vehicle.id === 'dune_crawler' || vehicle.id === 'mecha_rig' ? 0.7 : vehicle.id === 'lunar_rover' || vehicle.id === 'drift_ev' || vehicle.id === 'cyber_gt' ? 1.28 : 1.0;
    this.sound.updateEngine(
      this.physics.rpm,
      this.mode === 'playing' && !this.physics.crashed && this.physics.fuel > 0,
      this.physics.nitroActive || this.physics.boostPadTimer > 0,
      pitchScale
    );

    if (this.calloutTimer > 0) {
      this.calloutTimer = Math.max(0, this.calloutTimer - dt);
      if (this.calloutTimer === 0) this.calloutText = '';
    }

    if (this.physics.crashed && !this.runFinalized) {
      const wantsCinematic =
        this.physics.failReason === 'crash' && (this.save.settings?.crashCinematic ?? true);

      if (wantsCinematic) {
        const activeChar = CHARACTERS[this.selectedCharacter] ?? CHARACTERS.classic;
        if (!this.crash.active) {
          this.crash = createCrashSequence(this.physics, vehicle, this.mapId, activeChar);
          this.dizzySoundPlayed = false;
          this.sound.updateEngine(0, false, false);
          this.sound.playExplosion(false);
          this.particles.burstCrashBlast(this.crash.originX, this.crash.originY, false, {
            theme: this.crash.blastTheme,
            primary: this.crash.blastPrimary,
            secondaryColor: this.crash.blastSecondary,
            hasPower: this.crash.blastHasPower,
          });
          this.physics.shakeTrauma = 1.0;
          this.triggerCallout(
            this.crash.blastLabel,
            this.crash.blastHasPower ? `${activeChar.name} Crash Blast` : 'Vehicle Wrecked',
            this.crash.blastHasPower ? this.crash.blastPrimary : '#fb923c',
            1.4
          );
          this.emitHud(true);
        }

        const cEvents = stepCrashSequence(this.crash, dt, this.mapId, map.gravity);
        if (cEvents.blastStage === 'secondary') {
          this.triggerCallout('INJURED!', 'Driver Down', '#f87171', 1.6);
        }
        if (cEvents.tyreBounce) {
          this.sound.playTyreBounce();
          for (let ti = 0; ti < this.crash.tyres.length; ti++) {
            const tyre = this.crash.tyres[ti];
            if (tyre.detached) {
              this.particles.spawn({
                x: tyre.x, y: tyre.y - tyre.radius * 0.6,
                vx: (Math.random() - 0.5) * 4.5, vy: 1.8 + Math.random() * 2.5,
                life: 0.35, size: 0.14, sizeEnd: 0.02, color: '#fde047', kind: 'spark', gravityScale: 0.7,
              });
            }
          }
        }
        if (cEvents.driverHitGround && !this.dizzySoundPlayed) {
          this.dizzySoundPlayed = true;
          this.sound.playDizzyStars();
          for (let k = 0; k < 8; k++) {
            this.particles.spawn({
              x: this.crash.driver.x + (Math.random() - 0.5) * 0.9,
              y: this.crash.driver.y - 0.15,
              vx: (Math.random() - 0.5) * 4.2,
              vy: 1.2 + Math.random() * 2.2,
              life: 0.45,
              size: 0.24,
              sizeEnd: 0.06,
              color: map.dustColor,
              alpha: 0.82,
              gravityScale: 0.4,
            });
          }
        }

        // Continuous rising smoke & flickering fire sparks from wrecked car
        this.crash.smokeAccum += dt;
        if (this.crash.smokeAccum >= 0.085) {
          this.crash.smokeAccum = 0;
          this.particles.spawn({
            x: this.physics.x + (Math.random() - 0.5) * 1.1,
            y: this.physics.y + 0.55,
            vx: -0.6 + (Math.random() - 0.5) * 0.9,
            vy: 1.8 + Math.random() * 1.4,
            life: 1.05,
            size: 0.34,
            sizeEnd: 1.18,
            color: Math.random() < 0.35 ? '#475569' : '#1f2937',
            alpha: 0.65,
            gravityScale: -0.06,
          });
        }
        this.crash.flameAccum += dt;
        if (this.crash.flameAccum >= 0.07) {
          this.crash.flameAccum = 0;
          const useThemed = this.crash.blastHasPower;
          this.particles.spawn({
            x: this.physics.x + 0.6 + (Math.random() - 0.5) * 0.4,
            y: this.physics.y + 0.35,
            vx: (Math.random() - 0.5) * 1.8,
            vy: 2.0 + Math.random() * 2.2,
            life: 0.34,
            size: 0.22,
            sizeEnd: 0.03,
            color: useThemed
              ? Math.random() < 0.5
                ? this.crash.blastPrimary
                : this.crash.blastSecondary
              : Math.random() < 0.5
              ? '#f97316'
              : '#fde047',
            alpha: 0.9,
            gravityScale: -0.1,
          });
        }

        if (cEvents.finished) {
          this.runFinalized = true;
          this.finalizeRun();
        }
      } else {
        this.endDelayTimer += dt;
        if (this.endDelayTimer >= 0.58) {
          this.runFinalized = true;
          this.finalizeRun();
        }
      }
    }

    if (now - this.lastHudEmit >= 65) {
      this.emitHud(false);
      this.lastHudEmit = now;
    }
  }

  private processEvents(events: GameEvent[]): void {
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      switch (e.type) {
        case 'coin':
          this.sound.playCoin();
          if (e.x !== undefined && e.y !== undefined) {
            this.particles.burstCoins(e.x, e.y);
            this.particles.spawnText(e.x, e.y + 0.6, `+${e.value ?? 10}`, '#fde047', 0.92);
          }
          break;
        case 'energy':
          this.sound.playCoin();
          if (e.x !== undefined && e.y !== undefined) {
            this.particles.spawnText(e.x, e.y + 0.7, `+${e.value ?? 38} ENERGY`, '#38bdf8', 0.95);
          }
          break;
        case 'fuel':
          this.sound.playFuel();
          if (e.x !== undefined && e.y !== undefined) {
            this.particles.burstFuel(e.x, e.y);
            this.particles.spawnText(e.x, e.y + 0.8, 'FUEL FULL!', '#4ade80', 1.15);
          }
          this.triggerCallout('FUEL FULL', 'Tank topped up', '#4ade80', 1.1);
          break;
        case 'weapon_laser':
          this.sound.playLaser();
          if ((e.value ?? 0) >= 2) this.triggerCallout(`LASER PIERCE x${e.value}!`, 'Beam penetration!', '#fb7185', 1.3);
          break;
        case 'weapon_fire':
          this.sound.playFireball();
          break;
        case 'weapon_plasma':
          this.sound.playPlasma();
          break;
        case 'weapon_nova':
          this.sound.playNova();
          this.particles.burstConfetti(this.physics.x, this.physics.y, 18);
          if ((e.value ?? 0) >= 1) this.triggerCallout(`NOVA BLAST x${e.value}!`, 'Shockwave cleared!', '#c084fc', 1.4);
          break;
        case 'character_power': {
          const ch = CHARACTERS[this.selectedCharacter] ?? CHARACTERS.classic;
          const m = ch.powerMode;
          if (
            m === 'optic_beam' ||
            m === 'elastic_punch' ||
            m === 'flora_whip' ||
            m === 'heat_vision' ||
            m === 'lasso_of_truth' ||
            m === 'repulsor_beam' ||
            m === 'photon_blast' ||
            m === 'mind_beam'
          ) {
            this.sound.playLaser();
          } else if (
            m === 'thor_thunder' ||
            m === 'tempest_bolt' ||
            m === 'hulk_smash' ||
            m === 'clobber_slam' ||
            m === 'doom_magic' ||
            m === 'force_field' ||
            m === 'magnetic_surge' ||
            m === 'energy_drain' ||
            m === 'empathy_pulse' ||
            m === 'water_blocks' ||
            m === 'speed_force' ||
            m === 'kinetic_pulse' ||
            m === 'infinity_surge'
          ) {
            this.sound.playNova();
          } else if (
            m === 'supernova_flame' ||
            m === 'trick_arrow' ||
            m === 'cluster_cannon' ||
            m === 'phoenix_force' ||
            m === 'chaos_magic' ||
            m === 'tactical_barrage'
          ) {
            this.sound.playFireball();
          } else if (m === 'classic_boost') {
            this.sound.playBoostPad();
          } else {
            this.sound.playPlasma();
          }
          if (e.x !== undefined && e.y !== undefined) {
            this.particles.spawn({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.34, size: 0.4, sizeEnd: 2.2, color: ch.powerColor, alpha: 0.85, kind: 'ring' });
          }
          if ((e.value ?? 0) >= 2) {
            this.triggerCallout(`${ch.powerShort.toUpperCase()} x${e.value}!`, ch.name, ch.powerColor, 1.3);
          }
          break;
        }
        case 'enemy_hit':
          if (e.x !== undefined && e.y !== undefined) {
            this.particles.spawn({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 4, vy: 2, life: 0.25, size: 0.25, sizeEnd: 0.02, color: '#fde047', kind: 'spark' });
          }
          break;
        case 'enemy_kill': {
          this.sound.playEnemyKill();
          const isProp = e.kind === 'crate' || e.kind === 'barrel';
          const color = e.kind === 'slime' ? '#84cc16' : e.kind === 'yeti' ? '#38bdf8' : e.kind === 'lava_imp' || e.kind === 'barrel' ? '#f97316' : e.kind === 'crate' ? '#d97706' : '#f43f5e';
          if (e.x !== undefined && e.y !== undefined) {
            this.particles.burstEnemyKO(e.x, e.y, color, isProp);
            this.particles.spawnText(e.x, e.y + 0.9, `${e.label ?? 'KO!'} +${e.value ?? 50}`, color, 1.15);
          }
          break;
        }
        case 'boost_pad':
          this.sound.playBoostPad();
          this.triggerCallout('TURBO PAD!', 'Speed surge!', '#38bdf8', 1.0);
          break;
        case 'spring_pad':
          this.sound.playSpringBounce();
          if (e.x !== undefined && e.y !== undefined) {
            this.particles.burstConfetti(e.x, e.y, 12);
          }
          this.triggerCallout('MEGA LAUNCH!', 'Catch huge air!', '#facc15', 1.15);
          break;
        case 'magnet':
          this.sound.playPowerup();
          if (e.x !== undefined && e.y !== undefined) {
            this.particles.burstCoins(e.x, e.y);
          }
          this.triggerCallout('COIN MAGNET', 'Pulling nearby coins (8s)', '#22d3ee', 1.25);
          break;
        case 'shield':
          this.sound.playPowerup();
          if (e.x !== undefined && e.y !== undefined) {
            this.particles.spawn({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.45, size: 0.6, sizeEnd: 3.4, color: '#38bdf8', alpha: 0.9, kind: 'ring' });
          }
          this.triggerCallout('ENERGY SHIELD', 'Smash monsters free (10s)', '#60a5fa', 1.3);
          break;
        case 'flip':
          this.sound.playFlip();
          this.particles.burstConfetti(this.physics.x, this.physics.y + 1, 18);
          this.triggerCallout(e.label ?? 'FLIP!', `+${e.value ?? 1000} COINS`, '#fde047', 1.6);
          break;
        case 'airtime':
          this.sound.playCoin();
          this.triggerCallout(e.label ?? 'AIRTIME!', `+${e.value ?? 200} COINS`, '#38bdf8', 1.3);
          break;
        case 'wheelie':
          this.sound.playCoin();
          this.triggerCallout('WHEELIE!', `+${e.value ?? 250} COINS`, '#fb923c', 1.2);
          break;
        case 'milestone':
          this.sound.playFlip();
          this.particles.burstConfetti(this.physics.x, this.physics.y + 2, 20);
          this.triggerCallout(e.label ?? 'MILESTONE', `+${e.value ?? 120} COINS`, '#a78bfa', 1.5);
          break;
        case 'land':
          if ((e.intensity ?? 0) > 0.25) {
            this.sound.playLand(e.intensity ?? 0.5);
            const map = MAPS[this.mapId];
            for (let k = 0; k < 8; k++) {
              this.particles.spawn({
                x: (e.x ?? this.physics.x) + (Math.random() - 0.5) * 2.2,
                y: (e.y ?? this.physics.y) + 0.1,
                vx: (Math.random() - 0.5) * 5.5, vy: 1.4 + Math.random() * 3.5,
                life: 0.4 + Math.random() * 0.25, size: 0.22 + Math.random() * 0.18,
                sizeEnd: 0.04, color: map.dustColor, alpha: 0.78, gravityScale: 0.55,
              });
            }
          }
          break;
        case 'nitro_start':
          this.sound.playNitroBurst();
          break;
        case 'hurt':
          this.sound.playLand(0.95);
          for (let k = 0; k < 10; k++) {
            this.particles.spawn({
              x: e.x ?? this.physics.head.x, y: e.y ?? this.physics.head.y,
              vx: (Math.random() - 0.5) * 6, vy: 2 + Math.random() * 4,
              life: 0.4, size: 0.14, sizeEnd: 0.02, color: '#fb923c', gravityScale: 0.6, kind: 'spark',
            });
          }
          break;
        case 'crash':
          // When cinematic blast is enabled, explosion SFX/VFX trigger from createCrashSequence
          if (!(this.save.settings?.crashCinematic ?? true)) {
            this.sound.playCrash();
            for (let k = 0; k < 24; k++) {
              this.particles.spawn({
                x: e.x ?? this.physics.head.x, y: e.y ?? this.physics.head.y,
                vx: (Math.random() - 0.5) * 9, vy: 2 + Math.random() * 6,
                life: 0.6 + Math.random() * 0.35, size: 0.18, sizeEnd: 0.02,
                color: k % 2 === 0 ? '#ef4444' : '#fde047', gravityScale: 0.7, kind: 'spark',
              });
            }
          }
          break;
        case 'out_of_fuel':
          this.triggerCallout('OUT OF FUEL', 'Finishing run...', '#f87171', 1.4);
          break;
      }
    }
  }

  private emitDrivingParticles(dt: number, vehicle: (typeof VEHICLES)[VehicleId], map: (typeof MAPS)[MapId]): void {
    // Trail projectiles with matching hero or weapon glow
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (Math.random() < 0.65) {
        this.particles.spawn({
          x: p.x, y: p.y,
          vx: (Math.random() - 0.5) * 1.4, vy: (Math.random() - 0.5) * 1.4,
          life: 0.22, size: p.kind === 'fire' || p.kind === 'torch_flame' || p.kind === 'phoenix_wave' ? 0.32 : 0.2, sizeEnd: 0.04,
          color: p.color ?? (p.kind === 'fire' ? '#f97316' : '#38bdf8'), alpha: 0.75,
        });
      }
    }

    this.dustEmitTimer += dt;
    if (this.dustEmitTimer >= 0.032 && (this.physics.rear.grounded || this.physics.front.grounded)) {
      if (this.physics.rear.slipRatio > 0.22 || Math.abs(this.physics.vx) > 3.5) {
        this.dustEmitTimer = 0;
        for (let i = 0; i < (this.physics.nitroActive ? 3 : 2); i++) {
          this.particles.spawn({
            x: this.physics.rear.contactX - 0.18, y: this.physics.rear.contactY + 0.1,
            vx: -this.physics.vx * 0.32 - 1.5 - Math.random() * 2.5, vy: 0.8 + Math.random() * 2.4,
            life: 0.36 + Math.random() * 0.28, size: 0.18 + Math.random() * 0.16, sizeEnd: 0.04,
            color: i === 0 ? map.dustColor : map.topColor, alpha: 0.78, gravityScale: 0.48,
          });
        }
      }
    }

    this.exhaustEmitTimer += dt;
    const exInterval = this.physics.nitroActive ? 0.03 : this.input.gas ? 0.08 : 0.26;
    if (this.exhaustEmitTimer >= exInterval && this.physics.fuel > 0) {
      this.exhaustEmitTimer = 0;
      const cosA = Math.cos(this.physics.angle);
      const sinA = Math.sin(this.physics.angle);
      this.particles.spawn({
        x: this.physics.x - vehicle.chassisWidth * 0.5 * cosA,
        y: this.physics.y - vehicle.chassisWidth * 0.5 * sinA + 0.05,
        vx: -cosA * (this.physics.nitroActive ? 6 : 2) + (Math.random() - 0.5) * 0.8,
        vy: -sinA * 2 + 0.8 + Math.random() * 0.6,
        life: this.physics.nitroActive ? 0.26 : 0.52,
        size: this.physics.nitroActive ? 0.22 : 0.16,
        sizeEnd: this.physics.nitroActive ? 0.05 : 0.58,
        color: this.physics.nitroActive ? '#38bdf8' : '#e2e8f0',
        alpha: this.physics.nitroActive ? 0.75 : 0.35,
      });
    }
  }

  private triggerCallout(text: string, sub: string, color: string, duration: number): void {
    this.calloutText = text;
    this.calloutSub = sub;
    this.calloutColor = color;
    this.calloutKey++;
    this.calloutTimer = duration;
  }

  private stepZombieMode(
    dt: number,
    stats: ReturnType<typeof computeEffectiveStats>
  ): void {
    const zState = this.zombieState;
    if (!zState.active || this.physics.crashed) return;

    const onFoot = this.boss.phase === 'phase2_onfoot';
    const targetX = onFoot ? this.boss.onFoot.x : this.physics.x;
    const targetY = onFoot ? this.boss.onFoot.y : this.physics.y;
    const targetVx = onFoot ? this.boss.onFoot.vx : this.physics.vx;

    // Auto rear-turret defense when firing (or autoFire) so chasing zombies behind the car can be killed cleanly!
    const chaserBehind = getChasingZombieBehind(zState, targetX);
    const wantsFire = Boolean(this.input.fire) || Boolean(this.save.settings?.autoFire && chaserBehind && targetX - chaserBehind.x < 18);
    if (wantsFire && zState.rearShotCooldown <= 0 && chaserBehind) {
      const ch = CHARACTERS[this.selectedCharacter] ?? CHARACTERS.classic;
      const rearDmg = Math.round(stats.weaponDamage * (ch.hasPower ? Math.max(1.05, ch.damageMult * 0.85) : 1.0));
      zState.rearShotCooldown = 0.28;
      // Launch a visible backward-seeking blast bolt straight at the chasing zombie!
      const dx = chaserBehind.x - targetX;
      const dy = chaserBehind.y - (targetY + 0.55);
      const len = Math.max(0.1, Math.hypot(dx, dy));
      this.projectiles.push({
        id: Math.floor(Math.random() * 1e9),
        kind: ch.hasPower ? 'plasma' : 'fire',
        x: targetX - 0.9,
        y: targetY + 0.55,
        vx: (dx / len) * 32,
        vy: (dy / len) * 32,
        radius: 0.72,
        damage: rearDmg,
        pierceLeft: 2,
        life: 0.9,
        maxLife: 0.9,
        hitIds: new Set<number>(),
        color: ch.hasPower ? ch.powerColor : '#f97316',
        secondaryColor: ch.hasPower ? ch.powerSecondary : '#fde047',
      });
      this.sound.playPlasma();
    }

    // Check active projectiles hitting chasing zombies
    for (let pi = this.projectiles.length - 1; pi >= 0; pi--) {
      const p = this.projectiles[pi];
      for (let zi = 0; zi < zState.zombies.length; zi++) {
        const z = zState.zombies[zi];
        if (!z.alive || p.hitIds.has(10_000_000 + z.id)) continue;
        if (Math.hypot(p.x - z.x, p.y - z.y) <= p.radius + z.radius + 0.5) {
          p.hitIds.add(10_000_000 + z.id);
          const killed = damageZombie(zState, z, p.damage, Math.sign(p.vx || -1) * 9, 6.5);
          this.particles.spawn({ x: z.x, y: z.y, vx: (Math.random() - 0.5) * 4, vy: 2.2, life: 0.25, size: 0.24, sizeEnd: 0.03, color: '#84cc16', kind: 'spark' });
          if (killed) {
            this.handleZombieKilled(z.x, z.y, z.coinReward, z.archetype);
          }
          p.pierceLeft--;
          if (p.pierceLeft <= 0) {
            this.projectiles.splice(pi, 1);
            break;
          }
        }
      }
    }

    // Vehicle ramming zombies ahead
    if (!onFoot) {
      for (let zi = 0; zi < zState.zombies.length; zi++) {
        const z = zState.zombies[zi];
        if (!z.alive) continue;
        if (z.x > this.physics.x + 0.2 && Math.hypot(z.x - this.physics.x, z.y - this.physics.y) < z.radius + 1.5) {
          const ramFree = this.physics.shieldTimer > 0 || this.physics.nitroActive || this.physics.boostPadTimer > 0;
          const killed = damageZombie(zState, z, ramFree ? 999 : Math.max(45, Math.abs(this.physics.vx) * 3.8), Math.max(9, this.physics.vx * 1.2), 7.5);
          if (killed) this.handleZombieKilled(z.x, z.y, z.coinReward, z.archetype);
          if (!ramFree) {
            const dmg = Math.round(z.damage * 0.55 / stats.rollbarMult);
            this.physics.health = Math.max(0, this.physics.health - dmg);
            this.physics.hurtFlash = 0.7;
            this.physics.vx *= 0.84;
            this.physics.shakeTrauma = Math.min(0.65, this.physics.shakeTrauma + 0.22);
            this.sound.playZombieBite();
          }
        }
      }
    }

    // Step chasing zombie pack
    const res = stepZombieHorde(
      zState,
      targetX,
      targetY,
      targetVx,
      this.physics.shieldTimer > 0,
      this.physics.nitroActive || this.physics.boostPadTimer > 0,
      (x) => getTerrainHeight(this.mapId, x),
      dt
    );

    if (res.playGroan) this.sound.playZombieGroan();
    if (res.waveUp) {
      this.triggerCallout(`WAVE ${zState.wave}!`, 'Stronger horde chasing behind!', '#ef4444', 1.9);
    }

    for (let k = 0; k < res.killedPositions.length; k++) {
      const kp = res.killedPositions[k];
      this.handleZombieKilled(kp.x, kp.y, kp.coinReward, kp.archetype);
    }

    if (res.carDamage > 0 || res.characterDamage > 0) {
      this.sound.playZombieBite();
      if (onFoot) {
        this.boss.onFoot.hp = Math.max(0, this.boss.onFoot.hp - res.characterDamage);
        this.boss.onFoot.hurtFlash = 1.0;
        if (this.boss.onFoot.hp <= 0) {
          this.physics.crashed = true;
          this.physics.failReason = 'crash';
          this.triggerCallout('EATEN BY HORDE!', `${zState.kills} zombies slain`, '#ef4444', 2.0);
        }
      } else {
        const applied = Math.round(res.carDamage / stats.rollbarMult);
        const charDmg = Math.max(2, Math.round(res.characterDamage * 0.35));
        this.physics.health = Math.max(0, this.physics.health - applied - Math.round(charDmg * 0.5));
        this.physics.hurtFlash = 0.9;
        this.physics.shakeTrauma = Math.min(0.75, this.physics.shakeTrauma + 0.3);
        this.particles.spawnText(res.biteX, res.biteY + 0.9, `-${applied} CAR · -${charDmg} HP`, '#ef4444', 1.1);
        for (let i = 0; i < 10; i++) {
          this.particles.spawn({
            x: res.biteX, y: res.biteY,
            vx: (Math.random() - 0.5) * 6, vy: 2 + Math.random() * 3.5,
            life: 0.38, size: 0.16, sizeEnd: 0.03,
            color: i % 2 === 0 ? '#ef4444' : '#84cc16', kind: 'spark',
          });
        }
        if (this.physics.health <= 0) {
          this.physics.crashed = true;
          this.physics.failReason = 'crash';
          this.triggerCallout('OVERRUN!', `${zState.kills} zombies slain`, '#ef4444', 2.0);
        }
      }
    }
  }

  private handleZombieKilled(x: number, y: number, coinReward: number, archetype: 'walker' | 'runner' | 'brute'): void {
    this.physics.killsRun += 1;
    this.physics.bonusCoinsRun += coinReward;
    this.physics.fuel = Math.min(this.physics.maxFuel, this.physics.fuel + this.physics.maxFuel * 0.06);
    this.physics.energy = Math.min(this.physics.maxEnergy, this.physics.energy + 10);
    this.sound.playEnemyKill();
    const label = archetype === 'brute' ? 'BRUTE KO!' : archetype === 'runner' ? 'SPRINTER KO!' : 'ZOMBIE KO!';
    const color = archetype === 'brute' ? '#a855f7' : '#84cc16';
    this.particles.burstEnemyKO(x, y, color, false);
    this.particles.spawnText(x, y + 1.0, `${label} +${coinReward}`, color, 1.15);
  }

  private stepBossEncounter(
    dt: number,
    stats: ReturnType<typeof computeEffectiveStats>,
    map: (typeof MAPS)[MapId]
  ): void {
    if (this.physics.crashed) return;
    const boss = this.boss;
    boss.animTime += dt;
    boss.hitFlash = Math.max(0, boss.hitFlash - dt * 5.2);
    boss.telegraphTimer = Math.max(0, boss.telegraphTimer - dt);
    this.bossWeaponHitCooldown = Math.max(0, this.bossWeaponHitCooldown - dt);

    // 1. Spawn giant villain right after 100m (and every +280m after defeat)
    if (boss.phase === 'inactive') {
      if (shouldSpawnBoss(this.physics.maxDistance, boss)) {
        const def = startBossEncounter(
          boss,
          this.mapId,
          this.physics.x,
          getTerrainHeight(this.mapId, this.physics.x + 16)
        );
        this.sound.playBossWarning();
        this.physics.shakeTrauma = Math.max(this.physics.shakeTrauma, 0.42);
        this.triggerCallout(def.name.toUpperCase(), `${def.title} — FIGHT!`, def.glowColor, 2.2);
        this.emitHud(true);
      }
      return;
    }

    const def = VILLAINS[boss.villainId];
    const heroDef = CHARACTERS[this.selectedCharacter] ?? CHARACTERS.classic;
    const heroPowerColor = heroDef.hasPower ? heroDef.powerColor : '#38bdf8';
    const heroSecondary = heroDef.hasPower ? heroDef.powerSecondary : '#fde047';

    // 2. Dramatic boss approach
    if (boss.phase === 'approaching') {
      boss.phaseTimer += dt;
      const targetX = this.physics.x + 13.5;
      const targetY = getTerrainHeight(this.mapId, targetX) + boss.baseHoverOffset;
      const k = Math.min(1, dt * 4.5);
      boss.x += (targetX - boss.x) * k;
      boss.y += (targetY - boss.y) * k;
      if (boss.phaseTimer >= BOSS_APPROACH_DURATION) {
        boss.phase = 'phase1_car';
        boss.phaseTimer = 0;
        boss.attackTimer = 1.1;
        this.emitHud(true);
      }
      return;
    }

    // 3. Phase 1: Fight giant villain from inside the car
    if (boss.phase === 'phase1_car') {
      const targetX = this.physics.x + 13.5;
      const targetY = getTerrainHeight(this.mapId, targetX) + boss.baseHoverOffset + Math.sin(boss.animTime * 2.1) * 0.5;
      boss.x += (targetX - boss.x) * Math.min(1, dt * 5.2);
      boss.y += (targetY - boss.y) * Math.min(1, dt * 5.2);

      // Check player projectile hits against giant boss
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        const dist = Math.hypot(p.x - boss.x, p.y - boss.y);
        if (dist < 4.2) {
          const dmg = Math.round(Math.max(18, stats.weaponDamage * 0.85 * (heroDef.hasPower ? heroDef.damageMult : 1)));
          const outcome = applyDamageToBoss(boss, dmg, heroPowerColor, heroSecondary);
          if (outcome !== 'none') {
            this.projectiles.splice(i, 1);
            this.handleBossDamageOutcome(outcome, p.x, p.y, def.glowColor, heroPowerColor, heroSecondary);
            if (outcome === 'trigger_car_destroy') return;
          }
        }
      }

      // Check laser / shockwave / lightning hits on boss
      const beamHitting =
        this.laserVfx.active &&
        Math.abs(this.laserVfx.x2 - boss.x) < 12 &&
        this.laserVfx.x1 < boss.x + 2;
      const waveHitting =
        this.shockwaveVfx.active &&
        Math.hypot(this.shockwaveVfx.x - boss.x, this.shockwaveVfx.y - boss.y) < this.shockwaveVfx.radius + 4;
      const boltHitting = this.lightningBolts.length > 0;
      if ((beamHitting || waveHitting || boltHitting) && this.bossWeaponHitCooldown <= 0) {
        this.bossWeaponHitCooldown = 0.22;
        const dmg = Math.round(Math.max(24, stats.weaponDamage * 0.92 * (heroDef.hasPower ? heroDef.damageMult : 1)));
        const outcome = applyDamageToBoss(boss, dmg, heroPowerColor, heroSecondary);
        if (outcome !== 'none') {
          this.handleBossDamageOutcome(outcome, boss.x - 1.5, boss.y, def.glowColor, heroPowerColor, heroSecondary);
          if (outcome === 'trigger_car_destroy') return;
        }
      }

      // Boss attacks toward car
      this.tickBossAttacks(dt, this.physics.x, this.physics.y + 0.6, true, map.gravity);
      return;
    }

    // 4. Car Destroyed Beat (~0.95s explosion transition -> on-foot power combat!)
    if (boss.phase === 'car_destroy_fx') {
      boss.phaseTimer += dt;
      boss.arenaCenterX = this.physics.x + 1.5;
      const targetX = boss.arenaCenterX + 12.2;
      const targetY = getTerrainHeight(this.mapId, targetX) + boss.baseHoverOffset;
      boss.x += (targetX - boss.x) * Math.min(1, dt * 4.5);
      boss.y += (targetY - boss.y) * Math.min(1, dt * 4.5);
      if (Math.random() < 0.65) {
        this.particles.spawn({
          x: this.physics.x + (Math.random() - 0.5) * 2.2,
          y: this.physics.y + 0.5 + Math.random() * 1.1,
          vx: (Math.random() - 0.5) * 6,
          vy: 2 + Math.random() * 5,
          life: 0.55,
          size: 0.28,
          sizeEnd: 0.04,
          color: Math.random() < 0.5 ? '#f97316' : '#fde047',
          alpha: 0.95,
          gravityScale: 0.45,
          kind: 'spark',
        });
      }
      if (boss.phaseTimer >= CAR_DESTROY_DURATION) {
        this.clearInput();
        enterOnFootPhase(boss, this.physics.x, this.physics.y, this.physics.angle, (x) =>
          getTerrainHeight(this.mapId, x)
        );
        this.triggerCallout(
          'FIGHT ON FOOT!',
          heroDef.hasPower ? `Use ${heroDef.name}'s Power!` : 'Use Hero Pulse Power!',
          heroPowerColor,
          2.0
        );
        this.emitHud(true);
      }
      return;
    }

    // 5. Phase 2: Hero fights WITHOUT car using own power + left/right/jump controls!
    if (boss.phase === 'phase2_onfoot') {
      const targetX = boss.arenaCenterX + 11.8;
      const targetY = getTerrainHeight(this.mapId, targetX) + boss.baseHoverOffset + Math.sin(boss.animTime * 2.8) * 0.85;
      boss.x += (targetX - boss.x) * Math.min(1, dt * 4.5);
      boss.y += (targetY - boss.y) * Math.min(1, dt * 4.5);

      const moveLeft = Boolean(this.input.left || this.input.brake);
      const moveRight = Boolean(this.input.right || this.input.gas);
      const wantJump = Boolean(this.input.jump || this.input.nitro);
      stepOnFootHero(
        boss.onFoot,
        { left: moveLeft, right: moveRight, jump: wantJump },
        boss.arenaCenterX,
        (x) => getTerrainHeight(this.mapId, x),
        dt
      );

      // Fire hero's OWN power straight toward the giant villain!
      if (this.input.fire && boss.onFoot.attackCooldown <= 0) {
        boss.onFoot.attackCooldown = heroDef.hasPower ? Math.max(0.18, heroDef.cooldown * 0.88) : 0.24;
        boss.onFoot.facing = 1;
        const dx = boss.x - boss.onFoot.x;
        const dy = boss.y - (boss.onFoot.y + 1.05);
        const len = Math.max(0.1, Math.hypot(dx, dy));
        const speed = 28;
        boss.heroBolts.push({
          id: boss.nextProjId++,
          x: boss.onFoot.x + 0.65,
          y: boss.onFoot.y + 1.15,
          vx: (dx / len) * speed,
          vy: (dy / len) * speed,
          radius: heroDef.hasPower ? 0.42 : 0.36,
          color: heroPowerColor,
          secondary: heroSecondary,
          damage: Math.round(24 * (heroDef.hasPower ? heroDef.damageMult : 1.15)),
          life: 2.2,
        });
        this.sound.playBossHit(false);
        this.particles.spawn({
          x: boss.onFoot.x + 0.7,
          y: boss.onFoot.y + 1.15,
          vx: 2.5,
          vy: 0.4,
          life: 0.2,
          size: 0.36,
          sizeEnd: 0.05,
          color: heroPowerColor,
          alpha: 0.9,
          kind: 'ring',
        });
      }

      // Move & collide hero power bolts with villain
      for (let i = boss.heroBolts.length - 1; i >= 0; i--) {
        const b = boss.heroBolts[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
        if (b.life <= 0) {
          boss.heroBolts.splice(i, 1);
          continue;
        }
        if (Math.hypot(b.x - boss.x, b.y - boss.y) < 3.6) {
          boss.heroBolts.splice(i, 1);
          const outcome = applyDamageToBoss(boss, b.damage, heroPowerColor, heroSecondary);
          this.handleBossDamageOutcome(outcome, b.x, b.y, def.glowColor, heroPowerColor, heroSecondary);
          if (outcome === 'trigger_finisher') return;
        }
      }

      // Boss attacks on-foot hero
      this.tickBossAttacks(dt, boss.onFoot.x, boss.onFoot.y + 0.9, false, map.gravity);
      return;
    }

    // 6. Epic 3-Beat Cinematic Finishing Move!
    if (boss.phase === 'finisher_cine') {
      boss.finisher.elapsed += dt;
      const nextBeat = getFinisherBeat(boss.finisher.elapsed, boss.finisher.duration);
      if (nextBeat !== boss.finisher.beat) {
        boss.finisher.beat = nextBeat;
        if (nextBeat === 'strike') {
          this.physics.shakeTrauma = 0.45;
          this.triggerCallout(heroDef.blastLabel || 'FINISHER!', `${def.name} Overwhelmed!`, heroPowerColor, 1.3);
        } else if (nextBeat === 'shatter') {
          this.physics.shakeTrauma = 0.55;
          this.sound.playExplosion(false);
          this.particles.burstCrashBlast(boss.x, boss.y, false, {
            theme: heroDef.blastTheme,
            primary: heroPowerColor,
            secondaryColor: heroSecondary,
            hasPower: true,
          });
          this.particles.burstConfetti(boss.x, boss.y + 1, 34);
          if (!boss.finisher.rewardClaimed) {
            boss.finisher.rewardClaimed = true;
            this.physics.bonusCoinsRun += def.coinReward;
            this.triggerCallout(`${def.name.toUpperCase()} DEFEATED!`, `+${def.coinReward} Coins · Repairing Car!`, '#fde047', 2.2);
          }
        }
      }

      if (boss.finisher.elapsed >= boss.finisher.duration) {
        // Transition into 3-second Hero Magic Car Repair & re-boarding sequence!
        this.clearInput();
        enterCarRepairPhase(boss, heroPowerColor, heroSecondary);
        this.resetVehicleAfterRepair(boss.wreckedCar.x, 0);
        this.triggerCallout('MAGIC REPAIR', 'Restoring your ride...', heroPowerColor, 1.8);
        this.emitHud(true);
      }
      return;
    }

    // 7. 3-second Hero Magic Car Repair & Re-boarding Sequence!
    if (boss.phase === 'car_repair_cine') {
      boss.repair.elapsed += dt;
      if (Math.random() < 0.45 && boss.repair.elapsed < boss.repair.duration * 0.72) {
        this.particles.spawn({
          x: boss.wreckedCar.x + (Math.random() - 0.5) * 2.8,
          y: boss.wreckedCar.y + Math.random() * 0.8,
          vx: (Math.random() - 0.5) * 1.6,
          vy: 1.8 + Math.random() * 2.8,
          life: 0.48,
          size: 0.16,
          sizeEnd: 0.02,
          color: Math.random() < 0.5 ? boss.repair.heroPowerColor : boss.repair.heroSecondary,
          kind: 'spark',
          gravityScale: -0.15,
        });
      }
      if (boss.repair.elapsed >= boss.repair.duration) {
        const carX = boss.wreckedCar.x;
        completeBossDefeat(boss, this.physics.maxDistance);
        this.clearInput();
        this.resetVehicleAfterRepair(carX, 6.5);
        this.physics.health = 100;
        this.physics.fuel = Math.min(this.physics.maxFuel, Math.max(this.physics.fuel, this.physics.maxFuel * 0.82));
        this.physics.shieldTimer = Math.max(this.physics.shieldTimer, 2.8);
        this.sound.playCarStartIgnition();
        this.triggerCallout('CAR RESTORED!', 'Next villain in 500m!', '#4ade80', 1.8);
        this.emitHud(true);
      }
    }
  }

  private resetVehicleAfterRepair(carX: number, initialVx: number): void {
    const vehicle = VEHICLES[this.vehicleId];
    const g = sampleTerrain(this.mapId, carX);
    const slopeAngle = Math.atan2(g.ty, g.tx);
    const restY = g.height + vehicle.rideHeight + vehicle.wheelRadius * 0.96;

    this.physics.x = carX;
    this.physics.y = restY;
    this.physics.vx = initialVx;
    this.physics.vy = 0;
    this.physics.angle = slopeAngle;
    this.physics.angVel = 0;

    const cos = Math.cos(slopeAngle);
    const sin = Math.sin(slopeAngle);
    const resetWheel = (w: PhysicsState['rear'], localX: number) => {
      const wx = carX + cos * localX + sin * (-vehicle.rideHeight);
      const wy = g.height + vehicle.wheelRadius;
      w.localX = localX;
      w.worldX = wx;
      w.worldY = wy;
      w.compression = 0;
      w.prevCompression = 0;
      w.grounded = true;
      w.groundNormalX = g.nx;
      w.groundNormalY = g.ny;
      w.angVel = initialVx / Math.max(0.25, vehicle.wheelRadius);
      w.slipRatio = 0;
      w.contactX = wx;
      w.contactY = g.height;
    };
    resetWheel(this.physics.rear, vehicle.rearWheelOffset);
    resetWheel(this.physics.front, vehicle.frontWheelOffset);

    this.physics.head.x = carX + cos * vehicle.driverOffsetX - sin * vehicle.driverOffsetY;
    this.physics.head.y = restY + sin * vehicle.driverOffsetX + cos * vehicle.driverOffsetY;
    this.physics.head.vx = initialVx;
    this.physics.head.vy = 0;
    this.physics.head.angle = slopeAngle;
    this.physics.head.angVel = 0;
    this.physics.head.impactCooldown = 0.5;

    this.physics.crashed = false;
    this.physics.failReason = null;
    this.physics.outOfFuelTimer = 0;
    this.physics.weaponCooldown = 0.25;
    this.physics.shakeTrauma = 0;
    this.accumulator = 0;
    this.camera.tilt = 0;
    this.camera.letterbox = 0;
  }

  private handleBossDamageOutcome(
    outcome: ReturnType<typeof applyDamageToBoss>,
    fxX: number,
    fxY: number,
    bossGlow: string,
    heroColor: string,
    heroSecondary: string
  ): void {
    const def = VILLAINS[this.boss.villainId];
    this.particles.spawn({
      x: fxX,
      y: fxY,
      vx: 0,
      vy: 0,
      life: 0.28,
      size: 0.45,
      sizeEnd: 2.3,
      color: heroColor,
      alpha: 0.9,
      kind: 'ring',
    });
    for (let k = 0; k < 6; k++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 3 + Math.random() * 5;
      this.particles.spawn({
        x: fxX,
        y: fxY,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.35,
        size: 0.16,
        sizeEnd: 0.02,
        color: k % 2 === 0 ? heroSecondary : bossGlow,
        kind: 'spark',
        gravityScale: 0.35,
      });
    }

    if (outcome === 'trigger_car_destroy') {
      this.clearInput();
      this.sound.playExplosion(false);
      this.physics.shakeTrauma = 0.55;
      this.particles.burstCrashBlast(this.physics.x, this.physics.y + 0.6, false, {
        theme: 'default',
        primary: '#f97316',
        secondaryColor: def.glowColor,
        hasPower: true,
      });
      this.triggerCallout('CAR DESTROYED!', `${def.name} smashed your ride!`, '#ef4444', 1.8);
      this.emitHud(true);
    } else if (outcome === 'trigger_finisher') {
      this.clearInput();
      this.sound.playBossFinisher();
      this.physics.shakeTrauma = 0.42;
      this.triggerCallout('FINISHING MOVE!', 'Unleashing Ultimate Power!', heroColor, 1.8);
      this.emitHud(true);
    } else {
      this.sound.playBossHit(true);
    }
  }

  private tickBossAttacks(
    dt: number,
    targetX: number,
    targetY: number,
    isCarPhase: boolean,
    _gravity: number
  ): void {
    const boss = this.boss;
    const def = VILLAINS[boss.villainId];
    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0.55 && boss.telegraphTimer <= 0) {
      boss.telegraphTimer = 0.55;
    }
    if (boss.attackTimer <= 0) {
      boss.attackTimer = isCarPhase ? def.attackInterval * 1.05 : def.attackInterval * 0.88;
      boss.telegraphTimer = 0;
      const sx = boss.x - 1.9;
      const sy = boss.y - 0.1;
      const dx = targetX - sx;
      const dy = targetY - sy;
      const len = Math.max(0.1, Math.hypot(dx, dy));
      const spd = isCarPhase ? 16.5 : 14.5;
      boss.projectiles.push({
        id: boss.nextProjId++,
        x: sx,
        y: sy,
        vx: (dx / len) * spd,
        vy: (dy / len) * spd,
        radius: 0.72,
        color: def.secondaryColor,
        glow: def.glowColor,
        style: def.attackStyle,
        life: 3.4,
        maxLife: 3.4,
        damage: def.damage,
      });
    }

    for (let i = boss.projectiles.length - 1; i >= 0; i--) {
      const p = boss.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        boss.projectiles.splice(i, 1);
        continue;
      }

      if (isCarPhase) {
        if (Math.hypot(p.x - this.physics.x, p.y - (this.physics.y + 0.55)) < 1.95) {
          boss.projectiles.splice(i, 1);
          if (this.physics.shieldTimer <= 0) {
            this.physics.health = Math.max(8, this.physics.health - Math.round(p.damage * 0.7));
            this.physics.hurtFlash = 0.9;
            this.physics.shakeTrauma = Math.max(this.physics.shakeTrauma, 0.34);
            this.sound.playLand(0.95);
          }
        }
      } else {
        if (Math.hypot(p.x - boss.onFoot.x, p.y - (boss.onFoot.y + 0.95)) < 1.15) {
          boss.projectiles.splice(i, 1);
          if (boss.onFoot.invulnTimer <= 0) {
            boss.onFoot.hp = Math.max(0, boss.onFoot.hp - p.damage);
            boss.onFoot.hurtFlash = 1.0;
            boss.onFoot.invulnTimer = 0.8;
            this.physics.shakeTrauma = Math.max(this.physics.shakeTrauma, 0.32);
            this.sound.playLand(0.95);
            if (boss.onFoot.hp <= 0) {
              this.clearInput();
              this.physics.crashed = true;
              this.physics.failReason = 'crash';
              boss.phase = 'inactive';
              this.triggerCallout('DEFEATED!', `${def.name} struck you down!`, '#ef4444', 1.8);
            }
          }
        }
      }
    }
  }

  private updateCamera(dt: number, isTitle: boolean): void {
    const zoomPreset = this.save.settings?.cameraZoom ?? 'normal';
    const zoomMult = zoomPreset === 'close' ? 1.18 : zoomPreset === 'wide' ? 0.82 : 1.0;
    const minSide = Math.min(this.width, this.height);
    const vehicle = VEHICLES[this.vehicleId];
    const isBoarding = this.boarding.active;

    if (isTitle) {
      const heroX = getStandingHeroWorldX(this.physics.x, vehicle.chassisWidth);
      const heroY = getTerrainHeight(this.mapId, heroX);
      const closeZoom = Math.min(44, Math.max(22, minSide / 12.6));
      const targetX = (heroX + this.physics.x) * 0.5 + 0.35;
      const targetY = Math.max(heroY, this.physics.y) + 0.82;
      const damp = Math.min(1, dt * 6.5);
      this.camera.x += (targetX - this.camera.x) * damp;
      this.camera.y += (targetY - this.camera.y) * damp;
      this.camera.zoom += (closeZoom - this.camera.zoom) * Math.min(1, dt * 5.0);
      this.camera.shakeX = 0;
      this.camera.shakeY = 0;
      this.camera.tilt = 0;
      this.camera.letterbox = 0;
      return;
    }

    const baseZoom = Math.min(36, Math.max(17.5, minSide / 19.5)) * zoomMult;

    // Dramatic 3-beat cinematic finisher camera angle, zoom & letterbox bars!
    if (this.boss.phase === 'finisher_cine') {
      const cam = computeFinisherCamera(
        this.boss.finisher,
        this.boss.onFoot.x,
        this.boss.onFoot.y,
        this.boss.x,
        this.boss.y,
        baseZoom
      );
      const damp = Math.min(1, dt * 7.5);
      this.camera.x += (cam.targetX - this.camera.x) * damp;
      this.camera.y += (cam.targetY - this.camera.y) * damp;
      this.camera.zoom += (cam.zoom - this.camera.zoom) * damp;
      this.camera.tilt = (this.camera.tilt ?? 0) + (cam.tilt - (this.camera.tilt ?? 0)) * damp;
      this.camera.letterbox = cam.letterbox;
      const shakeEnabled = this.save.settings?.screenShake ?? true;
      const shakeMag = shakeEnabled ? Math.min(4.2, this.physics.shakeTrauma * this.physics.shakeTrauma * 5.0) : 0;
      this.camera.shakeX = (Math.random() - 0.5) * 2 * shakeMag;
      this.camera.shakeY = (Math.random() - 0.5) * 2 * shakeMag;
      return;
    }

    // Close-up framing during 3-second Hero Magic Car Repair & re-boarding
    if (this.boss.phase === 'car_repair_cine') {
      const carX = this.boss.wreckedCar.x;
      const targetX = carX - 0.4;
      const targetY = getTerrainHeight(this.mapId, carX) + 1.4;
      const repairZoom = Math.min(36, Math.max(20, baseZoom * 1.18));
      const damp = Math.min(1, dt * 5.5);
      this.camera.x += (targetX - this.camera.x) * damp;
      this.camera.y += (targetY - this.camera.y) * damp;
      this.camera.zoom += (repairZoom - this.camera.zoom) * damp;
      this.camera.tilt = 0;
      this.camera.letterbox = 0;
      this.camera.shakeX = 0;
      this.camera.shakeY = 0;
      return;
    }

    // Wide crisp framing during Phase 2 on-foot boss arena (zero dizzy shaking!)
    if (this.boss.phase === 'phase2_onfoot' || this.boss.phase === 'car_destroy_fx') {
      const arenaX = this.boss.arenaCenterX + 4.8;
      const arenaY = getTerrainHeight(this.mapId, arenaX) + 2.4;
      const bossZoom = baseZoom * 0.88;
      const damp = Math.min(1, dt * 5.2);
      this.camera.x += (arenaX - this.camera.x) * damp;
      this.camera.y += (arenaY - this.camera.y) * damp;
      this.camera.zoom += (bossZoom - this.camera.zoom) * damp;
      this.camera.tilt = (this.camera.tilt ?? 0) * Math.max(0, 1 - dt * 8);
      this.camera.letterbox = 0;
      const shakeEnabled = this.save.settings?.screenShake ?? true;
      const shakeMag = shakeEnabled ? Math.min(3.8, this.physics.shakeTrauma * this.physics.shakeTrauma * 4.5) : 0;
      this.camera.shakeX = (Math.random() - 0.5) * 2 * shakeMag;
      this.camera.shakeY = (Math.random() - 0.5) * 2 * shakeMag;
      return;
    }

    const speedRatio = Math.min(1, Math.hypot(this.physics.vx, this.physics.vy) / 28);
    const altitude = Math.max(0, this.physics.y - 2.2);
    const normalZoom = Math.max(baseZoom * 0.62, baseZoom * (1 - speedRatio * 0.22 - Math.min(0.18, altitude * 0.015)));
    const closeZoom = Math.min(44, Math.max(22, minSide / 12.6));
    const boardT = isBoarding ? Math.min(1, this.boarding.elapsed / Math.max(0.05, this.boarding.duration)) : 1;
    const targetZoom = isBoarding ? closeZoom + (normalZoom - closeZoom) * boardT : normalZoom;
    const bossPullOut = this.boss.phase === 'phase1_car' || this.boss.phase === 'approaching' ? 0.84 : 1.0;

    const lookAheadX = isBoarding ? 0.6 + boardT * 2.2 : this.crash.active ? 1.2 : this.boss.phase === 'phase1_car' ? 7.2 : Math.max(2.6, Math.min(9.5, 2.8 + this.physics.vx * 0.36));
    const focusX = this.crash.active ? (this.physics.x * 0.45 + this.crash.driver.x * 0.55) : this.physics.x;
    const focusY = this.crash.active ? (this.physics.y * 0.4 + this.crash.driver.y * 0.6 + 0.5) : this.physics.y;
    const targetX = focusX + lookAheadX;
    const targetY = focusY + (isBoarding ? 0.85 : this.crash.active ? 0.8 : 1.1 + Math.max(-1.2, Math.min(2.8, this.physics.vy * 0.15)));
    const crashZoomBoost = this.crash.active ? Math.min(1.24, 1.04 + getCrashProgress(this.crash) * 0.2) : 1.0;

    const damp = Math.min(1, dt * (this.crash.active ? 4.5 : 6.5));
    this.camera.x += (targetX - this.camera.x) * damp;
    this.camera.y += (targetY - this.camera.y) * damp;
    this.camera.zoom += (targetZoom * crashZoomBoost * bossPullOut - this.camera.zoom) * Math.min(1, dt * 4.5);
    this.camera.tilt = (this.camera.tilt ?? 0) * Math.max(0, 1 - dt * 8);
    this.camera.letterbox = 0;

    const shakeEnabled = this.save.settings?.screenShake ?? true;
    const shakeMag = shakeEnabled ? Math.min(7.5, this.physics.shakeTrauma * this.physics.shakeTrauma * 8.5) : 0;
    this.camera.shakeX = (Math.random() - 0.5) * 2 * shakeMag;
    this.camera.shakeY = (Math.random() - 0.5) * 2 * shakeMag;
  }

  private finalizeRun(): void {
    this.mode = 'gameover';
    this.sound.updateEngine(0, false, false);

    const map = MAPS[this.mapId];
    const vp = this.save.vehicles[this.vehicleId];
    const prevBest = this.save.bestByMap[this.mapId] ?? 0;
    const isNewRecord = this.physics.maxDistance > prevBest;
    const totalCoinsAwarded = this.physics.coinsRun + this.physics.bonusCoinsRun;
    const maxAirtime = Math.max(this.physics.airMaxThisJump, this.physics.airTime);

    const xpEarned = calculateRunXp({
      distance: this.physics.maxDistance,
      flips: this.physics.flipsRun,
      kills: this.physics.killsRun,
      coinsCollected: this.physics.coinsRun,
      maxAirtime,
      xpMult: map.xpMult,
    });

    const previousLevel = getLevelFromXp(vp.xp);
    vp.xp += xpEarned;
    const newLevel = getLevelFromXp(vp.xp);
    const leveledUp = newLevel > previousLevel;
    const unlockedPerks = leveledUp
      ? getUnlockedPerks(VEHICLES[this.vehicleId], newLevel).filter((p) => p.level > previousLevel)
      : [];

    if (leveledUp) this.sound.playLevelUp();

    vp.totalFlips += this.physics.flipsRun;
    vp.totalCoins += totalCoinsAwarded;
    vp.totalKills += this.physics.killsRun;
    vp.runsCompleted += 1;
    vp.bestDistanceByMap[this.mapId] = Math.max(vp.bestDistanceByMap[this.mapId] ?? 0, this.physics.maxDistance);

    this.save.coins += totalCoinsAwarded;
    this.save.bestByMap[this.mapId] = Math.max(prevBest, this.physics.maxDistance);
    this.save.stats.totalRuns += 1;
    this.save.stats.totalDistance += this.physics.maxDistance;
    this.save.stats.totalFlips += this.physics.flipsRun;
    this.save.stats.totalCoinsEarned += totalCoinsAwarded;
    this.save.stats.totalKills += this.physics.killsRun;
    this.save.stats.totalBosses = (this.save.stats.totalBosses ?? 0) + this.boss.bossesDefeated;
    this.save.stats.maxAirtime = Math.max(this.save.stats.maxAirtime, maxAirtime);
    this.save.stats.maxSpeedKmh = Math.max(this.save.stats.maxSpeedKmh, this.physics.maxSpeedKmh);

    this.save.bestSingleRun.coins = Math.max(this.save.bestSingleRun.coins, this.physics.coinsRun);
    this.save.bestSingleRun.flips = Math.max(this.save.bestSingleRun.flips, this.physics.flipsRun);
    this.save.bestSingleRun.kills = Math.max(this.save.bestSingleRun.kills, this.physics.killsRun);
    this.save.bestSingleRun.bosses = Math.max(this.save.bestSingleRun.bosses ?? 0, this.boss.bossesDefeated);
    this.save.bestSingleRun.airtime = Math.max(this.save.bestSingleRun.airtime, maxAirtime);
    this.save.bestSingleRun.speedKmh = Math.max(this.save.bestSingleRun.speedKmh, this.physics.maxSpeedKmh);

    persistSave(this.save);

    const snapshot: RunSnapshot = {
      vehicleId: this.vehicleId,
      mapId: this.mapId,
      failReason: this.physics.failReason,
      distance: this.physics.maxDistance,
      bestDistance: this.save.bestByMap[this.mapId],
      isNewRecord,
      coinsCollected: this.physics.coinsRun,
      bonusCoins: this.physics.bonusCoinsRun,
      totalCoinsAwarded,
      flips: this.physics.flipsRun,
      kills: this.physics.killsRun,
      maxAirtime,
      maxSpeedKmh: this.physics.maxSpeedKmh,
      xpEarned,
      previousLevel,
      newLevel,
      leveledUp,
      unlockedPerks,
      newlyClaimableChallenges: countClaimableChallenges(this.save),
      durationSec: this.physics.elapsedTime,
      gameMode: this.gameMode,
      zombiesKilled: this.zombieState.kills,
      zombieWave: this.zombieState.wave,
    };

    this.callbacks.onRunEnd(snapshot, { ...this.save });
  }

  private emitHud(force: boolean): void {
    const vp = this.save.vehicles[this.vehicleId];
    const xpProg = getXpProgress(vp.xp);
    const prevMilestone = Math.floor(this.physics.maxDistance / 250) * 250;
    const pMeta = POWER_META[this.selectedPower];
    const ch = CHARACTERS[this.selectedCharacter] ?? CHARACTERS.classic;
    const effectiveSlot = ch.hasPower ? this.activePowerSlot : 'vehicle';
    const activeCost = effectiveSlot === 'character' ? ch.energyCost : pMeta.cost;
    const snap: HudSnapshot = {
      coinsTotal: this.save.coins + this.physics.coinsRun + this.physics.bonusCoinsRun,
      coinsRun: this.physics.coinsRun + this.physics.bonusCoinsRun,
      distance: this.physics.maxDistance,
      bestDistance: Math.max(this.save.bestByMap[this.mapId] ?? 0, this.physics.maxDistance),
      fuelRatio: Math.max(0, Math.min(1, this.physics.fuel / this.physics.maxFuel)),
      nitroRatio: Math.max(0, Math.min(1, this.physics.nitro / this.physics.maxNitro)),
      nitroActive: this.physics.nitroActive || this.physics.boostPadTimer > 0,
      energyRatio: Math.max(0, Math.min(1, this.physics.energy / this.physics.maxEnergy)),
      selectedPower: this.selectedPower,
      selectedCharacter: this.selectedCharacter,
      activePowerSlot: effectiveSlot,
      powerReady: this.physics.energy >= activeCost && this.physics.weaponCooldown <= 0,
      speedKmh: this.physics.speedKmh,
      rpm: this.physics.rpm,
      flips: this.physics.flipsRun,
      kills: this.physics.killsRun,
      healthRatio: Math.max(0, Math.min(1, this.physics.health / 100)),
      vehicleLevel: xpProg.level,
      vehicleXpRatio: xpProg.ratio,
      calloutText: this.calloutText,
      calloutSub: this.calloutSub,
      calloutColor: this.calloutColor,
      calloutKey: this.calloutKey,
      lowFuel: this.physics.fuel / this.physics.maxFuel < 0.25,
      airborne: !this.physics.rear.grounded && !this.physics.front.grounded,
      coinCombo: this.physics.coinCombo,
      mapProgressToNextMilestone: Math.max(0, Math.min(1, (this.physics.maxDistance - prevMilestone) / 250)),
      nextMilestoneDist: this.physics.nextMilestoneDist,
      magnetRatio: Math.max(0, Math.min(1, this.physics.magnetTimer / 8.0)),
      shieldRatio: Math.max(0, Math.min(1, this.physics.shieldTimer / 10.0)),
      comboMultiplier: this.physics.comboMultiplier,
      fps: Math.round(this.smoothedFps),
      crashing: this.crash.active && !this.runFinalized,
      crashProgress: getCrashProgress(this.crash),
      crashRemainingSec: getCrashRemainingSeconds(this.crash),
      rivalName: this.rivalSmooth?.name,
      rivalDistance: this.rivalSmooth ? Math.round(this.rivalSmooth.distance) : undefined,
      rivalStatus: this.rivalSmooth?.status,
      bossActive: this.boss.phase !== 'inactive' && this.boss.phase !== 'defeated',
      bossName: VILLAINS[this.boss.villainId].name,
      bossTitle: VILLAINS[this.boss.villainId].title,
      bossHp: Math.round(this.boss.hp),
      bossMaxHp: Math.round(this.boss.maxHp),
      bossPhase: this.boss.phase,
      bossColor: VILLAINS[this.boss.villainId].primaryColor,
      bossSecondary: VILLAINS[this.boss.villainId].secondaryColor,
      bossGlow: VILLAINS[this.boss.villainId].glowColor,
      bossHitFlash: this.boss.hitFlash,
      onFootHpRatio: Math.max(0, Math.min(1, this.boss.onFoot.hp / Math.max(1, this.boss.onFoot.maxHp))),
      onFootEnergyRatio: Math.max(0, Math.min(1, this.boss.onFoot.energy / Math.max(1, this.boss.onFoot.maxEnergy))),
      bossesDefeated: this.boss.bossesDefeated,
      nextBossDist: this.boss.nextSpawnDist,
      finisherBeat: this.boss.phase === 'finisher_cine' ? this.boss.finisher.beat : undefined,
      repairProgress: this.boss.phase === 'car_repair_cine'
        ? Math.max(0, Math.min(1, this.boss.repair.elapsed / Math.max(0.01, this.boss.repair.duration)))
        : 0,
      gameMode: this.gameMode,
      zombiesKilled: this.zombieState.kills,
      zombieWave: this.zombieState.wave,
      zombiesAlive: this.zombieState.zombies.filter((z) => z.alive).length,
      zombieThreatRatio: this.zombieState.threatRatio,
      closestChaserDist: this.zombieState.closestChaserDist,
    };
    if (force || this.mode === 'playing') this.callbacks.onHudUpdate(snap);
  }

  private render(): void {
    const settings = this.save.settings;
    if (this.isUsing3D() && this.threeRenderer) {
      this.activeParticles3D.length = 0;
      const plist = this.particles.particles;
      for (let i = 0; i < plist.length; i++) {
        const p = plist[i];
        if (p.active) this.activeParticles3D.push(p);
      }
      this.threeRenderer.render({
        width: this.width,
        height: this.height,
        time: this.worldTime,
        mapId: this.mapId,
        vehicleId: this.vehicleId,
        selectedCharacter: this.selectedCharacter,
        selectedPower: this.selectedPower,
        physics: this.physics,
        camera: this.camera,
        pickups: this.pickups,
        props: this.props,
        obstacles: this.obstacles,
        projectiles: this.projectiles,
        boostPads: this.boostPads,
        springPads: this.springPads,
        laserVfx: this.laserVfx,
        shockwaveVfx: this.shockwaveVfx,
        lightningBolts: this.lightningBolts,
        particles: this.activeParticles3D,
        isTitle: this.mode === 'title',
        crash: this.crash,
        boarding: this.boarding,
        boss: this.boss,
        rival: this.rivalSmooth,
        zombieState: this.zombieState,
        motionEffects: settings?.motionEffects ?? true,
        cartoonMode: (settings?.rendererMode ?? '2d') === '3d_cartoon',
      });
      return;
    }

    this.renderer.render(
      this.ctx, this.width, this.height, this.worldTime, this.mapId, this.vehicleId,
      this.physics, this.camera, this.pickups, this.props, this.obstacles,
      this.projectiles, this.boostPads, this.laserVfx, this.shockwaveVfx,
      this.selectedPower, this.particles, this.mode === 'title',
      this.springPads, settings?.graphicsQuality ?? 'high',
      this.crash, settings?.motionEffects ?? true,
      this.selectedCharacter, this.lightningBolts,
      {
        realisticGraphics: settings?.realisticGraphics ?? true,
        bloomFx: settings?.bloomFx ?? true,
        hitFlashFx: settings?.hitFlashFx ?? true,
        dlssMobile: settings?.dlssMobile ?? 'ultra_quality',
        rival: this.rivalSmooth,
        boarding: this.boarding,
        boss: this.boss,
        zombieState: this.zombieState,
      }
    );
  }
}
