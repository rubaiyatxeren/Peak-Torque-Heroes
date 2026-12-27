import {
  drawBossProjectiles,
  drawFinisherCinematicOverlay,
  drawGiantBoss,
  drawHeroPowerBolts,
  drawMagicCarRepair,
  drawWreckedCar,
} from './bossArt';
import type { BossBattleState } from './bosses';
import { drawCharacterBust, drawStandingCharacter } from './characterArt';
import { CHARACTERS, CharacterId, CrashBlastTheme } from './characters';
import {
  type BoardingState,
  computeBoardingPose,
  computeSeatWorldPos,
  getHeroIdleActivity,
  getStandingHeroWorldX,
} from './characterIdle';
import { CrashSequenceState, DetachedTyre } from './crash';
import { MAPS, POWER_META, VEHICLES } from './data';
import { getTerrainHeight, hash1D } from './terrain';
import {
  BoostPad,
  DlssMobileMode,
  GraphicsQuality,
  LaserBeamVfx,
  LightningBoltVfx,
  MapDef,
  MapId,
  Obstacle,
  PhysicsState,
  PickupItem,
  PowerType,
  Projectile,
  RivalRacerState,
  ScenicProp,
  ShockwaveVfx,
  SpringPad,
  VehicleDef,
  VehicleId,
} from './types';
import {
  drawChasingZombies,
  drawCreepyObstacle,
  drawCreepyProp,
  drawCreepyWalkers,
} from './zombieArt';
import type { ZombieModeState } from './zombies';

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  sizeEnd: number;
  color: string;
  alpha: number;
  gravityScale: number;
  kind: 'circle' | 'spark' | 'ring' | 'confetti' | 'debris';
  rot: number;
  rotSpeed: number;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
  scale: number;
}

const MAX_PARTICLES = 560;
const MAX_FLOAT_TEXTS = 48;

export class ParticleSystem {
  public readonly particles: Particle[] = [];
  public readonly texts: FloatingText[] = [];
  private cursor = 0;
  private textCursor = 0;

  constructor() {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1,
        size: 1, sizeEnd: 0, color: '#fff', alpha: 1, gravityScale: 0,
        kind: 'circle', rot: 0, rotSpeed: 0,
      });
    }
    for (let i = 0; i < MAX_FLOAT_TEXTS; i++) {
      this.texts.push({ active: false, x: 0, y: 0, vy: 0, life: 0, maxLife: 1, text: '', color: '#fff', scale: 1 });
    }
  }

  public clear(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) this.particles[i].active = false;
    for (let i = 0; i < MAX_FLOAT_TEXTS; i++) this.texts[i].active = false;
  }

  public spawn(opts: {
    x: number; y: number; vx: number; vy: number; life: number; size: number;
    sizeEnd?: number; color: string; alpha?: number; gravityScale?: number;
    kind?: Particle['kind']; rot?: number; rotSpeed?: number;
  }): void {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = opts.x; p.y = opts.y; p.vx = opts.vx; p.vy = opts.vy;
    p.life = opts.life; p.maxLife = opts.life;
    p.size = opts.size; p.sizeEnd = opts.sizeEnd ?? 0;
    p.color = opts.color; p.alpha = opts.alpha ?? 1;
    p.gravityScale = opts.gravityScale ?? 0;
    p.kind = opts.kind ?? 'circle';
    p.rot = opts.rot ?? 0; p.rotSpeed = opts.rotSpeed ?? 0;
  }

  public spawnText(x: number, y: number, text: string, color: string, scale = 1): void {
    const t = this.texts[this.textCursor];
    this.textCursor = (this.textCursor + 1) % MAX_FLOAT_TEXTS;
    t.active = true; t.x = x; t.y = y; t.vy = 2.6; t.life = 1.05; t.maxLife = 1.05;
    t.text = text; t.color = color; t.scale = scale;
  }

  public burstCoins(x: number, y: number): void {
    this.spawn({ x, y, vx: 0, vy: 0, life: 0.34, size: 0.35, sizeEnd: 1.5, color: '#fde047', alpha: 0.85, kind: 'ring' });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.2 + Math.random() * 3.8;
      this.spawn({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd + 1.5, life: 0.4 + Math.random() * 0.25, size: 0.16, sizeEnd: 0.02, color: i % 2 === 0 ? '#fde047' : '#ffffff', gravityScale: 0.4, kind: 'spark' });
    }
  }

  public burstFuel(x: number, y: number): void {
    this.spawn({ x, y, vx: 0, vy: 0, life: 0.45, size: 0.4, sizeEnd: 2.2, color: '#34d399', alpha: 0.9, kind: 'ring' });
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 4.5;
      this.spawn({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd + 2, life: 0.5 + Math.random() * 0.3, size: 0.22, sizeEnd: 0.03, color: i % 3 === 0 ? '#6ee7b7' : '#ef4444', gravityScale: 0.25 });
    }
  }

  public burstEnemyKO(x: number, y: number, color: string, isProp: boolean): void {
    this.spawn({ x, y, vx: 0, vy: 0, life: 0.38, size: 0.45, sizeEnd: 2.6, color, alpha: 0.95, kind: 'ring' });
    const count = isProp ? 16 : 22;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 3 + Math.random() * 7;
      this.spawn({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd + 3.5,
        life: 0.55 + Math.random() * 0.4,
        size: isProp ? 0.22 : 0.24,
        sizeEnd: 0.05,
        color: i % 3 === 0 ? '#fde047' : i % 2 === 0 ? color : '#ffffff',
        gravityScale: isProp ? 0.85 : 0.45,
        kind: isProp ? 'debris' : 'spark',
        rot: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 16,
      });
    }
  }

  public burstConfetti(x: number, y: number, count = 24): void {
    const colors = ['#fde047', '#38bdf8', '#f97316', '#4ade80', '#f43f5e', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 3.5 + Math.random() * 7.5;
      this.spawn({
        x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd + 4,
        life: 0.8 + Math.random() * 0.65, size: 0.22, sizeEnd: 0.14,
        color: colors[i % colors.length], gravityScale: 0.65, kind: 'confetti',
        rot: Math.random() * Math.PI, rotSpeed: (Math.random() - 0.5) * 14,
      });
    }
  }

  public burstCrashBlast(
    x: number,
    y: number,
    secondary = false,
    opts?: { theme?: CrashBlastTheme; primary?: string; secondaryColor?: string; hasPower?: boolean }
  ): void {
    const themed = Boolean(opts?.hasPower && opts?.theme && opts.theme !== 'default');
    const c1 = themed ? (opts!.primary ?? '#38bdf8') : '#fef08a';
    const c2 = themed ? (opts!.secondaryColor ?? '#0284c7') : '#f97316';
    const theme = opts?.theme ?? 'default';

    // Multi-layered shockwave rings
    this.spawn({ x, y, vx: 0, vy: 0, life: secondary ? 0.42 : 0.56, size: 0.5, sizeEnd: secondary ? 4.6 : 6.5, color: c1, alpha: 0.95, kind: 'ring' });
    this.spawn({ x, y, vx: 0, vy: 0, life: secondary ? 0.52 : 0.7, size: 0.35, sizeEnd: secondary ? 3.7 : 5.2, color: c2, alpha: 0.85, kind: 'ring' });

    // Core puffs (default fireball ONLY for non-powered classic)
    const fireCount = secondary ? 16 : 26;
    for (let i = 0; i < fireCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * (secondary ? 4.8 : 6.8);
      const col = themed
        ? i % 4 === 0
          ? '#ffffff'
          : i % 3 === 0
          ? c1
          : i % 2 === 0
          ? c2
          : c1
        : i % 4 === 0
        ? '#ffffff'
        : i % 3 === 0
        ? '#fde047'
        : i % 2 === 0
        ? '#f97316'
        : '#dc2626';
      this.spawn({
        x: x + (Math.random() - 0.5) * 0.8,
        y: y + (Math.random() - 0.5) * 0.6,
        vx: Math.cos(a) * spd,
        vy: Math.abs(Math.sin(a)) * spd + (theme === 'water' ? 2.6 : 1.4),
        life: 0.42 + Math.random() * 0.38,
        size: (secondary ? 0.52 : 0.68) + Math.random() * 0.42,
        sizeEnd: theme === 'water' ? 0.24 : 0.16,
        color: col,
        alpha: 0.92,
        gravityScale: theme === 'water' ? 0.35 : -0.14,
        kind: theme === 'water' || theme === 'rock' || theme === 'batarang' ? 'confetti' : 'circle',
      });
    }

    // Smoke / aura mist plumes
    const smokeCount = secondary ? 12 : 18;
    for (let i = 0; i < smokeCount; i++) {
      const a = Math.random() * Math.PI;
      const spd = 1.2 + Math.random() * 4.2;
      this.spawn({
        x: x + (Math.random() - 0.5) * 1.1,
        y: y + 0.25 + Math.random() * 0.5,
        vx: Math.cos(a) * spd * (i % 2 === 0 ? 1 : -1),
        vy: 1.8 + Math.random() * 3.8,
        life: 1.1 + Math.random() * 0.75,
        size: 0.45 + Math.random() * 0.3,
        sizeEnd: 1.65 + Math.random() * 0.5,
        color: themed
          ? theme === 'web'
            ? '#e2e8f0'
            : theme === 'water'
            ? '#38bdf8'
            : theme === 'doom_hex'
            ? '#052e16'
            : i % 2 === 0
            ? '#1f2937'
            : c2
          : i % 2 === 0
          ? '#1f2937'
          : '#334155',
        alpha: themed ? 0.58 : 0.72,
        gravityScale: -0.08,
      });
    }

    // Sharp flying sparks / shards
    const sparkCount = secondary ? 18 : 28;
    for (let i = 0; i < sparkCount; i++) {
      const a = Math.random() * Math.PI * 1.15 - 0.08;
      const spd = 5.5 + Math.random() * 10.5;
      this.spawn({
        x, y,
        vx: Math.cos(a) * spd * (i % 2 === 0 ? 1 : -1),
        vy: Math.abs(Math.sin(a)) * spd + 2.8,
        life: 0.55 + Math.random() * 0.45,
        size: 0.16 + Math.random() * 0.09,
        sizeEnd: 0.02,
        color: themed ? (i % 2 === 0 ? c1 : c2) : i % 2 === 0 ? '#fde047' : '#fb923c',
        alpha: 1,
        gravityScale: 0.78,
        kind: 'spark',
      });
    }
  }

  public update(dt: number, gravity: number): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.vy -= gravity * p.gravityScale * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.rotSpeed * dt;
    }
    for (let i = 0; i < MAX_FLOAT_TEXTS; i++) {
      const t = this.texts[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) { t.active = false; continue; }
      t.y += t.vy * dt;
      t.vy *= 0.94;
    }
  }
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  shakeX: number;
  shakeY: number;
  tilt?: number;
  letterbox?: number;
}

export interface RenderWeatherMote {
  x: number; y: number; size: number; speed: number; drift: number; alpha: number;
}

export class GameRenderer {
  private weatherMotes: RenderWeatherMote[] = [];
  private clouds: Array<{ x: number; y: number; scale: number; speed: number }> = [];
  private stars: Array<{ x: number; y: number; r: number; twinkle: number }> = [];
  private birds: Array<{ x: number; y: number; speed: number; phase: number }> = [];
  private buildings: Array<{ w: number; h: number; lit: number }> = [];
  private terrainXs = new Float32Array(260);
  private terrainYs = new Float32Array(260);

  private gradCacheKey = '';
  private skyGrad: CanvasGradient | null = null;
  private hazeGrad: CanvasGradient | null = null;
  private bodyGrad: CanvasGradient | null = null;
  private sunHaloGrad: CanvasGradient | null = null;
  private sunBloomGrad: CanvasGradient | null = null;
  private vigLightGrad: CanvasGradient | null = null;
  private vigDarkGrad: CanvasGradient | null = null;
  private crashRedVigGrad: CanvasGradient | null = null;
  private headlightSoftGrad: CanvasGradient | null = null;
  private headlightBrightGrad: CanvasGradient | null = null;
  private nitroFlameGrad: CanvasGradient | null = null;
  private unitGradZoom = 0;
  private meteors: Array<{ seed: number; period: number; offset: number; y: number; speed: number }> = [
    { seed: 1, period: 7.5, offset: 0.4, y: 0.14, speed: 1.0 },
    { seed: 2, period: 11.2, offset: 4.1, y: 0.24, speed: 1.25 },
    { seed: 3, period: 9.3, offset: 2.0, y: 0.1, speed: 0.9 },
  ];
  private skyCraft: Array<{ y: number; speed: number; dir: number; phase: number; size: number }> = [
    { y: 0.22, speed: 0.062, dir: 1, phase: 0.3, size: 1.0 },
    { y: 0.31, speed: 0.041, dir: -1, phase: 2.1, size: 0.72 },
  ];

  constructor() {
    for (let i = 0; i < 72; i++) {
      this.weatherMotes.push({
        x: Math.random(), y: Math.random(),
        size: 1.5 + Math.random() * 2.8,
        speed: 0.08 + Math.random() * 0.22,
        drift: (Math.random() - 0.5) * 0.09,
        alpha: 0.25 + Math.random() * 0.6,
      });
    }
    for (let i = 0; i < 11; i++) {
      this.clouds.push({ x: Math.random() * 1.4 - 0.2, y: 0.1 + Math.random() * 0.34, scale: 0.65 + Math.random() * 0.9, speed: 0.005 + Math.random() * 0.009 });
    }
    for (let i = 0; i < 110; i++) {
      this.stars.push({ x: hash1D(i * 17.3), y: hash1D(i * 31.7) * 0.72, r: 0.8 + hash1D(i * 53.1) * 1.8, twinkle: hash1D(i * 71.9) * Math.PI * 2 });
    }
    for (let i = 0; i < 6; i++) {
      this.birds.push({ x: Math.random(), y: 0.14 + Math.random() * 0.24, speed: 0.025 + Math.random() * 0.02, phase: Math.random() * Math.PI * 2 });
    }
    for (let i = 0; i < 36; i++) {
      this.buildings.push({ w: 38 + Math.floor(hash1D(i * 2.7) * 44), h: 75 + Math.floor(hash1D(i * 5.9) * 195), lit: Math.floor(hash1D(i * 9.3) * 3) });
    }
  }

  private ensureGradients(ctx: CanvasRenderingContext2D, w: number, h: number, map: MapDef): void {
    const key = `${map.id}:${w}:${h}`;
    if (this.gradCacheKey === key && this.skyGrad && this.hazeGrad && this.bodyGrad && this.sunHaloGrad) return;
    this.gradCacheKey = key;

    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.92);
    sky.addColorStop(0, map.skyTop);
    sky.addColorStop(0.55, map.skyMid);
    sky.addColorStop(1, map.skyBottom);
    this.skyGrad = sky;

    const haze = ctx.createLinearGradient(0, h * 0.52, 0, h * 0.9);
    haze.addColorStop(0, 'rgba(255,255,255,0)');
    haze.addColorStop(1, map.hazeColor);
    this.hazeGrad = haze;

    const body = ctx.createLinearGradient(0, h * 0.4, 0, h);
    body.addColorStop(0, map.dirtTop);
    body.addColorStop(0.55, map.dirtMid);
    body.addColorStop(1, map.dirtDeep);
    this.bodyGrad = body;

    const sx = w * map.sunPos.x;
    const sy = h * map.sunPos.y;
    const sr = Math.min(w, h) * 0.072;
    const halo = ctx.createRadialGradient(sx, sy, sr * 0.4, sx, sy, sr * 3.8);
    halo.addColorStop(0, map.sunGlow);
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    this.sunHaloGrad = halo;

    const bloom = ctx.createRadialGradient(w * 0.78, h * 0.18, 12, w * 0.78, h * 0.18, Math.max(w, h) * 0.46);
    bloom.addColorStop(0, map.sunGlow);
    bloom.addColorStop(1, 'rgba(255,255,255,0)');
    this.sunBloomGrad = bloom;

    const vigL = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.36, w * 0.5, h * 0.5, Math.max(w, h) * 0.76);
    vigL.addColorStop(0, 'rgba(10, 15, 24, 0)');
    vigL.addColorStop(1, 'rgba(10, 15, 24, 0.22)');
    this.vigLightGrad = vigL;

    const vigD = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
    vigD.addColorStop(0, 'rgba(5, 8, 16, 0)');
    vigD.addColorStop(1, 'rgba(5, 8, 16, 0.36)');
    this.vigDarkGrad = vigD;

    const crashVig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    crashVig.addColorStop(0, 'rgba(185, 28, 28, 0)');
    crashVig.addColorStop(1, 'rgba(185, 28, 28, 0.5)');
    this.crashRedVigGrad = crashVig;
  }

  private ensureUnitGradients(ctx: CanvasRenderingContext2D, zoom: number): void {
    const qz = Math.round(zoom);
    if (this.unitGradZoom === qz && this.headlightSoftGrad && this.headlightBrightGrad && this.nitroFlameGrad) return;
    this.unitGradZoom = qz;

    const hSoft = ctx.createLinearGradient(0, 0, qz * 6.5, 0);
    hSoft.addColorStop(0, 'rgba(254, 249, 195, 0.14)');
    hSoft.addColorStop(1, 'rgba(254, 249, 195, 0)');
    this.headlightSoftGrad = hSoft;

    const hBright = ctx.createLinearGradient(0, 0, qz * 10.5, 0);
    hBright.addColorStop(0, 'rgba(254, 249, 195, 0.32)');
    hBright.addColorStop(1, 'rgba(254, 249, 195, 0)');
    this.headlightBrightGrad = hBright;

    const nitro = ctx.createLinearGradient(0, 0, -qz * 2.4, 0);
    nitro.addColorStop(0, '#ffffff');
    nitro.addColorStop(0.28, '#38bdf8');
    nitro.addColorStop(0.7, '#2563eb');
    nitro.addColorStop(1, 'rgba(37, 99, 235, 0)');
    this.nitroFlameGrad = nitro;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    time: number,
    mapId: MapId,
    vehicleId: VehicleId,
    physics: PhysicsState,
    camera: CameraState,
    pickups: PickupItem[],
    props: ScenicProp[],
    obstacles: Obstacle[],
    projectiles: Projectile[],
    boostPads: BoostPad[],
    laserVfx: LaserBeamVfx,
    shockwaveVfx: ShockwaveVfx,
    selectedPower: PowerType,
    particles: ParticleSystem,
    isTitleMode: boolean,
    springPads: SpringPad[] = [],
    graphicsQuality: GraphicsQuality = 'high',
    crash: CrashSequenceState | null = null,
    motionEffects = true,
    characterId: CharacterId = 'classic',
    lightningBolts: LightningBoltVfx[] = [],
    gfxOpts?: {
      realisticGraphics?: boolean;
      bloomFx?: boolean;
      hitFlashFx?: boolean;
      dlssMobile?: DlssMobileMode;
      rival?: RivalRacerState | null;
      boarding?: BoardingState | null;
      boss?: BossBattleState | null;
      zombieState?: ZombieModeState | null;
    }
  ): void {
    const realistic = (gfxOpts?.realisticGraphics ?? true) && graphicsQuality !== 'low';
    const bloomFx = gfxOpts?.bloomFx ?? true;
    const hitFlashFx = gfxOpts?.hitFlashFx ?? true;
    const rival = gfxOpts?.rival ?? null;
    const map = MAPS[mapId];
    const vehicle = VEHICLES[vehicleId];
    this.ensureGradients(ctx, width, height, map);
    this.ensureUnitGradients(ctx, camera.zoom);

    this.drawSky(ctx, width, height, map, time, camera.x, graphicsQuality);

    if (map.hasCitySkyline) {
      this.drawCitySkyline(ctx, width, height, camera.x * 0.14, time);
    } else {
      this.drawParallaxLayer(ctx, width, height, camera.x * 0.08, 0.56, 56, 0.0032, map.mountainFar, 1.3);
      this.drawParallaxLayer(ctx, width, height, camera.x * 0.18, 0.65, 48, 0.0046, map.mountainMid, 4.7);
    }
    this.drawParallaxLayer(ctx, width, height, camera.x * 0.32, 0.74, 38, 0.0064, map.mountainNear, 8.9);
    // Atmospheric giant creepy creatures walking across the foggy ridges
    drawCreepyWalkers(ctx, width, height, camera.x, time, map);

    ctx.fillStyle = this.hazeGrad!;
    ctx.fillRect(0, height * 0.52, width, height * 0.38);

    const cx = width * (isTitleMode ? 0.5 : 0.36) + camera.shakeX;
    const cy = height * (isTitleMode ? 0.54 : 0.56) + camera.shakeY;
    const zoom = camera.zoom;
    const toScreenX = (wx: number) => cx + (wx - camera.x) * zoom;
    const toScreenY = (wy: number) => cy - (wy - camera.y) * zoom;
    const worldLeft = camera.x - cx / zoom - 4;
    const worldRight = camera.x + (width - cx) / zoom + 4;

    this.drawProps(ctx, props, map, worldLeft, worldRight, toScreenX, toScreenY, zoom, time);
    this.drawTerrain(ctx, width, height, mapId, map, worldLeft, worldRight, toScreenX, toScreenY, zoom, time, graphicsQuality);
    this.drawBoostPads(ctx, boostPads, mapId, worldLeft, worldRight, toScreenX, toScreenY, zoom, time);
    this.drawSpringPads(ctx, springPads, mapId, worldLeft, worldRight, toScreenX, toScreenY, zoom, time);
    this.drawPickups(ctx, pickups, worldLeft, worldRight, toScreenX, toScreenY, zoom, time);
    this.drawObstacles(ctx, obstacles, worldLeft, worldRight, toScreenX, toScreenY, zoom, time);
    // Live chasing zombies in Zombies gameplay mode
    if (gfxOpts?.zombieState?.active && !isTitleMode) {
      drawChasingZombies(ctx, gfxOpts.zombieState.zombies, worldLeft, worldRight, toScreenX, toScreenY, zoom, time);
    }
    // Live invited Google friend rival racer gliding alongside you on the same track
    if (rival && !isTitleMode) {
      this.drawRivalVehicle(ctx, rival, mapId, toScreenX, toScreenY, zoom, time);
    }

    const boarding = gfxOpts?.boarding ?? null;
    const boss = gfxOpts?.boss ?? null;
    const isBoarding = Boolean(boarding && boarding.active);
    const isRepairing = Boolean(boss && boss.phase === 'car_repair_cine');
    const isOnFootOrFinisher = Boolean(
      boss && (boss.phase === 'phase2_onfoot' || boss.phase === 'finisher_cine')
    );
    const hideCockpitDriver = isTitleMode || isBoarding || isOnFootOrFinisher || isRepairing;

    const camTilt = camera.tilt ?? 0;
    if (Math.abs(camTilt) > 0.001) {
      ctx.save();
      ctx.translate(width * 0.5, height * 0.5);
      ctx.rotate(camTilt);
      ctx.translate(-width * 0.5, -height * 0.5);
    }

    if (isRepairing && boss) {
      // 3-second Hero Magic Car Repair Sequence + boarding back into the driver's seat!
      const p = Math.max(0, Math.min(1, boss.repair.elapsed / Math.max(0.01, boss.repair.duration)));
      const ch = CHARACTERS[characterId] ?? CHARACTERS.classic;
      const activity = getHeroIdleActivity(characterId);
      const carX = boss.wreckedCar.x;
      const liftY = Math.sin(Math.min(1, p / 0.72) * Math.PI) * 0.75;
      const carY = boss.wreckedCar.y + liftY;
      const carAngle = boss.wreckedCar.angle * Math.max(0, 1 - p / 0.65);

      if (p < 0.68) {
        drawWreckedCar(
          ctx,
          { active: true, x: carX, y: carY, angle: carAngle, smokeTimer: 0 },
          toScreenX,
          toScreenY,
          zoom,
          time
        );
      } else {
        // Crossfade into pristine repaired vehicle!
        this.drawGroundShadow(ctx, physics, vehicle, mapId, toScreenX, toScreenY, zoom);
        this.drawVehicle(ctx, physics, vehicle, map, selectedPower, toScreenX, toScreenY, zoom, time, null, characterId, true);
      }

      const heroStandX = carX - Math.max(2.3, vehicle.chassisWidth * 0.65);
      const heroStandY = getTerrainHeight(mapId, heroStandX);
      if (p < 0.72) {
        drawStandingCharacter(ctx, ch, activity, toScreenX(heroStandX), toScreenY(heroStandY), zoom * 0.96, time);
      } else {
        const boardT = (p - 0.72) / 0.28;
        const seat = computeSeatWorldPos(
          physics.x,
          physics.y,
          physics.angle,
          vehicle.driverOffsetX,
          vehicle.driverOffsetY
        );
        const pose = computeBoardingPose(boardT, heroStandX, heroStandY, seat.x, seat.y, 'jump');
        drawStandingCharacter(
          ctx,
          ch,
          activity,
          toScreenX(pose.x),
          toScreenY(pose.y),
          zoom * 0.94,
          time,
          {
            angle: pose.angle,
            scaleX: pose.scaleX,
            scaleY: pose.scaleY,
            alpha: pose.alpha,
            isBoarding: true,
            boardingPhase: pose.phase,
            boardingStyle: 'jump',
            portalAlpha: pose.portalAlpha,
          }
        );
      }

      drawMagicCarRepair(
        ctx,
        toScreenX(carX),
        toScreenY(carY),
        toScreenX(heroStandX),
        toScreenY(heroStandY),
        zoom,
        p,
        boss.repair.heroPowerColor,
        boss.repair.heroSecondary,
        time
      );
    } else if (isOnFootOrFinisher && boss) {
      // Phase 2: burning wrecked car behind hero + hero standing/running/jumping on foot!
      drawWreckedCar(ctx, boss.wreckedCar, toScreenX, toScreenY, zoom, time);
      const ch = CHARACTERS[characterId] ?? CHARACTERS.classic;
      const activity = getHeroIdleActivity(characterId);
      const heroSX = toScreenX(boss.onFoot.x);
      const heroSY = toScreenY(boss.onFoot.y);
      const bobScaleY = boss.onFoot.grounded
        ? 1 + Math.sin(boss.onFoot.animTime * 14) * (Math.abs(boss.onFoot.vx) > 0.5 ? 0.06 : 0.02)
        : 1.09;
      ctx.save();
      if (boss.onFoot.facing < 0) {
        ctx.translate(heroSX, heroSY);
        ctx.scale(-1, 1);
        drawStandingCharacter(ctx, ch, activity, 0, 0, zoom * 0.96, time, {
          scaleX: 1 / bobScaleY,
          scaleY: bobScaleY,
        });
      } else {
        drawStandingCharacter(ctx, ch, activity, heroSX, heroSY, zoom * 0.96, time, {
          scaleX: 1 / bobScaleY,
          scaleY: bobScaleY,
        });
      }
      ctx.restore();
      if (boss.onFoot.hurtFlash > 0.05) {
        ctx.fillStyle = `rgba(239, 68, 68, ${boss.onFoot.hurtFlash * 0.5})`;
        ctx.beginPath();
        ctx.arc(heroSX, heroSY - zoom * 0.8, zoom * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      this.drawGroundShadow(ctx, physics, vehicle, mapId, toScreenX, toScreenY, zoom);
      this.drawVehicle(ctx, physics, vehicle, map, selectedPower, toScreenX, toScreenY, zoom, time, crash, characterId, hideCockpitDriver);
    }

    // Draw standing hero performing signature idle activity outside car (Title) or animating into seat (Boarding)
    if (isTitleMode || isBoarding) {
      const ch = CHARACTERS[characterId] ?? CHARACTERS.classic;
      const activity = getHeroIdleActivity(characterId);
      if (isTitleMode) {
        const heroWx = getStandingHeroWorldX(physics.x, vehicle.chassisWidth);
        const heroWy = getTerrainHeight(mapId, heroWx);
        drawStandingCharacter(ctx, ch, activity, toScreenX(heroWx), toScreenY(heroWy), zoom * 0.96, time);
      } else if (boarding) {
        const progress = Math.min(1, boarding.elapsed / Math.max(0.05, boarding.duration));
        const seat = computeSeatWorldPos(
          physics.x,
          physics.y,
          physics.angle,
          vehicle.driverOffsetX,
          vehicle.driverOffsetY
        );
        const pose = computeBoardingPose(progress, boarding.startX, boarding.startY, seat.x, seat.y, boarding.style);
        drawStandingCharacter(
          ctx,
          ch,
          activity,
          toScreenX(pose.x),
          toScreenY(pose.y),
          zoom * 0.94,
          time,
          {
            angle: pose.angle,
            scaleX: pose.scaleX,
            scaleY: pose.scaleY,
            alpha: pose.alpha,
            isBoarding: true,
            boardingPhase: pose.phase,
            boardingStyle: boarding.style,
            portalAlpha: pose.portalAlpha,
          }
        );
      }
    }

    // Draw giant MCU villain boss, attacks, and on-foot hero power bolts
    if (boss && !isTitleMode && boss.phase !== 'inactive' && boss.phase !== 'defeated') {
      drawGiantBoss(ctx, boss, toScreenX, toScreenY, zoom);
      drawBossProjectiles(ctx, boss.projectiles, toScreenX, toScreenY, zoom);
      drawHeroPowerBolts(ctx, boss.heroBolts, toScreenX, toScreenY, zoom);
    }

    // Crash sequence overlays: detached damaged tyres, flying debris, ejected injured driver & blast bloom
    if (crash && crash.active) {
      this.drawCrashDebris(ctx, crash, toScreenX, toScreenY, zoom);
      this.drawDetachedTyres(ctx, crash, vehicle, mapId, toScreenX, toScreenY, zoom, time);
      this.drawInjuredDriver(ctx, crash, vehicle, mapId, toScreenX, toScreenY, zoom, time, characterId);
      this.drawCrashBlastBloom(ctx, crash, toScreenX, toScreenY, zoom);
    }

    if (Math.abs(camTilt) > 0.001) {
      ctx.restore();
    }

    // 3-beat cinematic finisher beam, speed lines, shatter flash & cinema letterbox bars
    if (boss && !isTitleMode && boss.phase === 'finisher_cine') {
      drawFinisherCinematicOverlay(
        ctx,
        width,
        height,
        boss,
        toScreenX(boss.onFoot.x),
        toScreenY(boss.onFoot.y),
        toScreenX(boss.x),
        toScreenY(boss.y),
        camera.letterbox ?? 0
      );
    }

    // Instant Realistic Graphics pass (100% cached gradients, zero allocations!)
    if (realistic) {
      this.drawRealisticPass(ctx, width, height, map, physics, toScreenX, toScreenY, zoom, time, bloomFx);
    }

    // Active combat VFX with additive bloom double-draw pass
    if (bloomFx && (shockwaveVfx.active || projectiles.length > 0 || laserVfx.active || lightningBolts.length > 0)) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.28;
      if (shockwaveVfx.active) {
        this.drawShockwave(ctx, shockwaveVfx, toScreenX, toScreenY, zoom);
      }
      this.drawProjectiles(ctx, projectiles, toScreenX, toScreenY, zoom, time, false);
      if (laserVfx.active) {
        this.drawLaserBeam(ctx, laserVfx, toScreenX, toScreenY, zoom);
      }
      if (lightningBolts.length > 0) {
        this.drawLightningBolts(ctx, lightningBolts, toScreenX, toScreenY, zoom);
      }
      ctx.restore();
    }
    if (shockwaveVfx.active) {
      this.drawShockwave(ctx, shockwaveVfx, toScreenX, toScreenY, zoom);
    }
    this.drawProjectiles(ctx, projectiles, toScreenX, toScreenY, zoom, time, bloomFx);
    if (laserVfx.active) {
      this.drawLaserBeam(ctx, laserVfx, toScreenX, toScreenY, zoom);
    }
    if (lightningBolts.length > 0) {
      this.drawLightningBolts(ctx, lightningBolts, toScreenX, toScreenY, zoom);
    }

    this.drawParticles(ctx, particles, toScreenX, toScreenY, zoom);
    this.drawFloatingTexts(ctx, particles, toScreenX, toScreenY);
    if (graphicsQuality !== 'low') {
      this.drawWeatherOverlay(ctx, width, height, map, time, graphicsQuality);
    }

    if (motionEffects && (physics.nitroActive || physics.boostPadTimer > 0 || physics.speedKmh > 74)) {
      const a = physics.nitroActive || physics.boostPadTimer > 0 ? 0.4 : Math.min(0.26, (physics.speedKmh - 74) * 0.008);
      this.drawSpeedLines(ctx, width, height, a, time);
    }

    // Injury / crash flash & dramatic pulsing vignette (using cached gradient)
    if (crash && crash.active) {
      const whiteFlash = Math.max(crash.blastFlash * 0.65, crash.secondaryBlastFlash * 0.45);
      if (whiteFlash > 0.02) {
        ctx.fillStyle = `rgba(255, 245, 200, ${whiteFlash.toFixed(2)})`;
        ctx.fillRect(0, 0, width, height);
      }
      if (crash.elapsed > 0.35 && this.crashRedVigGrad) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 6.5);
        ctx.globalAlpha = (0.55 + pulse * 0.45) * Math.min(1, (crash.elapsed - 0.35) * 1.4);
        ctx.fillStyle = this.crashRedVigGrad;
        ctx.fillRect(0, 0, width, height);
        ctx.globalAlpha = 1;
      }
    } else if (hitFlashFx && (physics.hurtFlash > 0.02 || (gfxOpts?.zombieState?.characterHitFlash ?? 0) > 0.02)) {
      const flashAlpha = Math.max(
        physics.hurtFlash * 0.28,
        (gfxOpts?.zombieState?.characterHitFlash ?? 0) * 0.34
      );
      ctx.fillStyle = `rgba(239, 68, 68, ${flashAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  private drawRealisticPass(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    map: MapDef,
    physics: PhysicsState,
    toScreenX: (x: number) => number,
    toScreenY: (y: number) => number,
    zoom: number,
    time: number,
    bloomFx: boolean
  ): void {
    const isDark = map.hasCitySkyline || map.weather === 'stars' || map.hasAurora || map.weather === 'neon_rain';
    const coneLen = zoom * (isDark ? 10.5 : 6.2);
    const vx = toScreenX(physics.x + Math.cos(physics.angle) * 1.5);
    const vy = toScreenY(physics.y + Math.sin(physics.angle) * 1.5);
    ctx.save();
    ctx.translate(vx, vy);
    ctx.rotate(-physics.angle);
    ctx.fillStyle = isDark ? this.headlightBrightGrad! : this.headlightSoftGrad!;
    ctx.beginPath();
    ctx.moveTo(0, -zoom * 0.25);
    ctx.lineTo(coneLen, -zoom * 1.85);
    ctx.lineTo(coneLen, zoom * 1.45);
    ctx.lineTo(0, zoom * 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (bloomFx && this.sunBloomGrad) {
      const sunPulse = 0.16 + 0.05 * Math.sin(time * 0.9);
      ctx.globalAlpha = sunPulse;
      ctx.fillStyle = this.sunBloomGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    const vig = isDark ? this.vigDarkGrad : this.vigLightGrad;
    if (vig) {
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private drawRivalVehicle(
    ctx: CanvasRenderingContext2D,
    rival: RivalRacerState,
    mapId: MapId,
    toScreenX: (x: number) => number,
    toScreenY: (y: number) => number,
    zoom: number,
    time: number
  ): void {
    const rv = VEHICLES[rival.vehicleId] ?? VEHICLES.trail_buggy;
    const rc = CHARACTERS[rival.characterId] ?? CHARACTERS.classic;
    const rx = rival.distance;
    const ang = rival.angle || 0;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const groundAtCenter = getTerrainHeight(mapId, rx);
    const minBodyY = groundAtCenter + rv.rideHeight + rv.wheelRadius * 0.35;
    const ry = Number.isFinite(rival.y) && rival.y > groundAtCenter + 0.2 ? Math.max(rival.y, minBodyY - 0.6) : minBodyY;

    const sx = toScreenX(rx);
    const sy = toScreenY(ry);

    // Compute realistic wheel hub positions hugging the terrain right beneath the rival's chassis
    const rearWx = rx + rv.rearWheelOffset * cosA;
    const frontWx = rx + rv.frontWheelOffset * cosA;
    const rearAttachY = ry + rv.rearWheelOffset * sinA - rv.rideHeight;
    const frontAttachY = ry + rv.frontWheelOffset * sinA - rv.rideHeight;
    const rearWy = Math.max(rearAttachY, getTerrainHeight(mapId, rearWx) + rv.wheelRadius * 0.96);
    const frontWy = Math.max(frontAttachY, getTerrainHeight(mapId, frontWx) + rv.wheelRadius * 0.96);
    const wheelAngle = rx / Math.max(0.25, rv.wheelRadius);

    ctx.save();
    ctx.globalAlpha = rival.status === 'crashed' ? 0.62 : 0.93;

    // Ground contact shadow + subtle cyan friend ring so both racers stay easy to read
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(sx, toScreenY(groundAtCenter) + 2, rv.chassisWidth * 0.56 * zoom, Math.max(4, zoom * 0.22), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sx, toScreenY(groundAtCenter) + 2, rv.chassisWidth * 0.58 * zoom, Math.max(5, zoom * 0.26), 0, 0, Math.PI * 2);
    ctx.stroke();

    // Suspension struts / anti-grav tethers connecting chassis to both full wheels
    const drawRivalStrut = (localX: number, wx: number, wy: number) => {
      const mountX = toScreenX(rx + localX * cosA);
      const mountY = toScreenY(ry + localX * sinA);
      const hubX = toScreenX(wx);
      const hubY = toScreenY(wy);
      if (rv.silhouette === 'spaceship') {
        ctx.save();
        ctx.strokeStyle = rv.glowColor ?? '#38bdf8';
        ctx.globalAlpha = 0.5 + Math.sin(time * 12) * 0.14;
        ctx.lineWidth = Math.max(3, zoom * 0.2);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(mountX, mountY);
        ctx.lineTo(hubX, hubY);
        ctx.stroke();
        ctx.restore();
        return;
      }
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = Math.max(2.5, zoom * 0.12);
      ctx.beginPath();
      ctx.moveTo(sx, toScreenY(ry - 0.12));
      ctx.lineTo(hubX, hubY);
      ctx.stroke();
      ctx.strokeStyle = rv.accentColor;
      ctx.lineWidth = Math.max(1.8, zoom * 0.075);
      ctx.beginPath();
      ctx.moveTo(mountX, mountY);
      ctx.lineTo(hubX, hubY);
      ctx.stroke();
    };
    drawRivalStrut(rv.rearWheelOffset, rearWx, rearWy);
    drawRivalStrut(rv.frontWheelOffset, frontWx, frontWy);

    // Full hero driver + full chassis silhouette
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-ang);

    if (rv.glowColor) {
      ctx.fillStyle = rv.glowColor;
      ctx.globalAlpha = 0.24;
      ctx.beginPath();
      ctx.ellipse(0, zoom * 0.4, rv.chassisWidth * 0.44 * zoom, zoom * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = rival.status === 'crashed' ? 0.62 : 0.93;
    }

    drawCharacterBust(ctx, rc, rv.driverOffsetX * zoom, -rv.driverOffsetY * zoom, zoom, time, {
      headAngle: ang * 0.35,
      speedRatio: Math.min(1, rival.speedKmh / 110),
      drawTorso: true,
      drawCape: true,
    });

    // Draw the exact full vehicle silhouette (cars, bikes, spaceships, trucks, F1, etc.)
    const dummyPhysics = {
      x: rx,
      y: ry,
      angle: ang,
      vx: rival.speedKmh / 3.6,
      vy: 0,
      head: { angle: ang * 0.35 },
    } as PhysicsState;
    this.drawChassisSilhouette(ctx, rv, dummyPhysics, zoom);

    ctx.restore();

    // Draw BOTH full spinning wheels with lugs, brake rotors, calipers & rims
    this.drawWheel(ctx, rearWx, rearWy, wheelAngle, rv, toScreenX, toScreenY, zoom);
    this.drawWheel(ctx, frontWx, frontWy, wheelAngle, rv, toScreenX, toScreenY, zoom);

    ctx.restore();

    // Crisp floating friend nameplate above full rival car & hero
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelY = sy - zoom * 2.15;
    const statusTag = rival.status === 'crashed' ? 'OUT' : rival.status === 'waiting' ? 'READY' : `${Math.round(rival.distance)}m`;
    const label = `${rival.name.slice(0, 14)} · ${statusTag}`;
    ctx.font = '800 12px "Barlow Condensed", sans-serif';
    const tw = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(8, 15, 28, 0.86)';
    ctx.strokeStyle = rival.status === 'crashed' ? '#fb923c' : '#22d3ee';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(sx - tw / 2, labelY - 10, tw, 20, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rival.status === 'crashed' ? '#fdba74' : '#67e8f9';
    ctx.fillText(label, sx, labelY + 0.5);
    ctx.restore();
  }

  private drawSky(ctx: CanvasRenderingContext2D, w: number, h: number, map: MapDef, time: number, camX: number, graphicsQuality: GraphicsQuality): void {
    ctx.fillStyle = this.skyGrad!;
    ctx.fillRect(0, 0, w, h);

    if (map.weather === 'stars' || map.hasCitySkyline) {
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const a = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.4 + s.twinkle));
        ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (map.weather === 'stars') {
        const ex = w * 0.2;
        const ey = h * 0.22;
        const er = Math.min(w, h) * 0.068;
        ctx.fillStyle = '#2563eb';
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(147, 197, 253, 0.45)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }

    // Animated Arctic Aurora ribbons!
    if (map.hasAurora) {
      ctx.save();
      for (let band = 0; band < 3; band++) {
        ctx.beginPath();
        const baseY = h * (0.18 + band * 0.07);
        ctx.moveTo(0, baseY);
        for (let sx = 0; sx <= w; sx += 40) {
          const wave = Math.sin(sx * 0.008 + time * (0.6 + band * 0.2) + band * 2) * 28;
          ctx.lineTo(sx, baseY + wave);
        }
        ctx.strokeStyle = band === 0 ? 'rgba(52, 211, 153, 0.24)' : band === 1 ? 'rgba(56, 189, 248, 0.2)' : 'rgba(167, 139, 250, 0.16)';
        ctx.lineWidth = 36 - band * 8;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      ctx.restore();
    }

    // MCU Map Sky Flair: Bifrost Rainbow Ribbon
    if (map.hasBifrost) {
      ctx.save();
      const colors = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#a855f7'];
      colors.forEach((col, idx) => {
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(0, h * (0.48 - idx * 0.015));
        ctx.quadraticCurveTo(
          w * 0.45,
          h * (0.04 + idx * 0.018) + Math.sin(time * 0.7 + idx) * 14,
          w,
          h * (0.34 + idx * 0.012)
        );
        ctx.stroke();
      });
      ctx.restore();
    }

    // MCU Map Sky Flair: Quantum Subatomic Rings
    if (map.hasQuantumRings) {
      ctx.save();
      const qx = w * 0.52;
      const qy = h * 0.34;
      for (let i = 0; i < 4; i++) {
        const pulse = (Math.sin(time * 1.4 + i * 1.2) * 0.5 + 0.5) * 18;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(45, 212, 191, 0.28)' : 'rgba(244, 114, 182, 0.26)';
        ctx.lineWidth = 3 + (i % 2) * 2;
        ctx.beginPath();
        ctx.ellipse(
          qx,
          qy,
          Math.min(w, h) * (0.14 + i * 0.09) + pulse,
          Math.min(w, h) * (0.06 + i * 0.04) + pulse * 0.4,
          Math.sin(time * 0.25 + i) * 0.12,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    // MCU Map Sky Flair: Mirror Dimension Prism Shards
    if (map.hasMirrorShards) {
      ctx.save();
      for (let i = 0; i < 7; i++) {
        const px = ((((i * 0.17 + 0.05) - camX * 0.0008 + time * 0.004) % 1.2) + 1.2) % 1.2 - 0.1;
        const py = 0.14 + (i % 3) * 0.12 + Math.sin(time * 0.9 + i * 1.7) * 0.03;
        ctx.save();
        ctx.translate(px * w, py * h);
        ctx.rotate(time * 0.12 * (i % 2 === 0 ? 1 : -1) + i);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(52, 211, 153, 0.14)' : 'rgba(250, 204, 21, 0.12)';
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(110, 231, 183, 0.42)' : 'rgba(253, 224, 71, 0.4)';
        ctx.lineWidth = 1.6;
        const sz = 24 + (i % 3) * 14;
        ctx.beginPath();
        ctx.moveTo(0, -sz);
        ctx.lineTo(sz * 0.85, -sz * 0.1);
        ctx.lineTo(sz * 0.3, sz);
        ctx.lineTo(-sz * 0.75, sz * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // Sun / Celestial Disc + Halo + Volumetric Sun Shafts
    const sx = w * map.sunPos.x;
    const sy = h * map.sunPos.y;
    const sr = Math.min(w, h) * 0.072;

    if (graphicsQuality === 'high' && !map.hasDarknessLights && !map.hasCitySkyline) {
      ctx.save();
      ctx.globalAlpha = 0.085;
      ctx.fillStyle = map.sunColor;
      for (let r = 0; r < 4; r++) {
        const ang = 0.55 + r * 0.28 + Math.sin(time * 0.2 + r) * 0.04;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(ang - 0.08) * w, sy + Math.sin(ang - 0.08) * w);
        ctx.lineTo(sx + Math.cos(ang + 0.08) * w, sy + Math.sin(ang + 0.08) * w);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.fillStyle = this.sunHaloGrad!;
    ctx.beginPath();
    ctx.arc(sx, sy, sr * 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = map.sunColor;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();

    // Synthwave stripes on Neo Tokyo sun
    if (map.hasCitySkyline) {
      ctx.fillStyle = map.skyMid;
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(sx - sr, sy + sr * (0.12 + i * 0.2), sr * 2, 3 + i * 1.6);
      }
    }

    // Animated volumetric sunlit clouds (two-tone realistic shading)
    if (!map.hasDarknessLights && !map.hasCitySkyline) {
      const topCol = map.propKind === 'canyon' ? 'rgba(255,244,224,0.68)' : 'rgba(255,255,255,0.78)';
      const botCol = map.propKind === 'canyon' ? 'rgba(234,179,138,0.4)' : 'rgba(148,163,184,0.34)';
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        const cx = ((((c.x + time * c.speed - camX * 0.0012) % 1.4) + 1.4) % 1.4 - 0.2) * w;
        const cy = c.y * h;
        const r = 24 * c.scale;
        ctx.fillStyle = botCol;
        ctx.beginPath();
        ctx.arc(cx, cy + 5, r * 0.96, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.9, cy - r * 0.14 + 5, r * 0.82, 0, Math.PI * 2);
        ctx.arc(cx + r * 1.75, cy + r * 0.12 + 5, r * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = topCol;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.9, cy - r * 0.25, r * 0.85, 0, Math.PI * 2);
        ctx.arc(cx + r * 1.75, cy + r * 0.05, r * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Animated shooting stars / meteors streaking across night, space & cosmic maps
    if (map.weather === 'stars' || map.hasCitySkyline || map.hasAurora || map.hasQuantumRings || map.hasBifrost) {
      for (let i = 0; i < this.meteors.length; i++) {
        const m = this.meteors[i];
        const cycle = (time + m.offset) % m.period;
        if (cycle < 1.25) {
          const p = cycle / 1.25;
          const mx = (1.1 - p * 1.35 * m.speed) * w;
          const my = (m.y + p * 0.26) * h;
          ctx.strokeStyle = `rgba(224, 242, 254, ${(1 - p) * 0.85})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(mx + 68, my - 19);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(mx, my, 2.4 * (1 - p * 0.4), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Animated patrolling sky jets / quinjets with vapor contrails & blinking beacon lights
    if (graphicsQuality !== 'low') {
      for (let i = 0; i < this.skyCraft.length; i++) {
        const sc = this.skyCraft[i];
        const raw = (time * sc.speed * sc.dir + sc.phase) % 1.35;
        const norm = raw < 0 ? raw + 1.35 : raw;
        const sx2 = (sc.dir > 0 ? norm - 0.15 : 1.2 - norm) * w;
        const sy2 = sc.y * h + Math.sin(time * 0.9 + sc.phase) * 7;
        const len = 18 * sc.size;
        // Soft vapor contrail
        ctx.strokeStyle = map.hasCitySkyline ? 'rgba(56, 189, 248, 0.28)' : 'rgba(255, 255, 255, 0.34)';
        ctx.lineWidth = 2 * sc.size;
        ctx.beginPath();
        ctx.moveTo(sx2, sy2);
        ctx.lineTo(sx2 - sc.dir * len * 5.2, sy2);
        ctx.stroke();
        // Sleek swept silhouette
        ctx.fillStyle = map.hasCitySkyline || map.weather === 'stars' ? '#cbd5e1' : 'rgba(30, 41, 59, 0.72)';
        ctx.beginPath();
        ctx.moveTo(sx2 + sc.dir * len, sy2);
        ctx.lineTo(sx2 - sc.dir * len * 0.7, sy2 - len * 0.35);
        ctx.lineTo(sx2 - sc.dir * len * 0.35, sy2);
        ctx.lineTo(sx2 - sc.dir * len * 0.7, sy2 + len * 0.28);
        ctx.closePath();
        ctx.fill();
        // Blinking strobe wingtip light
        if (Math.sin(time * 9 + i * 2) > 0.35) {
          ctx.fillStyle = i === 0 ? '#ef4444' : '#38bdf8';
          ctx.beginPath();
          ctx.arc(sx2 - sc.dir * len * 0.25, sy2, 2.2 * sc.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Animated flying birds (country / canyon / jungle)
    if (map.propKind === 'country' || map.propKind === 'canyon' || map.propKind === 'jungle') {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.58)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < this.birds.length; i++) {
        const b = this.birds[i];
        const bx = ((((b.x - time * b.speed) % 1.2) + 1.2) % 1.2 - 0.1) * w;
        const by = b.y * h + Math.sin(time * 2 + b.phase) * 8;
        const wing = Math.sin(time * 8 + b.phase) * 6;
        ctx.moveTo(bx - 9, by + wing);
        ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
        ctx.quadraticCurveTo(bx + 3, by - 3, bx + 9, by + wing);
      }
      ctx.stroke();
    }
  }

  private drawCitySkyline(ctx: CanvasRenderingContext2D, w: number, h: number, offset: number, time: number): void {
    const baseY = h * 0.72;
    let x = -((offset * 18) % 420);
    for (let i = 0; i < this.buildings.length && x < w + 80; i++) {
      const b = this.buildings[i % this.buildings.length];
      ctx.fillStyle = '#0f1028';
      ctx.fillRect(x, baseY - b.h, b.w, b.h + h * 0.4);
      ctx.strokeStyle = b.lit === 0 ? 'rgba(34,211,238,0.35)' : b.lit === 1 ? 'rgba(236,72,153,0.35)' : 'rgba(168,85,247,0.3)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 1, baseY - b.h + 1, b.w - 2, b.h);

      // Lit neon windows
      ctx.fillStyle = b.lit === 0 ? '#22d3ee' : '#f472b6';
      for (let wy = baseY - b.h + 14; wy < baseY - 12; wy += 18) {
        for (let wx = x + 8; wx < x + b.w - 10; wx += 12) {
          if (Math.sin(wx * 1.7 + wy * 0.5 + time * 0.4) > 0.25) {
            ctx.globalAlpha = 0.55;
            ctx.fillRect(wx, wy, 5, 7);
          }
        }
      }
      ctx.globalAlpha = 1;
      x += b.w + 8;
    }
  }

  private drawParallaxLayer(
    ctx: CanvasRenderingContext2D, w: number, h: number, offset: number,
    baseRatioY: number, amp: number, freq: number, color: string, seed: number
  ): void {
    const baseY = h * baseRatioY;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let sx = 0; sx <= w + 18; sx += 18) {
      const wx = sx + offset * 20;
      const ridge =
        Math.sin(wx * freq + seed) * amp +
        Math.sin(wx * freq * 2.15 + seed * 1.7) * (amp * 0.42) +
        Math.cos(wx * freq * 0.55 - seed) * (amp * 0.3);
      ctx.lineTo(sx, baseY - ridge);
    }
    ctx.lineTo(w + 18, h);
    ctx.closePath();
    ctx.fill();
  }

  private drawTerrain(
    ctx: CanvasRenderingContext2D, w: number, h: number, mapId: MapId, map: MapDef,
    worldLeft: number, worldRight: number, toScreenX: (x: number) => number, toScreenY: (y: number) => number,
    zoom: number, time: number, graphicsQuality: GraphicsQuality
  ): void {
    const maxPts = graphicsQuality === 'low' ? 96 : graphicsQuality === 'medium' ? 180 : 250;
    const count = Math.min(maxPts, Math.max(60, Math.ceil(w / (graphicsQuality === 'low' ? 12 : 7)) + 8));
    const step = (worldRight - worldLeft) / (count - 1);
    for (let i = 0; i < count; i++) {
      const wx = worldLeft + i * step;
      this.terrainXs[i] = toScreenX(wx);
      this.terrainYs[i] = toScreenY(getTerrainHeight(mapId, wx));
    }

    ctx.beginPath();
    ctx.moveTo(this.terrainXs[0], h + 60);
    for (let i = 0; i < count; i++) ctx.lineTo(this.terrainXs[i], this.terrainYs[i]);
    ctx.lineTo(this.terrainXs[count - 1], h + 60);
    ctx.closePath();
    ctx.fillStyle = this.bodyGrad!;
    ctx.fill();

    // Procedural soil pebbles & embedded strata rocks (individual fill calls)
    if (graphicsQuality !== 'low') {
      const startCell = Math.floor(worldLeft / 4.0);
      const endCell = Math.ceil(worldRight / 4.0);
      for (let c = startCell; c <= endCell; c++) {
        const px = c * 4.0 + hash1D(c * 13.7) * 2.4;
        const gh = getTerrainHeight(mapId, px);
        const depth1 = 1.4 + hash1D(c * 7.3) * 2.8;
        const r1 = Math.max(2.5, (0.2 + hash1D(c * 19.1) * 0.36) * zoom);
        const sxp = toScreenX(px);
        const syp = toScreenY(gh - depth1);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
        ctx.beginPath();
        ctx.ellipse(sxp, syp, r1 * 1.35, r1 * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();

        if (graphicsQuality === 'high' && hash1D(c * 29.3) > 0.38) {
          const depth2 = 4.2 + hash1D(c * 11.9) * 3.5;
          const r2 = Math.max(3, (0.24 + hash1D(c * 31.7) * 0.4) * zoom);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
          ctx.beginPath();
          ctx.ellipse(toScreenX(px + 1.1), toScreenY(gh - depth2), r2 * 1.4, r2 * 0.68, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Strata or pulsing lava/neon veins
    ctx.beginPath();
    const strataDepth = zoom * 1.45;
    for (let i = 0; i < count; i++) {
      const sx = this.terrainXs[i];
      const sy = this.terrainYs[i] + strataDepth + Math.sin((worldLeft + i * step) * 0.35) * zoom * 0.22;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.strokeStyle = map.hasLavaGlow
      ? `rgba(249, 115, 22, ${(0.55 + 0.3 * Math.sin(time * 4)).toFixed(2)})`
      : map.strataColor;
    ctx.lineWidth = Math.max(5, zoom * 0.55);
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Lip shadow
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      if (i === 0) ctx.moveTo(this.terrainXs[i], this.terrainYs[i] + Math.max(5, zoom * 0.26));
      else ctx.lineTo(this.terrainXs[i], this.terrainYs[i] + Math.max(5, zoom * 0.26));
    }
    ctx.strokeStyle = map.lipColor;
    ctx.lineWidth = Math.max(8, zoom * 0.42);
    ctx.lineCap = 'round';
    ctx.stroke();

    // Top turf / asphalt ribbon
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      if (i === 0) ctx.moveTo(this.terrainXs[i], this.terrainYs[i] + 2);
      else ctx.lineTo(this.terrainXs[i], this.terrainYs[i] + 2);
    }
    ctx.strokeStyle = map.topColor;
    ctx.lineWidth = Math.max(7, zoom * 0.34);
    ctx.stroke();

    // Specular crest highlight / Neo Tokyo highway lane dashes
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      if (i === 0) ctx.moveTo(this.terrainXs[i], this.terrainYs[i] - 1);
      else ctx.lineTo(this.terrainXs[i], this.terrainYs[i] - 1);
    }
    ctx.strokeStyle = map.topHighlight;
    ctx.lineWidth = Math.max(2, zoom * 0.11);
    if (map.hasCitySkyline) ctx.setLineDash([14, 14]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Animated swaying grass tufts along meadow/country/jungle hills (batched single stroke!)
    if (graphicsQuality !== 'low' && (map.propKind === 'country' || map.propKind === 'jungle' || map.id === 'sakura_valley')) {
      ctx.strokeStyle = map.topHighlight;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      const sway = Math.sin(time * 3.4) * 3.5;
      for (let i = 2; i < count - 2; i += 4) {
        const bx = this.terrainXs[i];
        const by = this.terrainYs[i];
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + sway - 2, by - 7);
        ctx.moveTo(bx + 3, by);
        ctx.lineTo(bx + sway + 4, by - 6);
      }
      ctx.stroke();
    }
  }

  private drawBoostPads(
    ctx: CanvasRenderingContext2D, pads: BoostPad[], mapId: MapId,
    worldLeft: number, worldRight: number, toScreenX: (x: number) => number, toScreenY: (y: number) => number,
    zoom: number, time: number
  ): void {
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p.x < worldLeft - 4 || p.x > worldRight + 4) continue;
      const sx = toScreenX(p.x);
      const sy = toScreenY(p.y);
      const h2 = getTerrainHeight(mapId, p.x + 1) - getTerrainHeight(mapId, p.x - 1);
      const angle = Math.atan2(h2, 2);

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-angle);
      const pw = p.width * zoom;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-pw / 2, -6, pw, 10);

      // Animated scrolling turbo chevrons
      const scroll = (time * 36) % 20;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      for (let cx = -pw / 2 + 6 + scroll * 0.6; cx < pw / 2 - 6; cx += 18) {
        ctx.beginPath();
        ctx.moveTo(cx - 5, -9);
        ctx.lineTo(cx + 4, -2);
        ctx.lineTo(cx - 5, 5);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawSpringPads(
    ctx: CanvasRenderingContext2D, pads: SpringPad[], mapId: MapId,
    worldLeft: number, worldRight: number, toScreenX: (x: number) => number, toScreenY: (y: number) => number,
    zoom: number, time: number
  ): void {
    for (let i = 0; i < pads.length; i++) {
      const sp = pads[i];
      if (sp.x < worldLeft - 4 || sp.x > worldRight + 4) continue;
      const sx = toScreenX(sp.x);
      const sy = toScreenY(sp.y);
      const h2 = getTerrainHeight(mapId, sp.x + 1) - getTerrainHeight(mapId, sp.x - 1);
      const angle = Math.atan2(h2, 2);
      const pw = sp.width * zoom;
      const springH = zoom * (0.58 - sp.compress * 0.34);

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-angle);

      // Base steel plate
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-pw * 0.45, -3, pw * 0.9, 8);

      // Animated coiled steel spring
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = Math.max(2.5, zoom * 0.11);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-pw * 0.24, -2);
      ctx.lineTo(pw * 0.24, -springH * 0.33);
      ctx.lineTo(-pw * 0.24, -springH * 0.66);
      ctx.lineTo(pw * 0.24, -springH);
      ctx.stroke();

      // Golden glowing trampoline cap
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-pw * 0.5, -springH - 8, pw, 10, 4);
      ctx.fill();
      ctx.stroke();

      // Pulsing upward chevron icon above pad
      const pulse = Math.sin(time * 7 + sp.x) * 4;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-8, -springH - 16 + pulse);
      ctx.lineTo(0, -springH - 24 + pulse);
      ctx.lineTo(8, -springH - 16 + pulse);
      ctx.stroke();

      ctx.restore();
    }
  }

  private drawProps(
    ctx: CanvasRenderingContext2D, props: ScenicProp[], map: MapDef,
    worldLeft: number, worldRight: number, toScreenX: (x: number) => number, toScreenY: (y: number) => number,
    zoom: number, time: number
  ): void {
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.x < worldLeft - 4 || p.x > worldRight + 4) continue;
      const sx = toScreenX(p.x);
      const sy = toScreenY(p.y) + 2;
      const s = p.scale * zoom;

      switch (p.kind) {
        case 'pine': {
          ctx.fillStyle = '#4a3222';
          ctx.fillRect(sx - s * 0.12, sy - s * 0.8, s * 0.24, s * 0.9);
          const foliage = map.propKind === 'arctic' ? '#1f4f63' : '#2d6a3e';
          const cap = map.propKind === 'arctic' ? '#e8f5fc' : '#409152';
          for (let tier = 0; tier < 3; tier++) {
            const ty = sy - s * (0.65 + tier * 0.62);
            const tw = s * (1.05 - tier * 0.24);
            ctx.fillStyle = foliage;
            ctx.beginPath();
            ctx.moveTo(sx, ty - s * 0.95);
            ctx.lineTo(sx - tw, ty + s * 0.1);
            ctx.lineTo(sx + tw, ty + s * 0.1);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = cap;
            ctx.beginPath();
            ctx.moveTo(sx, ty - s * 0.95);
            ctx.lineTo(sx + tw * 0.5, ty - s * 0.35);
            ctx.lineTo(sx - tw * 0.18, ty - s * 0.42);
            ctx.closePath();
            ctx.fill();
          }
          break;
        }
        case 'oak':
          ctx.fillStyle = '#5c3c24';
          ctx.fillRect(sx - s * 0.15, sy - s * 1.1, s * 0.3, s * 1.2);
          ctx.fillStyle = '#367c3b';
          ctx.beginPath();
          ctx.arc(sx, sy - s * 1.55, s * 0.85, 0, Math.PI * 2);
          ctx.arc(sx - s * 0.55, sy - s * 1.25, s * 0.55, 0, Math.PI * 2);
          ctx.arc(sx + s * 0.55, sy - s * 1.25, s * 0.55, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'jungle_palm': {
          const sway = Math.sin(time * 2.2 + p.x) * s * 0.12;
          ctx.strokeStyle = '#6b4226';
          ctx.lineWidth = Math.max(4, s * 0.24);
          ctx.beginPath();
          ctx.moveTo(sx, sy + 2);
          ctx.quadraticCurveTo(sx + s * 0.35, sy - s * 1.2, sx + sway, sy - s * 2.5);
          ctx.stroke();
          ctx.fillStyle = '#22c55e';
          for (let f = 0; f < 5; f++) {
            const a = -Math.PI + (f / 4) * Math.PI + Math.sin(time * 2.8 + p.x + f) * 0.08;
            ctx.save();
            ctx.translate(sx + sway, sy - s * 2.5);
            ctx.rotate(a);
            ctx.beginPath();
            ctx.ellipse(s * 0.72, 0, s * 0.72, s * 0.18, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          break;
        }
        case 'ruin_pillar':
          ctx.fillStyle = '#64748b';
          ctx.fillRect(sx - s * 0.32, sy - s * 1.9, s * 0.64, s * 2.0);
          ctx.fillStyle = '#4ade80';
          ctx.fillRect(sx - s * 0.38, sy - s * 1.95, s * 0.76, s * 0.22);
          ctx.fillStyle = '#334155';
          ctx.fillRect(sx - s * 0.18, sy - s * 1.4, s * 0.12, s * 1.0);
          ctx.fillRect(sx + s * 0.08, sy - s * 1.4, s * 0.12, s * 1.0);
          break;
        case 'lava_vent':
          ctx.fillStyle = '#1f181d';
          ctx.beginPath();
          ctx.moveTo(sx - s * 0.8, sy + 4);
          ctx.lineTo(sx - s * 0.28, sy - s * 1.1);
          ctx.lineTo(sx + s * 0.28, sy - s * 1.1);
          ctx.lineTo(sx + s * 0.8, sy + 4);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.ellipse(sx, sy - s * 1.05, s * 0.28, s * 0.12, 0, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'neon_sign': {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(sx - s * 0.08, sy - s * 2.6, s * 0.16, s * 2.7);
          const col = p.variant === 0 ? '#22d3ee' : p.variant === 1 ? '#ec4899' : '#a855f7';
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = col;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(sx - s * 0.75, sy - s * 2.8, s * 1.5, s * 0.75, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.font = `800 ${Math.max(10, Math.round(s * 0.34))}px "Barlow Condensed", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.variant === 0 ? 'TURBO' : p.variant === 1 ? 'APEX' : 'NEO', sx, sy - s * 2.42);
          break;
        }
        case 'cactus':
          ctx.fillStyle = '#3f7c46';
          ctx.beginPath();
          ctx.roundRect(sx - s * 0.18, sy - s * 1.9, s * 0.36, s * 2.0, s * 0.18);
          ctx.roundRect(sx - s * 0.62, sy - s * 1.35, s * 0.46, s * 0.25, s * 0.12);
          ctx.roundRect(sx - s * 0.62, sy - s * 1.68, s * 0.24, s * 0.5, s * 0.12);
          ctx.roundRect(sx + s * 0.16, sy - s * 1.15, s * 0.46, s * 0.25, s * 0.12);
          ctx.roundRect(sx + s * 0.38, sy - s * 1.5, s * 0.24, s * 0.52, s * 0.12);
          ctx.fill();
          break;
        case 'bush':
        case 'mesa_shrub':
          ctx.fillStyle = p.kind === 'bush' ? '#3a8c3c' : '#85583a';
          ctx.beginPath();
          ctx.arc(sx, sy - s * 0.25, s * 0.45, Math.PI, 0);
          ctx.arc(sx - s * 0.35, sy - s * 0.15, s * 0.3, Math.PI, 0);
          ctx.arc(sx + s * 0.35, sy - s * 0.15, s * 0.32, Math.PI, 0);
          ctx.fill();
          break;
        case 'rock':
        case 'crater_rock':
          ctx.fillStyle = map.propKind === 'lunar' ? '#6c7687' : map.propKind === 'volcano' ? '#332b32' : '#7a8796';
          ctx.beginPath();
          ctx.moveTo(sx - s * 0.55, sy + 2);
          ctx.lineTo(sx - s * 0.32, sy - s * 0.48);
          ctx.lineTo(sx + s * 0.25, sy - s * 0.58);
          ctx.lineTo(sx + s * 0.6, sy + 2);
          ctx.closePath();
          ctx.fill();
          break;
        case 'crystal':
          ctx.fillStyle = map.propKind === 'arctic' ? '#7dd3fc' : map.propKind === 'volcano' ? '#fb923c' : '#64748b';
          ctx.beginPath();
          ctx.moveTo(sx - s * 0.25, sy + 2);
          ctx.lineTo(sx - s * 0.08, sy - s * 1.05);
          ctx.lineTo(sx + s * 0.22, sy + 2);
          ctx.closePath();
          ctx.fill();
          break;
        case 'windmill':
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.moveTo(sx - s * 0.26, sy + 2);
          ctx.lineTo(sx - s * 0.1, sy - s * 2.8);
          ctx.lineTo(sx + s * 0.1, sy - s * 2.8);
          ctx.lineTo(sx + s * 0.26, sy + 2);
          ctx.closePath();
          ctx.fill();
          ctx.save();
          ctx.translate(sx, sy - s * 2.75);
          ctx.rotate(time * 1.2 + p.x);
          ctx.fillStyle = '#f8fafc';
          for (let b = 0; b < 3; b++) {
            ctx.rotate((Math.PI * 2) / 3);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(-s * 0.1, -s * 1.15);
            ctx.lineTo(s * 0.08, -s * 1.1);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(sx, sy - s * 2.75, s * 0.14, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'lamp':
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(sx - s * 0.06, sy - s * 1.9, s * 0.12, s * 2.0);
          ctx.fillStyle = map.hasCitySkyline ? '#ec4899' : '#38bdf8';
          ctx.beginPath();
          ctx.arc(sx, sy - s * 1.95, s * 0.22, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'flag': {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(sx - s * 0.06, sy - s * 2.6, s * 0.12, s * 2.7);
          const wave = Math.sin(time * 5.2) * s * 0.14;
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.moveTo(sx + s * 0.05, sy - s * 2.55);
          ctx.quadraticCurveTo(sx + s * 0.65, sy - s * 2.35 + wave, sx + s * 1.2, sy - s * 2.2 + wave * 0.7);
          ctx.lineTo(sx + s * 0.05, sy - s * 1.85);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx + s * 0.1, sy - s * 2.4, s * 0.22, s * 0.2);
          ctx.fillRect(sx + s * 0.32, sy - s * 2.2, s * 0.22, s * 0.2);
          break;
        }
        case 'sign_dist': {
          ctx.fillStyle = '#334155';
          ctx.fillRect(sx - s * 0.06, sy - s * 1.8, s * 0.12, s * 1.9);
          const bw = Math.max(48, s * 1.85);
          const bh = Math.max(22, s * 0.72);
          ctx.fillStyle = '#f8fafc';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(sx - bw / 2, sy - s * 1.8 - bh * 0.6, bw, bh, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#0f172a';
          ctx.font = `800 ${Math.max(11, Math.round(s * 0.42))}px "Barlow Condensed", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.label ?? '', sx, sy - s * 1.8 - bh * 0.1);
          break;
        }
        default:
          drawCreepyProp(ctx, p, sx, sy, s, time, map);
          break;
      }
    }
  }

  private drawPickups(
    ctx: CanvasRenderingContext2D, pickups: PickupItem[],
    worldLeft: number, worldRight: number, toScreenX: (x: number) => number, toScreenY: (y: number) => number,
    zoom: number, time: number
  ): void {
    for (let i = 0; i < pickups.length; i++) {
      const p = pickups[i];
      if (p.collected || p.x < worldLeft - 2 || p.x > worldRight + 2) continue;
      const bob = Math.sin(time * 3.4 + p.bobOffset) * 0.16;
      const sx = toScreenX(p.x);
      const sy = toScreenY(p.y + bob);

      if (p.kind === 'fuel') {
        const r = Math.max(13, zoom * 0.62);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(Math.sin(time * 2.5 + p.bobOffset) * 0.08);
        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = '#450a0a';
        ctx.lineWidth = Math.max(2, r * 0.14);
        ctx.beginPath();
        ctx.roundRect(-r * 0.72, -r * 0.8, r * 1.44, r * 1.65, r * 0.25);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fca5a5';
        ctx.fillRect(-r * 0.42, -r * 0.62, r * 0.56, r * 0.2);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(r * 0.18, -r * 1.05, r * 0.34, r * 0.3);
        ctx.fillStyle = '#fef2f2';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.25);
        ctx.quadraticCurveTo(r * 0.34, r * 0.18, 0, r * 0.48);
        ctx.quadraticCurveTo(-r * 0.34, r * 0.18, 0, -r * 0.25);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'energy') {
        const r = Math.max(11, zoom * 0.52);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0284c7';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(r * 0.15, -r * 0.62);
        ctx.lineTo(-r * 0.4, r * 0.08);
        ctx.lineTo(0, r * 0.08);
        ctx.lineTo(-r * 0.15, r * 0.62);
        ctx.lineTo(r * 0.42, -r * 0.08);
        ctx.lineTo(0, -r * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'magnet') {
        const r = Math.max(12, zoom * 0.56);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.25)';
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = Math.max(4, r * 0.42);
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.55, Math.PI * 0.15, Math.PI * 0.85, false);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.49, r * 0.24);
        ctx.lineTo(-r * 0.49, -r * 0.45);
        ctx.moveTo(r * 0.49, r * 0.24);
        ctx.lineTo(r * 0.49, -r * 0.45);
        ctx.stroke();
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(-r * 0.68, -r * 0.62, r * 0.38, r * 0.28);
        ctx.fillRect(r * 0.3, -r * 0.62, r * 0.38, r * 0.28);
        ctx.restore();
      } else if (p.kind === 'shield') {
        const r = Math.max(12, zoom * 0.58);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.fillStyle = 'rgba(96, 165, 250, 0.25)';
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2563eb';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.82);
        ctx.lineTo(r * 0.72, -r * 0.45);
        ctx.lineTo(r * 0.58, r * 0.26);
        ctx.quadraticCurveTo(0, r * 0.9, 0, r * 0.92);
        ctx.quadraticCurveTo(0, r * 0.9, -r * 0.58, r * 0.26);
        ctx.lineTo(-r * 0.72, -r * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#93c5fd';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.48);
        ctx.lineTo(r * 0.32, -r * 0.25);
        ctx.lineTo(0, r * 0.45);
        ctx.lineTo(-r * 0.32, -r * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'gem') {
        const r = Math.max(11, zoom * 0.5);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.05);
        ctx.lineTo(r * 0.85, -r * 0.15);
        ctx.lineTo(0, r * 1.05);
        ctx.lineTo(-r * 0.85, -r * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        const r = Math.max(9, zoom * 0.44);
        const spinScale = 0.65 + 0.35 * Math.abs(Math.cos(time * 2.8 + p.bobOffset));
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(spinScale, 1);
        ctx.fillStyle = p.value >= 25 ? '#f59e0b' : '#eab308';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = Math.max(1.8, r * 0.18);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#92400e';
        ctx.font = `800 ${Math.max(8, Math.round(r * 0.9))}px "Barlow Condensed", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, 1);
        ctx.restore();
      }
    }
  }

  private drawObstacles(
    ctx: CanvasRenderingContext2D, obstacles: Obstacle[],
    worldLeft: number, worldRight: number, toScreenX: (x: number) => number, toScreenY: (y: number) => number,
    zoom: number, time: number
  ): void {
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (!o.alive && o.koTimer <= 0) continue;
      if (o.x < worldLeft - 3 || o.x > worldRight + 3) continue;
      const sx = toScreenX(o.x);
      const sy = toScreenY(o.y);
      const r = o.radius * zoom;

      // Ground contact shadow beneath alive ground creatures & props
      if (o.alive) {
        const shadowY = o.isFlying ? sy + r * 2.15 : sy + r * 0.86;
        const shadowScale = o.isFlying ? 0.55 + Math.sin(o.animPhase * 1.6) * 0.08 : 0.92;
        ctx.fillStyle = o.isFlying ? 'rgba(10, 15, 24, 0.22)' : 'rgba(10, 15, 24, 0.36)';
        ctx.beginPath();
        ctx.ellipse(sx, shadowY, r * shadowScale, Math.max(3, r * 0.22), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(sx, sy);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (!o.alive) {
        ctx.globalAlpha = Math.max(0, o.koTimer / 0.72);
        ctx.rotate((1 - o.koTimer / 0.72) * o.koRot);
      } else {
        ctx.scale(o.dir < 0 ? 1 : -1, 1);
      }

      const flash = o.hitFlash > 0;
      const outline = '#111827';
      const lw = Math.max(2, Math.min(3.5, r * 0.095));

      if (drawCreepyObstacle(ctx, o, r, lw, time, flash)) {
        // Rendered via zombieArt.ts
      } else switch (o.kind) {
        case 'slime': {
          // Toxic Goo Monster: elastic hop + bubbles + dripping blobs + toothy grin
          const hopWave = Math.sin(o.animPhase * 1.9);
          const hopY = Math.max(0, hopWave) * r * 0.24;
          const stretch = 1 + Math.sin(o.animPhase * 1.9) * 0.14;
          ctx.translate(0, -hopY);
          ctx.scale(1 / stretch, stretch);

          // Side goo drips
          ctx.fillStyle = flash ? '#ffffff' : '#65a30d';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.arc(-r * 0.86, r * 0.52, r * 0.22, 0, Math.PI * 2);
          ctx.arc(r * 0.82, r * 0.58, r * 0.18, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Outer translucent dome
          ctx.fillStyle = flash ? '#ffffff' : '#84cc16';
          ctx.beginPath();
          ctx.moveTo(-r * 0.96, r * 0.42);
          ctx.bezierCurveTo(-r * 1.05, -r * 0.65, -r * 0.48, -r * 0.92, 0, -r * 0.9);
          ctx.bezierCurveTo(r * 0.55, -r * 0.88, r * 1.04, -r * 0.62, r * 0.96, r * 0.42);
          ctx.quadraticCurveTo(r * 0.82, r * 0.82, 0, r * 0.8);
          ctx.quadraticCurveTo(-r * 0.82, r * 0.82, -r * 0.96, r * 0.42);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Darker lower jelly core
          if (!flash) {
            ctx.fillStyle = '#4d7c0f';
            ctx.globalAlpha *= 0.65;
            ctx.beginPath();
            ctx.ellipse(0, r * 0.42, r * 0.72, r * 0.28, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = o.alive ? 1 : Math.max(0, o.koTimer / 0.72);

            // Inner floating toxic bubbles
            ctx.fillStyle = '#d9f99d';
            const b1y = -r * 0.1 + Math.sin(time * 3.5 + o.id) * r * 0.14;
            const b2y = r * 0.15 + Math.cos(time * 2.8 + o.id) * r * 0.12;
            ctx.beginPath();
            ctx.arc(-r * 0.52, b1y, r * 0.11, 0, Math.PI * 2);
            ctx.arc(r * 0.5, b2y, r * 0.08, 0, Math.PI * 2);
            ctx.arc(r * 0.16, -r * 0.55, r * 0.09, 0, Math.PI * 2);
            ctx.fill();

            // Wet glossy crescent highlight
            ctx.fillStyle = 'rgba(255,255,255,0.62)';
            ctx.beginPath();
            ctx.ellipse(-r * 0.34, -r * 0.52, r * 0.32, r * 0.12, -0.45, 0, Math.PI * 2);
            ctx.fill();
          }

          // Expressive angry-cute eyes
          ctx.fillStyle = '#fefce8';
          ctx.strokeStyle = outline;
          ctx.lineWidth = Math.max(1.5, lw * 0.72);
          ctx.beginPath();
          ctx.ellipse(-r * 0.32, -r * 0.16, r * 0.24, r * 0.28, 0, 0, Math.PI * 2);
          ctx.ellipse(r * 0.24, -r * 0.14, r * 0.21, r * 0.25, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(-r * 0.38, -r * 0.14, r * 0.11, 0, Math.PI * 2);
          ctx.arc(r * 0.18, -r * 0.12, r * 0.1, 0, Math.PI * 2);
          ctx.fill();
          // Eye specular dots
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(-r * 0.41, -r * 0.2, r * 0.045, 0, Math.PI * 2);
          ctx.arc(r * 0.15, -r * 0.17, r * 0.04, 0, Math.PI * 2);
          ctx.fill();

          // Slanted angry brow
          ctx.strokeStyle = '#14532d';
          ctx.lineWidth = Math.max(2, lw * 0.95);
          ctx.beginPath();
          ctx.moveTo(-r * 0.55, -r * 0.46);
          ctx.lineTo(-r * 0.12, -r * 0.32);
          ctx.moveTo(r * 0.46, -r * 0.44);
          ctx.lineTo(r * 0.08, -r * 0.3);
          ctx.stroke();

          // Wide toothy monster grin
          ctx.fillStyle = '#14532d';
          ctx.beginPath();
          ctx.arc(-r * 0.05, r * 0.18, r * 0.34, 0.1, Math.PI - 0.1);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fefce8';
          ctx.beginPath();
          ctx.moveTo(-r * 0.24, r * 0.22);
          ctx.lineTo(-r * 0.14, r * 0.4);
          ctx.lineTo(-r * 0.04, r * 0.22);
          ctx.moveTo(r * 0.04, r * 0.22);
          ctx.lineTo(r * 0.14, r * 0.38);
          ctx.lineTo(r * 0.22, r * 0.22);
          ctx.fill();
          break;
        }

        case 'boar': {
          // Wild Warthog: 4 articulated galloping legs, snout, curved tusks, bristle mane, curled tail
          const stride = Math.sin(o.animPhase * 2.8);
          const bob = Math.abs(stride) * r * 0.1;

          // Back legs (darker for depth)
          ctx.strokeStyle = '#2d1a10';
          ctx.lineWidth = Math.max(3.5, r * 0.2);
          ctx.beginPath();
          ctx.moveTo(-r * 0.48, r * 0.28 - bob);
          ctx.lineTo(-r * 0.48 - stride * r * 0.28, r * 0.85);
          ctx.moveTo(r * 0.35, r * 0.28 - bob);
          ctx.lineTo(r * 0.35 + stride * r * 0.28, r * 0.85);
          ctx.stroke();

          // Whipping curly tail
          ctx.strokeStyle = '#3e2723';
          ctx.lineWidth = Math.max(2.5, r * 0.11);
          const tailWag = Math.sin(o.animPhase * 3.8) * r * 0.14;
          ctx.beginPath();
          ctx.moveTo(r * 0.88, -r * 0.1 - bob);
          ctx.quadraticCurveTo(r * 1.18, -r * 0.4 + tailWag, r * 1.05, -r * 0.62 + tailWag);
          ctx.stroke();

          // Spiky dorsal mane ridge
          ctx.fillStyle = flash ? '#ffffff' : '#3e2723';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw * 0.85;
          ctx.beginPath();
          ctx.moveTo(-r * 0.56, -r * 0.45 - bob);
          ctx.lineTo(-r * 0.42, -r * 0.92 - bob);
          ctx.lineTo(-r * 0.16, -r * 0.62 - bob);
          ctx.lineTo(r * 0.04, -r * 0.96 - bob);
          ctx.lineTo(r * 0.28, -r * 0.6 - bob);
          ctx.lineTo(r * 0.48, -r * 0.84 - bob);
          ctx.lineTo(r * 0.66, -r * 0.32 - bob);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Muscular body silhouette
          ctx.fillStyle = flash ? '#ffffff' : '#7c4d2e';
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.ellipse(0.04 * r, -bob, r * 0.92, r * 0.62, -0.04, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Belly shadow & shoulder muscle highlight
          if (!flash) {
            ctx.fillStyle = '#53301b';
            ctx.beginPath();
            ctx.ellipse(r * 0.08, r * 0.22 - bob, r * 0.72, r * 0.3, 0, 0, Math.PI);
            ctx.fill();
            ctx.fillStyle = '#9a633d';
            ctx.beginPath();
            ctx.ellipse(-r * 0.28, -r * 0.16 - bob, r * 0.38, r * 0.28, -0.25, 0, Math.PI * 2);
            ctx.fill();
          }

          // Front legs with dark hooves
          ctx.strokeStyle = '#4e2f1c';
          ctx.lineWidth = Math.max(4, r * 0.22);
          ctx.beginPath();
          ctx.moveTo(-r * 0.38, r * 0.32 - bob);
          ctx.lineTo(-r * 0.38 + stride * r * 0.32, r * 0.86);
          ctx.moveTo(r * 0.48, r * 0.32 - bob);
          ctx.lineTo(r * 0.48 - stride * r * 0.32, r * 0.86);
          ctx.stroke();

          // Pointed ear
          ctx.fillStyle = flash ? '#ffffff' : '#6b4226';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw * 0.85;
          ctx.beginPath();
          ctx.moveTo(-r * 0.42, -r * 0.34 - bob);
          ctx.lineTo(-r * 0.2, -r * 0.76 - bob);
          ctx.lineTo(-r * 0.12, -r * 0.32 - bob);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Big flat snout with nostrils
          ctx.fillStyle = flash ? '#ffffff' : '#d6a58d';
          ctx.beginPath();
          ctx.ellipse(-r * 0.88, r * 0.12 - bob, r * 0.22, r * 0.26, -0.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#3f2718';
          ctx.beginPath();
          ctx.arc(-r * 0.94, r * 0.08 - bob, r * 0.055, 0, Math.PI * 2);
          ctx.arc(-r * 0.82, r * 0.08 - bob, r * 0.05, 0, Math.PI * 2);
          ctx.fill();

          // Sharp curved ivory tusk
          ctx.fillStyle = '#fefce8';
          ctx.strokeStyle = outline;
          ctx.lineWidth = Math.max(1.5, lw * 0.75);
          ctx.beginPath();
          ctx.moveTo(-r * 0.72, r * 0.26 - bob);
          ctx.quadraticCurveTo(-r * 1.18, r * 0.18 - bob, -r * 1.12, -r * 0.34 - bob);
          ctx.quadraticCurveTo(-r * 0.92, 0 - bob, -r * 0.64, r * 0.08 - bob);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Fierce glowing eye + brow
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(-r * 0.52, -r * 0.18 - bob, r * 0.14, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#991b1b';
          ctx.beginPath();
          ctx.arc(-r * 0.56, -r * 0.18 - bob, r * 0.07, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = outline;
          ctx.lineWidth = Math.max(2, lw * 0.9);
          ctx.beginPath();
          ctx.moveTo(-r * 0.68, -r * 0.34 - bob);
          ctx.lineTo(-r * 0.38, -r * 0.2 - bob);
          ctx.stroke();
          break;
        }

        case 'scorpion': {
          // Armored Desert Scorpion: scuttling legs, segmented carapace, dual pincers, glowing venomous tail
          const scuttle = Math.sin(o.animPhase * 3.4);

          // 3 articulated scuttling legs
          ctx.strokeStyle = '#7f1d1d';
          ctx.lineWidth = Math.max(2.5, r * 0.14);
          for (let leg = 0; leg < 3; leg++) {
            const lx = -r * 0.28 + leg * r * 0.3;
            const swing = (leg % 2 === 0 ? scuttle : -scuttle) * r * 0.14;
            ctx.beginPath();
            ctx.moveTo(lx, r * 0.28);
            ctx.lineTo(lx + r * 0.08 + swing, r * 0.58);
            ctx.lineTo(lx - r * 0.06 + swing * 1.4, r * 0.86);
            ctx.stroke();
          }

          // Multi-segment curving stinger tail
          const stingBob = Math.sin(o.animPhase * 2.2) * r * 0.13;
          ctx.strokeStyle = outline;
          ctx.lineWidth = Math.max(7, r * 0.34);
          ctx.beginPath();
          ctx.moveTo(r * 0.68, r * 0.18);
          ctx.bezierCurveTo(r * 1.3, -r * 0.18, r * 1.18, -r * 1.0 + stingBob, r * 0.28, -r * 0.95 + stingBob);
          ctx.stroke();
          ctx.strokeStyle = flash ? '#ffffff' : '#dc2626';
          ctx.lineWidth = Math.max(4, r * 0.21);
          ctx.beginPath();
          ctx.moveTo(r * 0.68, r * 0.18);
          ctx.bezierCurveTo(r * 1.3, -r * 0.18, r * 1.18, -r * 1.0 + stingBob, r * 0.28, -r * 0.95 + stingBob);
          ctx.stroke();

          // Tail armor rings
          ctx.strokeStyle = '#7f1d1d';
          ctx.lineWidth = Math.max(1.5, lw * 0.65);
          ctx.beginPath();
          ctx.moveTo(r * 0.98, -r * 0.22);
          ctx.lineTo(r * 0.82, -r * 0.34);
          ctx.moveTo(r * 0.86, -r * 0.66 + stingBob * 0.6);
          ctx.lineTo(r * 0.66, -r * 0.52 + stingBob * 0.6);
          ctx.stroke();

          // Glowing venom bulb + razor barb
          ctx.fillStyle = '#a3e635';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw * 0.8;
          ctx.beginPath();
          ctx.ellipse(r * 0.22, -r * 0.95 + stingBob, r * 0.2, r * 0.15, -0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.moveTo(r * 0.08, -r * 0.99 + stingBob);
          ctx.lineTo(-r * 0.24, -r * 0.78 + stingBob);
          ctx.lineTo(r * 0.14, -r * 0.85 + stingBob);
          ctx.closePath();
          ctx.fill();

          // Armored carapace body
          ctx.fillStyle = flash ? '#ffffff' : '#991b1b';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.ellipse(0, r * 0.22, r * 0.84, r * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Glossy chitin plates
          if (!flash) {
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.ellipse(-r * 0.25, r * 0.08, r * 0.32, r * 0.18, -0.1, 0, Math.PI * 2);
            ctx.ellipse(r * 0.25, r * 0.1, r * 0.28, r * 0.16, 0.1, 0, Math.PI * 2);
            ctx.fill();
          }

          // Snapping claw arm + articulated pincer
          const snap = Math.abs(Math.sin(o.animPhase * 2.5)) * 0.35;
          ctx.strokeStyle = '#991b1b';
          ctx.lineWidth = Math.max(4, r * 0.2);
          ctx.beginPath();
          ctx.moveTo(-r * 0.58, r * 0.16);
          ctx.lineTo(-r * 0.95, r * 0.04);
          ctx.stroke();
          ctx.fillStyle = flash ? '#ffffff' : '#ef4444';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw * 0.85;
          ctx.beginPath();
          ctx.arc(-r * 1.0, r * 0.0, r * 0.3, Math.PI * (0.25 + snap), Math.PI * (1.75 - snap));
          ctx.lineTo(-r * 0.92, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Glowing yellow scorpion eyes
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(-r * 0.56, r * 0.04, r * 0.1, 0, Math.PI * 2);
          ctx.arc(-r * 0.38, r * 0.06, r * 0.075, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'yeti': {
          // Arctic Yeti Beast: shaggy layered fur, swinging arms, stomping legs, curved ice horns, fangs
          const walk = Math.sin(o.animPhase * 2.1);
          const stomp = Math.abs(walk) * r * 0.12;

          // Stomping legs
          ctx.fillStyle = flash ? '#ffffff' : '#bae6fd';
          ctx.strokeStyle = '#0c4a6e';
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.roundRect(-r * 0.48 + walk * r * 0.14, r * 0.36, r * 0.36, r * 0.56, r * 0.14);
          ctx.roundRect(r * 0.12 - walk * r * 0.14, r * 0.36, r * 0.36, r * 0.56, r * 0.14);
          ctx.fill();
          ctx.stroke();

          // Swinging back arm
          ctx.save();
          ctx.translate(r * 0.54, -r * 0.12 - stomp);
          ctx.rotate(-0.2 + walk * 0.25);
          ctx.fillStyle = '#bae6fd';
          ctx.beginPath();
          ctx.roundRect(-r * 0.16, 0, r * 0.38, r * 0.85, r * 0.18);
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // Massive shaggy fur torso
          ctx.fillStyle = flash ? '#ffffff' : '#f0f9ff';
          ctx.strokeStyle = '#0f2942';
          ctx.lineWidth = lw * 1.1;
          ctx.beginPath();
          ctx.moveTo(-r * 0.82, r * 0.18 - stomp);
          ctx.lineTo(-r * 0.86, -r * 0.28 - stomp);
          ctx.lineTo(-r * 0.68, -r * 0.72 - stomp);
          ctx.lineTo(-r * 0.32, -r * 0.92 - stomp);
          ctx.lineTo(r * 0.0, -r * 1.0 - stomp);
          ctx.lineTo(r * 0.36, -r * 0.9 - stomp);
          ctx.lineTo(r * 0.72, -r * 0.68 - stomp);
          ctx.lineTo(r * 0.86, -r * 0.18 - stomp);
          ctx.lineTo(r * 0.78, r * 0.36 - stomp);
          ctx.lineTo(r * 0.32, r * 0.52 - stomp);
          ctx.lineTo(-r * 0.34, r * 0.52 - stomp);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Ice-blue fur shading belly & chest tufts
          if (!flash) {
            ctx.fillStyle = '#bae6fd';
            ctx.beginPath();
            ctx.ellipse(0, r * 0.18 - stomp, r * 0.48, r * 0.3, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          // Curved ridged glacier horns
          ctx.fillStyle = '#38bdf8';
          ctx.strokeStyle = '#0c4a6e';
          ctx.lineWidth = lw * 0.9;
          ctx.beginPath();
          ctx.moveTo(-r * 0.48, -r * 0.78 - stomp);
          ctx.quadraticCurveTo(-r * 0.98, -r * 1.05 - stomp, -r * 0.78, -r * 1.44 - stomp);
          ctx.quadraticCurveTo(-r * 0.58, -r * 1.02 - stomp, -r * 0.24, -r * 0.86 - stomp);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(r * 0.48, -r * 0.78 - stomp);
          ctx.quadraticCurveTo(r * 0.98, -r * 1.05 - stomp, r * 0.78, -r * 1.44 - stomp);
          ctx.quadraticCurveTo(r * 0.58, -r * 1.02 - stomp, r * 0.24, -r * 0.86 - stomp);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Dark snarling face mask
          ctx.fillStyle = '#0f2942';
          ctx.beginPath();
          ctx.roundRect(-r * 0.5, -r * 0.58 - stomp, r * 0.92, r * 0.54, r * 0.22);
          ctx.fill();

          // Glowing fierce cyan eyes
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(-r * 0.4, -r * 0.42 - stomp);
          ctx.lineTo(-r * 0.14, -r * 0.34 - stomp);
          ctx.lineTo(-r * 0.38, -r * 0.26 - stomp);
          ctx.closePath();
          ctx.moveTo(r * 0.32, -r * 0.42 - stomp);
          ctx.lineTo(r * 0.06, -r * 0.34 - stomp);
          ctx.lineTo(r * 0.3, -r * 0.26 - stomp);
          ctx.closePath();
          ctx.fill();

          // Roaring mouth with sharp fangs
          ctx.fillStyle = '#450a0a';
          ctx.beginPath();
          ctx.roundRect(-r * 0.32, -r * 0.24 - stomp, r * 0.56, r * 0.16, 4);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(-r * 0.22, -r * 0.24 - stomp);
          ctx.lineTo(-r * 0.14, -r * 0.12 - stomp);
          ctx.lineTo(-r * 0.06, -r * 0.24 - stomp);
          ctx.moveTo(r * 0.04, -r * 0.24 - stomp);
          ctx.lineTo(r * 0.12, -r * 0.12 - stomp);
          ctx.lineTo(r * 0.18, -r * 0.24 - stomp);
          ctx.fill();

          // Swinging front muscular arm with claws
          ctx.save();
          ctx.translate(-r * 0.54, -r * 0.12 - stomp);
          ctx.rotate(0.2 - walk * 0.3);
          ctx.fillStyle = flash ? '#ffffff' : '#e0f2fe';
          ctx.strokeStyle = '#0f2942';
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.roundRect(-r * 0.2, 0, r * 0.38, r * 0.88, r * 0.18);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          break;
        }

        case 'lava_imp': {
          // Volcanic Lava Imp: flapping bat wings, charred-magma torso, whipping spade tail, fiery horns
          const hop = Math.abs(Math.sin(o.animPhase * 2.1)) * r * 0.28;
          const flap = Math.sin(time * 12 + o.id) * 0.42;

          // Whipping demon spade tail
          ctx.strokeStyle = '#7c2d12';
          ctx.lineWidth = Math.max(3, r * 0.13);
          ctx.beginPath();
          ctx.moveTo(r * 0.5, r * 0.2 - hop);
          ctx.quadraticCurveTo(r * 1.1, r * 0.15 - hop, r * 1.05, -r * 0.4 - hop);
          ctx.stroke();
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.moveTo(r * 1.05, -r * 0.62 - hop);
          ctx.lineTo(r * 0.86, -r * 0.34 - hop);
          ctx.lineTo(r * 1.22, -r * 0.34 - hop);
          ctx.closePath();
          ctx.fill();

          // Flapping jagged bat wings
          ctx.fillStyle = flash ? '#ffffff' : '#7f1d1d';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw * 0.85;
          for (const side of [-1, 1]) {
            ctx.save();
            ctx.translate(side * r * 0.58, -r * 0.16 - hop);
            ctx.rotate(side * (flap - 0.35));
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(side * r * 0.65, -r * 0.46);
            ctx.lineTo(side * r * 0.52, r * 0.1);
            ctx.lineTo(side * r * 0.26, r * 0.02);
            ctx.lineTo(side * r * 0.14, r * 0.22);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          // Fiery ember aura behind head
          if (!flash) {
            ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
            ctx.beginPath();
            ctx.arc(0, -hop, r * 1.06, 0, Math.PI * 2);
            ctx.fill();
          }

          // Charred obsidian & magma round body
          ctx.fillStyle = flash ? '#ffffff' : '#ea580c';
          ctx.strokeStyle = '#2c0b0e';
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.ellipse(0, -hop, r * 0.78, r * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Magma glowing belly patch
          if (!flash) {
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.ellipse(-r * 0.06, r * 0.24 - hop, r * 0.42, r * 0.28, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          // Tall curved obsidian horns with glowing tips
          ctx.fillStyle = '#27272a';
          ctx.strokeStyle = '#09090b';
          ctx.beginPath();
          ctx.moveTo(-r * 0.48, -r * 0.52 - hop);
          ctx.quadraticCurveTo(-r * 0.85, -r * 0.95 - hop, -r * 0.56, -r * 1.32 - hop);
          ctx.quadraticCurveTo(-r * 0.4, -r * 0.92 - hop, -r * 0.18, -r * 0.65 - hop);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(r * 0.48, -r * 0.52 - hop);
          ctx.quadraticCurveTo(r * 0.85, -r * 0.95 - hop, r * 0.56, -r * 1.32 - hop);
          ctx.quadraticCurveTo(r * 0.4, -r * 0.92 - hop, r * 0.18, -r * 0.65 - hop);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Glowing golden slit eyes & wicked grin
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.ellipse(-r * 0.28, -r * 0.14 - hop, r * 0.2, r * 0.16, 0.25, 0, Math.PI * 2);
          ctx.ellipse(r * 0.24, -r * 0.14 - hop, r * 0.2, r * 0.16, -0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#7f1d1d';
          ctx.fillRect(-r * 0.31, -r * 0.26 - hop, r * 0.06, r * 0.24);
          ctx.fillRect(r * 0.21, -r * 0.26 - hop, r * 0.06, r * 0.24);
          ctx.fillStyle = '#2c0b0e';
          ctx.beginPath();
          ctx.arc(-r * 0.04, r * 0.16 - hop, r * 0.28, 0.1, Math.PI - 0.1);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.moveTo(-r * 0.22, r * 0.18 - hop);
          ctx.lineTo(-r * 0.14, r * 0.34 - hop);
          ctx.lineTo(-r * 0.06, r * 0.18 - hop);
          ctx.fill();
          break;
        }

        case 'drone': {
          // Neo Tokyo Cyber Hunter Drone: thruster exhaust, scanner beam cone, spinning rotors, armored hex chassis
          const hoverBob = Math.sin(time * 5 + o.id) * r * 0.08;
          ctx.translate(0, hoverBob);

          // Forward scanning laser cone
          if (o.alive) {
            ctx.fillStyle = 'rgba(244, 63, 94, 0.18)';
            ctx.beginPath();
            ctx.moveTo(-r * 0.55, 0);
            ctx.lineTo(-r * 2.8, -r * 0.72);
            ctx.lineTo(-r * 2.8, r * 0.72);
            ctx.closePath();
            ctx.fill();
          }

          // Twin thruster flames underneath
          const flame = r * (0.45 + Math.sin(time * 32 + o.id) * 0.16);
          ctx.fillStyle = '#22d3ee';
          ctx.beginPath();
          ctx.moveTo(-r * 0.42, r * 0.48);
          ctx.lineTo(-r * 0.28, r * 0.48 + flame);
          ctx.lineTo(-r * 0.14, r * 0.48);
          ctx.moveTo(r * 0.14, r * 0.48);
          ctx.lineTo(r * 0.28, r * 0.48 + flame);
          ctx.lineTo(r * 0.42, r * 0.48);
          ctx.fill();

          // Top rotor mast & spinning blurred blades
          ctx.fillStyle = '#64748b';
          ctx.fillRect(-r * 0.08, -r * 0.92, r * 0.16, r * 0.34);
          const bladeW = r * (1.28 + Math.sin(time * 28) * 0.28);
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = Math.max(3, r * 0.11);
          ctx.beginPath();
          ctx.moveTo(-bladeW, -r * 0.92);
          ctx.lineTo(bladeW, -r * 0.92);
          ctx.stroke();

          // Angled wing nacelles
          ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = lw * 0.85;
          ctx.beginPath();
          ctx.roundRect(r * 0.35, -r * 0.22, r * 0.65, r * 0.44, r * 0.12);
          ctx.fill();
          ctx.stroke();

          // Hexagonal armored cyber hull
          ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.moveTo(-r * 0.78, 0);
          ctx.lineTo(-r * 0.42, -r * 0.56);
          ctx.lineTo(r * 0.42, -r * 0.56);
          ctx.lineTo(r * 0.78, 0);
          ctx.lineTo(r * 0.42, r * 0.56);
          ctx.lineTo(-r * 0.42, r * 0.56);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Crimson cyclops visor + glowing core
          ctx.fillStyle = '#090d1a';
          ctx.beginPath();
          ctx.roundRect(-r * 0.6, -r * 0.26, r * 0.85, r * 0.52, r * 0.2);
          ctx.fill();
          ctx.fillStyle = '#fb7185';
          ctx.beginPath();
          ctx.arc(-r * 0.28, 0, r * 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffe4e6';
          ctx.beginPath();
          ctx.arc(-r * 0.33, -r * 0.06, r * 0.07, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'barrel': {
          // Industrial Explosive Drum with metallic rims & pulsing warning beacon
          ctx.fillStyle = flash ? '#ffffff' : '#dc2626';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.roundRect(-r * 0.64, -r * 0.88, r * 1.28, r * 1.72, r * 0.16);
          ctx.fill();
          ctx.stroke();

          // Specular cylinder highlight & shadow strip
          if (!flash) {
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.fillRect(-r * 0.46, -r * 0.82, r * 0.24, r * 1.6);
            ctx.fillStyle = 'rgba(0,0,0,0.2)';
            ctx.fillRect(r * 0.24, -r * 0.82, r * 0.34, r * 1.6);
          }

          // Steel reinforcement ribs
          ctx.fillStyle = '#334155';
          ctx.fillRect(-r * 0.68, -r * 0.84, r * 1.36, r * 0.16);
          ctx.fillRect(-r * 0.68, r * 0.66, r * 1.36, r * 0.16);
          ctx.fillRect(-r * 0.68, -r * 0.3, r * 1.36, r * 0.1);
          ctx.fillRect(-r * 0.68, r * 0.22, r * 1.36, r * 0.1);

          // Yellow hazard band & diamond flame icon
          ctx.fillStyle = '#fde047';
          ctx.fillRect(-r * 0.6, -r * 0.2, r * 1.2, r * 0.42);
          ctx.fillStyle = '#111827';
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.15);
          ctx.quadraticCurveTo(r * 0.18, r * 0.04, 0, r * 0.16);
          ctx.quadraticCurveTo(-r * 0.18, r * 0.04, 0, -r * 0.15);
          ctx.fill();
          break;
        }

        case 'bear': {
          // Grizzly Bear: massive muscular silhouette, lumbering legs, round ears, fierce snout & claws
          const stride = Math.sin(o.animPhase * 2.1);
          const bob = Math.abs(stride) * r * 0.08;
          ctx.strokeStyle = '#2b180e';
          ctx.lineWidth = Math.max(5, r * 0.28);
          ctx.beginPath();
          ctx.moveTo(-r * 0.45, r * 0.2 - bob);
          ctx.lineTo(-r * 0.45 - stride * r * 0.22, r * 0.88);
          ctx.moveTo(r * 0.4, r * 0.2 - bob);
          ctx.lineTo(r * 0.4 + stride * r * 0.22, r * 0.88);
          ctx.stroke();
          ctx.fillStyle = flash ? '#ffffff' : '#5c341d';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.ellipse(0.05 * r, -bob, r * 0.96, r * 0.72, -0.05, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Hump shoulder + ears
          ctx.fillStyle = flash ? '#ffffff' : '#6e3f23';
          ctx.beginPath();
          ctx.arc(-r * 0.38, -r * 0.48 - bob, r * 0.38, 0, Math.PI * 2);
          ctx.arc(-r * 0.72, -r * 0.56 - bob, r * 0.18, 0, Math.PI * 2);
          ctx.arc(-r * 0.44, -r * 0.66 - bob, r * 0.18, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Head & tan muzzle
          ctx.fillStyle = flash ? '#ffffff' : '#c08b63';
          ctx.beginPath();
          ctx.ellipse(-r * 0.88, -r * 0.08 - bob, r * 0.24, r * 0.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(-r * 1.04, -r * 0.12 - bob, r * 0.09, 0, Math.PI * 2);
          ctx.arc(-r * 0.62, -r * 0.28 - bob, r * 0.09, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(-r * 0.64, -r * 0.3 - bob, r * 0.04, 0, Math.PI * 2);
          ctx.fill();
          // Front paws
          ctx.strokeStyle = '#4a2915';
          ctx.lineWidth = Math.max(5.5, r * 0.3);
          ctx.beginPath();
          ctx.moveTo(-r * 0.28, r * 0.28 - bob);
          ctx.lineTo(-r * 0.28 + stride * r * 0.24, r * 0.9);
          ctx.moveTo(r * 0.55, r * 0.28 - bob);
          ctx.lineTo(r * 0.55 - stride * r * 0.24, r * 0.9);
          ctx.stroke();
          break;
        }

        case 'wolf': {
          // Timber Wolf: sleek fast body, bushy tail, tall ears, amber predator eyes
          const run = Math.sin(o.animPhase * 3.4);
          const bob = Math.abs(run) * r * 0.12;
          ctx.fillStyle = flash ? '#ffffff' : '#64748b';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw;
          // Bushy tail
          ctx.beginPath();
          ctx.moveTo(r * 0.72, -r * 0.1 - bob);
          ctx.quadraticCurveTo(r * 1.25, -r * 0.38 - bob + run * 4, r * 1.18, r * 0.15 - bob);
          ctx.quadraticCurveTo(r * 0.92, r * 0.18 - bob, r * 0.62, r * 0.08 - bob);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Legs
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = Math.max(3, r * 0.16);
          ctx.beginPath();
          ctx.moveTo(-r * 0.45, r * 0.2 - bob);
          ctx.lineTo(-r * 0.62 - run * r * 0.3, r * 0.88);
          ctx.moveTo(r * 0.45, r * 0.2 - bob);
          ctx.lineTo(r * 0.6 + run * r * 0.3, r * 0.88);
          ctx.stroke();
          // Body
          ctx.fillStyle = flash ? '#ffffff' : '#475569';
          ctx.beginPath();
          ctx.ellipse(0, -bob, r * 0.88, r * 0.46, -0.06, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Silver chest ruff
          if (!flash) {
            ctx.fillStyle = '#cbd5e1';
            ctx.beginPath();
            ctx.ellipse(-r * 0.42, r * 0.1 - bob, r * 0.38, r * 0.26, 0.2, 0, Math.PI * 2);
            ctx.fill();
          }
          // Head & pointed ears
          ctx.fillStyle = flash ? '#ffffff' : '#475569';
          ctx.beginPath();
          ctx.moveTo(-r * 0.45, -r * 0.3 - bob);
          ctx.lineTo(-r * 0.56, -r * 0.82 - bob);
          ctx.lineTo(-r * 0.26, -r * 0.36 - bob);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-r * 0.62, -r * 0.34 - bob);
          ctx.lineTo(-r * 1.18, -r * 0.06 - bob);
          ctx.lineTo(-r * 0.92, r * 0.18 - bob);
          ctx.lineTo(-r * 0.52, r * 0.08 - bob);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Glowing amber eye
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(-r * 0.72, -r * 0.18 - bob, r * 0.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(-r * 0.75, -r * 0.18 - bob, r * 0.05, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'shark': {
          // Coastal Shark: menacing fin, torpedo body, jagged white teeth, gills
          const wag = Math.sin(o.animPhase * 3.0) * r * 0.16;
          // Tail fin
          ctx.fillStyle = flash ? '#ffffff' : '#334155';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.moveTo(r * 0.65, 0);
          ctx.lineTo(r * 1.24, -r * 0.62 + wag);
          ctx.lineTo(r * 1.0, wag * 0.5);
          ctx.lineTo(r * 1.24, r * 0.52 + wag);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Tall dorsal fin
          ctx.beginPath();
          ctx.moveTo(-r * 0.18, -r * 0.34);
          ctx.quadraticCurveTo(r * 0.12, -r * 1.12, r * 0.38, -r * 0.96);
          ctx.lineTo(r * 0.28, -r * 0.28);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Torpedo body
          ctx.fillStyle = flash ? '#ffffff' : '#475569';
          ctx.beginPath();
          ctx.ellipse(-r * 0.05, 0, r * 0.98, r * 0.48, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // White belly
          if (!flash) {
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath();
            ctx.ellipse(-r * 0.08, r * 0.2, r * 0.82, r * 0.24, 0, 0, Math.PI);
            ctx.fill();
          }
          // Snapping jaws & teeth
          ctx.fillStyle = '#7f1d1d';
          ctx.beginPath();
          ctx.moveTo(-r * 0.98, r * 0.08);
          ctx.lineTo(-r * 0.42, r * 0.04);
          ctx.lineTo(-r * 0.5, r * 0.34);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          for (let t = 0; t < 3; t++) {
            ctx.beginPath();
            ctx.moveTo(-r * (0.9 - t * 0.15), r * 0.07);
            ctx.lineTo(-r * (0.83 - t * 0.15), r * 0.22);
            ctx.lineTo(-r * (0.76 - t * 0.15), r * 0.07);
            ctx.fill();
          }
          // Eye & gills
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(-r * 0.62, -r * 0.14, r * 0.08, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = Math.max(1.8, lw * 0.7);
          for (let g = 0; g < 3; g++) {
            ctx.beginPath();
            ctx.moveTo(-r * 0.18 + g * r * 0.12, -r * 0.12);
            ctx.lineTo(-r * 0.22 + g * r * 0.12, r * 0.16);
            ctx.stroke();
          }
          break;
        }

        case 'eagle': {
          // Giant Golden Eagle: broad flapping wings, golden hooked beak, crisp tail feathers
          const flap = Math.sin(time * 9.5 + o.id) * 0.55;
          // Back wing
          ctx.save();
          ctx.translate(r * 0.1, -r * 0.15);
          ctx.rotate(-0.45 - flap * 0.85);
          ctx.fillStyle = flash ? '#ffffff' : '#78350f';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(r * 0.9, -r * 0.85);
          ctx.lineTo(r * 1.15, -r * 0.1);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          // Body
          ctx.fillStyle = flash ? '#ffffff' : '#451a03';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 0.76, r * 0.42, -0.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // White bald eagle head
          ctx.fillStyle = flash ? '#ffffff' : '#f8fafc';
          ctx.beginPath();
          ctx.arc(-r * 0.58, -r * 0.14, r * 0.34, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Hooked golden beak
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.moveTo(-r * 0.86, -r * 0.18);
          ctx.lineTo(-r * 1.24, -r * 0.04);
          ctx.lineTo(-r * 0.82, r * 0.06);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(-r * 0.66, -r * 0.2, r * 0.075, 0, Math.PI * 2);
          ctx.fill();
          // Front flapping wing
          ctx.save();
          ctx.translate(r * 0.05, -r * 0.08);
          ctx.rotate(flap);
          ctx.fillStyle = flash ? '#ffffff' : '#92400e';
          ctx.beginPath();
          ctx.moveTo(-r * 0.2, 0);
          ctx.lineTo(r * 0.85, -r * 0.92);
          ctx.lineTo(r * 1.05, -r * 0.28);
          ctx.lineTo(r * 0.48, r * 0.2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          break;
        }

        case 'golem': {
          // Ancient Stone Golem: chiseled rock torso, glowing cyan runes, heavy floating fists
          const hover = Math.sin(o.animPhase * 1.8) * r * 0.08;
          ctx.fillStyle = flash ? '#ffffff' : '#475569';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw * 1.1;
          // Legs
          ctx.beginPath();
          ctx.roundRect(-r * 0.56, r * 0.28, r * 0.4, r * 0.6, 4);
          ctx.roundRect(r * 0.16, r * 0.28, r * 0.4, r * 0.6, 4);
          ctx.fill();
          ctx.stroke();
          // Angular boulder torso
          ctx.beginPath();
          ctx.moveTo(-r * 0.84, r * 0.26 - hover);
          ctx.lineTo(-r * 0.92, -r * 0.48 - hover);
          ctx.lineTo(-r * 0.42, -r * 0.96 - hover);
          ctx.lineTo(r * 0.42, -r * 0.96 - hover);
          ctx.lineTo(r * 0.92, -r * 0.48 - hover);
          ctx.lineTo(r * 0.84, r * 0.26 - hover);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Floating heavy stone fist
          ctx.fillStyle = flash ? '#ffffff' : '#64748b';
          ctx.beginPath();
          ctx.roundRect(-r * 1.18, -r * 0.22 + hover * 1.4, r * 0.44, r * 0.56, 6);
          ctx.fill();
          ctx.stroke();
          // Glowing cyan rune core & eyes
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.12 - hover);
          ctx.lineTo(r * 0.24, r * 0.1 - hover);
          ctx.lineTo(0, r * 0.34 - hover);
          ctx.lineTo(-r * 0.24, r * 0.1 - hover);
          ctx.closePath();
          ctx.fill();
          ctx.fillRect(-r * 0.42, -r * 0.64 - hover, r * 0.24, r * 0.12);
          ctx.fillRect(r * 0.18, -r * 0.64 - hover, r * 0.24, r * 0.12);
          break;
        }

        case 'dragon': {
          // Sky Dragon: sweeping crimson membrane wings, horned skull, glowing ember belly & flame puff
          const flap = Math.sin(time * 8 + o.id) * 0.48;
          ctx.save();
          ctx.translate(r * 0.15, -r * 0.15);
          ctx.rotate(flap - 0.2);
          ctx.fillStyle = flash ? '#ffffff' : '#b91c1c';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.moveTo(-r * 0.1, 0);
          ctx.lineTo(r * 0.5, -r * 1.15);
          ctx.lineTo(r * 1.18, -r * 0.65);
          ctx.lineTo(r * 0.85, -r * 0.12);
          ctx.lineTo(r * 0.45, -r * 0.26);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          // Body + tail
          ctx.fillStyle = flash ? '#ffffff' : '#991b1b';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.ellipse(0, r * 0.08, r * 0.85, r * 0.48, -0.08, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Glowing golden belly scales
          if (!flash) {
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.ellipse(-r * 0.05, r * 0.3, r * 0.58, r * 0.22, 0, 0, Math.PI);
            ctx.fill();
          }
          // Snout + horns
          ctx.fillStyle = flash ? '#ffffff' : '#dc2626';
          ctx.beginPath();
          ctx.moveTo(-r * 0.52, -r * 0.36);
          ctx.lineTo(-r * 1.24, -r * 0.08);
          ctx.lineTo(-r * 0.96, r * 0.2);
          ctx.lineTo(-r * 0.48, r * 0.12);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.moveTo(-r * 0.6, -r * 0.32);
          ctx.lineTo(-r * 0.22, -r * 0.86);
          ctx.lineTo(-r * 0.38, -r * 0.22);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Glowing eye & flame spark
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(-r * 0.72, -r * 0.12, r * 0.11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.arc(-r * 1.32, 0, r * (0.14 + Math.sin(time * 24) * 0.05), 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'spider': {
          // Venom Spider: 8 articulated scuttling legs, glossy abdomen with red hourglass, glowing multi-eyes
          const w = Math.sin(o.animPhase * 4.5);
          ctx.strokeStyle = '#18181b';
          ctx.lineWidth = Math.max(2.5, r * 0.12);
          for (let l = 0; l < 4; l++) {
            const side = l < 2 ? -1 : 1;
            const lx = (l % 2 === 0 ? 0.28 : 0.65) * side * r;
            const lift = (l % 2 === 0 ? w : -w) * r * 0.18;
            ctx.beginPath();
            ctx.moveTo(side * r * 0.24, 0);
            ctx.lineTo(lx, -r * 0.56 + lift);
            ctx.lineTo(lx * 1.38, r * 0.78);
            ctx.stroke();
          }
          // Bulbous abdomen
          ctx.fillStyle = flash ? '#ffffff' : '#27272a';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.ellipse(r * 0.32, -r * 0.08, r * 0.62, r * 0.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (!flash) {
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.moveTo(r * 0.3, -r * 0.28);
            ctx.lineTo(r * 0.48, -r * 0.06);
            ctx.lineTo(r * 0.3, r * 0.12);
            ctx.lineTo(r * 0.12, -r * 0.06);
            ctx.closePath();
            ctx.fill();
          }
          // Head
          ctx.fillStyle = flash ? '#ffffff' : '#18181b';
          ctx.beginPath();
          ctx.arc(-r * 0.42, r * 0.08, r * 0.36, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Multiple glowing neon red eyes
          ctx.fillStyle = '#f43f5e';
          ctx.beginPath();
          ctx.arc(-r * 0.58, r * 0.02, r * 0.09, 0, Math.PI * 2);
          ctx.arc(-r * 0.38, r * 0.0, r * 0.08, 0, Math.PI * 2);
          ctx.arc(-r * 0.5, r * 0.18, r * 0.06, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'cactus_beast': {
          // Prickly Cactus Beast: ribbed desert body, flailing arms, angry yellow eyes, blooming flower crown
          const sway = Math.sin(o.animPhase * 2.6) * 0.16;
          ctx.rotate(sway);
          ctx.fillStyle = flash ? '#ffffff' : '#16a34a';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw;
          // Thorny arms
          ctx.beginPath();
          ctx.roundRect(-r * 0.98, -r * 0.34, r * 0.45, r * 0.26, r * 0.12);
          ctx.roundRect(-r * 0.98, -r * 0.72, r * 0.26, r * 0.52, r * 0.12);
          ctx.roundRect(r * 0.52, -r * 0.22, r * 0.45, r * 0.26, r * 0.12);
          ctx.roundRect(r * 0.72, -r * 0.6, r * 0.26, r * 0.52, r * 0.12);
          ctx.fill();
          ctx.stroke();
          // Main trunk body
          ctx.beginPath();
          ctx.roundRect(-r * 0.52, -r * 0.88, r * 1.04, r * 1.72, r * 0.44);
          ctx.fill();
          ctx.stroke();
          // Pink blooming flower crown
          ctx.fillStyle = '#f472b6';
          ctx.beginPath();
          ctx.arc(-r * 0.18, -r * 0.92, r * 0.18, 0, Math.PI * 2);
          ctx.arc(r * 0.18, -r * 0.92, r * 0.18, 0, Math.PI * 2);
          ctx.arc(0, -r * 1.02, r * 0.18, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(0, -r * 0.92, r * 0.11, 0, Math.PI * 2);
          ctx.fill();
          // Fierce eyes & grimace
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(-r * 0.22, -r * 0.24, r * 0.12, 0, Math.PI * 2);
          ctx.arc(r * 0.22, -r * 0.24, r * 0.12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(-r * 0.24, -r * 0.24, r * 0.055, 0, Math.PI * 2);
          ctx.arc(r * 0.2, -r * 0.24, r * 0.055, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#14532d';
          ctx.lineWidth = Math.max(2, lw * 0.85);
          ctx.beginPath();
          ctx.moveTo(-r * 0.24, r * 0.12);
          ctx.lineTo(r * 0.24, r * 0.12);
          ctx.stroke();
          break;
        }

        case 'crate':
        default: {
          // Reinforced Wooden Loot Crate with iron corners & rivets
          ctx.fillStyle = flash ? '#ffffff' : '#b45309';
          ctx.strokeStyle = '#3a1a05';
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.roundRect(-r * 0.78, -r * 0.78, r * 1.56, r * 1.56, 5);
          ctx.fill();
          ctx.stroke();

          if (!flash) {
            // Plank slats shading
            ctx.fillStyle = '#d97706';
            ctx.fillRect(-r * 0.72, -r * 0.72, r * 1.44, r * 0.36);
            ctx.fillStyle = '#92400e';
            ctx.fillRect(-r * 0.72, r * 0.36, r * 1.44, r * 0.36);
            ctx.strokeStyle = '#451a03';
            ctx.lineWidth = Math.max(1.5, lw * 0.7);
            ctx.beginPath();
            ctx.moveTo(-r * 0.74, -r * 0.26);
            ctx.lineTo(r * 0.74, -r * 0.26);
            ctx.moveTo(-r * 0.74, r * 0.26);
            ctx.lineTo(r * 0.74, r * 0.26);
            ctx.stroke();
          }

          // Cross brace
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = Math.max(3, r * 0.14);
          ctx.beginPath();
          ctx.moveTo(-r * 0.62, -r * 0.62);
          ctx.lineTo(r * 0.62, r * 0.62);
          ctx.moveTo(r * 0.62, -r * 0.62);
          ctx.lineTo(-r * 0.62, r * 0.62);
          ctx.stroke();

          // Outer steel corner rivets
          ctx.fillStyle = '#cbd5e1';
          for (const rx of [-r * 0.6, r * 0.6]) {
            for (const ry of [-r * 0.6, r * 0.6]) {
              ctx.beginPath();
              ctx.arc(rx, ry, Math.max(2, r * 0.08), 0, Math.PI * 2);
              ctx.fill();
            }
          }
          break;
        }
      }

      // Orbiting dizzy stars when monster is KO'd!
      if (!o.alive && !o.isDestructibleProp) {
        ctx.fillStyle = '#fde047';
        for (let s = 0; s < 3; s++) {
          const sa = time * 9 + (s * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.arc(Math.cos(sa) * r * 0.68, -r * 0.85 + Math.sin(sa) * r * 0.22, Math.max(3, r * 0.12), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();

      // Sleek rounded HP bar when damaged
      if (o.alive && o.hp < o.maxHp) {
        const bw = Math.max(30, r * 1.48);
        const bh = 6;
        const pct = Math.max(0, o.hp / o.maxHp);
        const by = sy - r * 1.56;
        ctx.fillStyle = 'rgba(10, 15, 24, 0.88)';
        ctx.beginPath();
        ctx.roundRect(sx - bw / 2, by, bw, bh, 3);
        ctx.fill();
        ctx.fillStyle = pct > 0.55 ? '#22c55e' : pct > 0.28 ? '#f59e0b' : '#ef4444';
        ctx.beginPath();
        ctx.roundRect(sx - bw / 2 + 1, by + 1, (bw - 2) * pct, bh - 2, 2);
        ctx.fill();
      }
    }
  }

  private drawLaserBeam(ctx: CanvasRenderingContext2D, beam: LaserBeamVfx, toScreenX: (x: number) => number, toScreenY: (y: number) => number, zoom: number): void {
    const u = Math.max(0, beam.timer / beam.maxTimer);
    const x1 = toScreenX(beam.x1);
    const y1 = toScreenY(beam.y1);
    const x2 = toScreenX(beam.x2);
    const y2 = toScreenY(beam.y2);
    const thick = beam.thickness ?? 1.0;

    ctx.save();
    ctx.lineCap = 'round';
    if (beam.style === 'elastic') {
      // Stretching Mr. Fantastic arm + giant shock fist
      ctx.strokeStyle = '#0284c7';
      ctx.globalAlpha = Math.min(1, u * 1.4);
      ctx.lineWidth = Math.max(8, zoom * 0.42 * thick);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = Math.max(3, zoom * 0.14);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.fillStyle = '#fde68a';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = Math.max(2.5, zoom * 0.1);
      ctx.beginPath();
      ctx.arc(x2, y2, zoom * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (beam.style === 'flora') {
      // Sweeping glowing Groot vine surge
      const segs = 12;
      ctx.strokeStyle = '#713f12';
      ctx.globalAlpha = Math.min(1, u * 1.3);
      ctx.lineWidth = Math.max(8, zoom * 0.44 * thick * u);
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const px = x1 + (x2 - x1) * t;
        const py = y1 + (y2 - y1) * t + Math.sin(t * Math.PI * 4) * zoom * 0.35;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = Math.max(4, zoom * 0.18 * thick * u);
      ctx.stroke();
    } else if (beam.style === 'lasso') {
      // Wonder Woman braided golden Lasso of Truth whip
      const segs = 14;
      ctx.strokeStyle = '#facc15';
      ctx.globalAlpha = Math.min(1, u * 1.4);
      ctx.lineWidth = Math.max(8, zoom * 0.42 * thick * u);
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const px = x1 + (x2 - x1) * t;
        const py = y1 + (y2 - y1) * t + Math.sin(t * Math.PI * 5) * zoom * 0.28 * u;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = Math.max(3, zoom * 0.16 * thick * u);
      ctx.stroke();
      // Glowing lasso loop at tip
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(3, zoom * 0.12);
      ctx.beginPath();
      ctx.ellipse(x2, y2, zoom * 0.56, zoom * 0.34, -0.15, 0, Math.PI * 2);
      ctx.stroke();
    } else if (beam.style === 'heat_vision') {
      // Superman blazing dual crimson solar eye-laser
      ctx.strokeStyle = '#dc2626';
      ctx.globalAlpha = u * 0.72;
      ctx.lineWidth = Math.max(16, zoom * 0.92 * thick * u);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.strokeStyle = '#fb7185';
      ctx.globalAlpha = u * 0.9;
      ctx.lineWidth = Math.max(8, zoom * 0.44 * thick * u);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = u;
      ctx.lineWidth = Math.max(3.5, zoom * 0.2 * thick * u);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    } else if (
      beam.style === 'repulsor' ||
      beam.style === 'photon' ||
      beam.style === 'mind_beam' ||
      beam.style === 'cosmic_surf' ||
      beam.style === 'solar_void' ||
      beam.style === 'emerald_construct' ||
      beam.style === 'martian_vision' ||
      beam.style === 'krypton_beam'
    ) {
      const outerCol =
        beam.style === 'repulsor'
          ? '#0284c7'
          : beam.style === 'cosmic_surf'
          ? '#38bdf8'
          : beam.style === 'emerald_construct'
          ? '#16a34a'
          : beam.style === 'martian_vision'
          ? '#dc2626'
          : beam.style === 'krypton_beam'
          ? '#0ea5e9'
          : beam.style === 'solar_void'
          ? '#f59e0b'
          : beam.style === 'photon'
          ? '#f59e0b'
          : '#eab308';
      const midCol =
        beam.style === 'repulsor'
          ? '#38bdf8'
          : beam.style === 'cosmic_surf'
          ? '#e0f2fe'
          : beam.style === 'emerald_construct'
          ? '#4ade80'
          : beam.style === 'martian_vision'
          ? '#fb7185'
          : beam.style === 'krypton_beam'
          ? '#ef4444'
          : beam.style === 'solar_void'
          ? '#fef08a'
          : beam.style === 'photon'
          ? '#fde047'
          : '#fef08a';
      ctx.strokeStyle = outerCol;
      ctx.globalAlpha = u * 0.68;
      ctx.lineWidth = Math.max(18, zoom * 1.0 * thick * u);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.strokeStyle = midCol;
      ctx.globalAlpha = u * 0.92;
      ctx.lineWidth = Math.max(9, zoom * 0.5 * thick * u);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = u;
      ctx.lineWidth = Math.max(4, zoom * 0.22 * thick * u);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      // Muzzle flare ring
      ctx.fillStyle = midCol;
      ctx.globalAlpha = u * 0.85;
      ctx.beginPath();
      ctx.arc(x1, y1, zoom * 0.52 * u, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = beam.color;
      ctx.globalAlpha = u * (beam.style === 'optic' ? 0.72 : 0.55);
      ctx.lineWidth = Math.max(12, zoom * 0.75 * thick * u);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = beam.style === 'optic' ? '#ffe4e6' : '#ffffff';
      ctx.globalAlpha = u;
      ctx.lineWidth = Math.max(4, zoom * 0.24 * thick * u);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawLightningBolts(
    ctx: CanvasRenderingContext2D,
    bolts: LightningBoltVfx[],
    toScreenX: (x: number) => number,
    toScreenY: (y: number) => number,
    zoom: number
  ): void {
    for (let i = 0; i < bolts.length; i++) {
      const b = bolts[i];
      if (!b.active || b.timer <= 0) continue;
      const u = Math.max(0, b.timer / b.maxTimer);
      const sx = toScreenX(b.x);
      const syTop = toScreenY(b.yTop);
      const syBot = toScreenY(b.yBottom);
      const steps = 10;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const buildPath = () => {
        ctx.beginPath();
        ctx.moveTo(sx, syTop);
        for (let s = 1; s < steps; s++) {
          const t = s / steps;
          const jitter = (hash1D(b.seed + s * 19.3) - 0.5) * zoom * 2.2;
          ctx.lineTo(sx + jitter, syTop + (syBot - syTop) * t);
        }
        ctx.lineTo(sx, syBot);
      };

      buildPath();
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = u * 0.72;
      ctx.lineWidth = Math.max(10, zoom * 0.58 * u);
      ctx.stroke();

      buildPath();
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = u;
      ctx.lineWidth = Math.max(3, zoom * 0.2 * u);
      ctx.stroke();

      // Ground impact flash ring
      ctx.fillStyle = '#fef08a';
      ctx.globalAlpha = u * 0.75;
      ctx.beginPath();
      ctx.ellipse(sx, syBot, zoom * 1.45 * (1.2 - u * 0.4), zoom * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawShockwave(ctx: CanvasRenderingContext2D, sw: ShockwaveVfx, toScreenX: (x: number) => number, toScreenY: (y: number) => number, zoom: number): void {
    const u = Math.max(0, sw.timer / sw.maxTimer);
    const sx = toScreenX(sw.x);
    const sy = toScreenY(sw.y);
    const sr = sw.radius * zoom;
    const outerCol = sw.color ?? '#a855f7';
    ctx.save();
    ctx.globalAlpha = u * 0.85;
    ctx.strokeStyle = outerCol;
    ctx.lineWidth = Math.max(4, zoom * 0.55 * u);
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = u * 0.75;
    ctx.lineWidth = Math.max(2, zoom * 0.16 * u);
    ctx.beginPath();
    ctx.arc(sx, sy, sr * 0.92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, projectiles: Projectile[], toScreenX: (x: number) => number, toScreenY: (y: number) => number, zoom: number, time: number, bloomFx = true): void {
    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      const sx = toScreenX(p.x);
      const sy = toScreenY(p.y);
      const r = p.radius * zoom;
      const angle = Math.atan2(-p.vy, p.vx);

      if (bloomFx) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = p.color ?? '#38bdf8';
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.arc(sx, sy, r * 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(sx, sy);

      if (p.kind === 'cap_shield') {
        ctx.rotate(p.spin ?? time * 18);
        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1d4ed8';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
        ctx.fill();
        this.drawFourPointStar(ctx, 0, 0, r * 0.25, '#ffffff');
      } else if (p.kind === 'mjolnir') {
        ctx.rotate(p.spin ?? time * 20);
        // Electric aura
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
        ctx.stroke();
        // Handle
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-r * 0.14, 0, r * 0.28, r * 1.0);
        // Uru Hammer head
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-r * 0.82, -r * 0.72, r * 1.64, r * 0.88, r * 0.16);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(-r * 0.6, -r * 0.52, r * 1.2, r * 0.16);
      } else if (p.kind === 'doom_magic') {
        ctx.rotate(p.spin ?? time * 10);
        // Dark mystic core + emerald runes
        ctx.fillStyle = '#052e16';
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = Math.max(3, r * 0.22);
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 2;
        ctx.strokeRect(-r * 0.55, -r * 0.55, r * 1.1, r * 1.1);
        ctx.fillStyle = '#bbf7d0';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ten_rings') {
        ctx.rotate(p.spin ?? time * 16);
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = Math.max(4, r * 0.36);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = Math.max(2, r * 0.18);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'claw_slash' || p.kind === 'katana_wave' || p.kind === 'gamora_slash') {
        ctx.rotate(angle);
        const col = p.color ?? '#e2e8f0';
        const sec = p.secondaryColor ?? '#facc15';
        ctx.strokeStyle = sec;
        ctx.lineWidth = Math.max(4, r * 0.34);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-r * 0.5, 0, r * 1.15, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(2.5, r * 0.2);
        ctx.beginPath();
        ctx.arc(-r * 0.4, 0, r * 1.08, -Math.PI * 0.38, Math.PI * 0.38);
        ctx.stroke();
      } else if (p.kind === 'trick_arrow') {
        ctx.rotate(angle);
        // Arrow shaft
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = Math.max(3, r * 0.22);
        ctx.beginPath();
        ctx.moveTo(-r * 1.6, 0);
        ctx.lineTo(r * 1.1, 0);
        ctx.stroke();
        // Glowing explosive arrowhead
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(r * 1.6, 0);
        ctx.lineTo(r * 0.7, -r * 0.48);
        ctx.lineTo(r * 0.7, r * 0.48);
        ctx.closePath();
        ctx.fill();
        // Fletching
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(-r * 1.75, -r * 0.34, r * 0.5, r * 0.68);
      } else if (p.kind === 'cluster_rocket') {
        ctx.rotate(angle);
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-r * 1.2, -r * 0.42, r * 2.0, r * 0.84, r * 0.25);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(r * 1.4, 0);
        ctx.lineTo(r * 0.65, -r * 0.46);
        ctx.lineTo(r * 0.65, r * 0.46);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(-r * 1.35, 0, r * 0.36, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'phoenix_wave') {
        ctx.rotate(angle);
        ctx.fillStyle = '#ec4899';
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.moveTo(r * 1.5, 0);
        ctx.quadraticCurveTo(0, -r * 1.65, -r * 1.4, -r * 1.25);
        ctx.quadraticCurveTo(-r * 0.45, 0, -r * 1.4, r * 1.25);
        ctx.quadraticCurveTo(0, r * 1.65, r * 1.5, 0);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(r * 0.3, 0, r * 0.52, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'web_shot') {
        // Spider-Man sticky web orb + radial web threads
        ctx.rotate(p.spin ?? time * 10);
        ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = Math.max(1.5, r * 0.08);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#cbd5e1';
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * r * 1.45, Math.sin(a) * r * 1.45);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'batarang') {
        // Batman spinning dark-metal bat blade
        ctx.rotate(p.spin ?? time * 24);
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = Math.max(1.6, r * 0.1);
        ctx.beginPath();
        ctx.moveTo(-r * 1.35, 0);
        ctx.lineTo(-r * 0.45, -r * 0.6);
        ctx.lineTo(0, -r * 0.22);
        ctx.lineTo(r * 0.45, -r * 0.6);
        ctx.lineTo(r * 1.35, 0);
        ctx.lineTo(r * 0.42, r * 0.38);
        ctx.lineTo(0, r * 0.12);
        ctx.lineTo(-r * 0.42, r * 0.38);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'water_block') {
        // Aquaman heavy translucent aqua water cube
        ctx.rotate((p.spin ?? 0) * 0.35);
        ctx.fillStyle = 'rgba(6, 182, 212, 0.72)';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = Math.max(2.2, r * 0.12);
        ctx.beginPath();
        ctx.roundRect(-r * 0.92, -r * 0.92, r * 1.84, r * 1.84, r * 0.24);
        ctx.fill();
        ctx.stroke();
        // Glossy sheen highlight inside water cube
        ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
        ctx.beginPath();
        ctx.roundRect(-r * 0.68, -r * 0.68, r * 0.72, r * 0.36, r * 0.12);
        ctx.fill();
        ctx.fillStyle = 'rgba(14, 116, 144, 0.55)';
        ctx.beginPath();
        ctx.roundRect(-r * 0.72, r * 0.25, r * 1.44, r * 0.42, r * 0.12);
        ctx.fill();
      } else if (p.kind === 'eldritch_disc') {
        // Doctor Strange spinning golden sacred mandala
        ctx.rotate((p.spin ?? 0) + time * 18);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = Math.max(2.5, r * 0.18);
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = Math.max(1.8, r * 0.12);
        ctx.strokeRect(-r * 0.68, -r * 0.68, r * 1.36, r * 1.36);
        ctx.rotate(Math.PI / 4);
        ctx.strokeRect(-r * 0.68, -r * 0.68, r * 1.36, r * 1.36);
      } else if (p.kind === 'chaos_hex') {
        // Scarlet Witch glowing crimson hex orb
        ctx.rotate(time * 12 + p.id);
        ctx.fillStyle = '#9f1239';
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = Math.max(3, r * 0.22);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const px = Math.cos(a) * r * 1.08;
          const py = Math.sin(a) * r * 1.08;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffe4e6';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'illusion_dagger') {
        // Loki emerald glowing mystic dagger
        ctx.rotate(angle);
        ctx.fillStyle = '#22c55e';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = Math.max(1.5, r * 0.14);
        ctx.beginPath();
        ctx.moveTo(r * 1.55, 0);
        ctx.lineTo(-r * 0.45, -r * 0.45);
        ctx.lineTo(-r * 1.25, 0);
        ctx.lineTo(-r * 0.45, r * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'pym_disc') {
        // Ant-Man spinning red-cyan Pym regulator disc
        ctx.rotate((p.spin ?? 0) + time * 20);
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = Math.max(2.5, r * 0.18);
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.02, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'tactical_round' || p.kind === 'gatling_bolt') {
        // Winter Soldier / Punisher / War Machine tracer round
        ctx.rotate(angle);
        ctx.fillStyle = p.secondaryColor ?? '#ef4444';
        ctx.beginPath();
        ctx.roundRect(-r * 2.1, -r * 0.32, r * 2.4, r * 0.64, r * 0.25);
        ctx.fill();
        ctx.fillStyle = p.color ?? '#f8fafc';
        ctx.beginPath();
        ctx.roundRect(-r * 0.6, -r * 0.32, r * 1.65, r * 0.64, r * 0.3);
        ctx.fill();
      } else if (p.kind === 'blade_chaos') {
        // Kratos: blazing chained Spartan Blade of Chaos!
        ctx.rotate(angle + time * 14);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = Math.max(2.5, r * 0.22);
        ctx.setLineDash([r * 0.3, r * 0.2]);
        ctx.beginPath();
        ctx.moveTo(-r * 2.4, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(-r * 0.4, -r * 0.35);
        ctx.quadraticCurveTo(r * 0.9, -r * 0.95, r * 1.45, r * 0.15);
        ctx.quadraticCurveTo(r * 0.5, r * 0.35, -r * 0.4, r * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(r * 0.35, -r * 0.12, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'hellfire_chain') {
        // Ghost Rider: fiery glowing chain link whip + burning head
        ctx.rotate(angle);
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = Math.max(3, r * 0.34);
        ctx.setLineDash([r * 0.42, r * 0.22]);
        ctx.beginPath();
        ctx.moveTo(-r * 2.4, 0);
        ctx.lineTo(r * 0.8, 0);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(r * 0.65, 0, r * 0.52, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'crescent_dart') {
        // Moon Knight: spinning luminous silver crescent moon
        ctx.rotate(time * 22 + (p.spin ?? 0));
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.92, -Math.PI * 0.72, Math.PI * 0.72);
        ctx.arc(r * 0.28, 0, r * 0.62, Math.PI * 0.72, -Math.PI * 0.72, true);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'glaive_wave' || p.kind === 'redwing_wing') {
        // Blade spinning glaive / Falcon sweeping Redwing
        ctx.rotate(time * 20);
        ctx.fillStyle = p.color ?? '#ef4444';
        for (let i = 0; i < 3; i++) {
          ctx.rotate((Math.PI * 2) / 3);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(r * 1.15, -r * 0.24);
          ctx.lineTo(r * 0.85, r * 0.22);
          ctx.closePath();
          ctx.fill();
        }
      } else if (p.kind === 'hardlight_fist') {
        // Ms. Marvel: giant crystalline violet hard-light fist
        ctx.rotate(angle);
        ctx.fillStyle = 'rgba(168,85,247,0.85)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = Math.max(2.2, r * 0.14);
        ctx.beginPath();
        ctx.roundRect(-r * 0.9, -r * 0.72, r * 1.85, r * 1.44, r * 0.35);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'chaos_mallet') {
        // Harley Quinn: giant spinning pink/cyan mallet
        ctx.rotate(time * 18);
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = Math.max(3, r * 0.2);
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.15);
        ctx.lineTo(0, r * 0.55);
        ctx.stroke();
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(-r * 0.85, r * 0.25, r * 1.7, r * 0.78);
        ctx.fillStyle = '#06b6d4';
        ctx.fillRect(-r * 0.85, r * 0.25, r * 0.45, r * 0.78);
        ctx.fillRect(r * 0.4, r * 0.25, r * 0.45, r * 0.78);
      } else if (p.kind === 'emerald_arrow') {
        // Green Arrow: glowing emerald energy arrow
        ctx.rotate(angle);
        ctx.strokeStyle = '#86efac';
        ctx.lineWidth = Math.max(2.5, r * 0.22);
        ctx.beginPath();
        ctx.moveTo(-r * 1.8, 0);
        ctx.lineTo(r * 1.1, 0);
        ctx.stroke();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.moveTo(r * 1.6, 0);
        ctx.lineTo(r * 0.7, -r * 0.45);
        ctx.lineTo(r * 0.7, r * 0.45);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'sonic_orb') {
        // Cyborg: expanding acoustic cyan-crimson ring orb
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = Math.max(2.5, r * 0.22);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'fire' || p.kind === 'torch_flame') {
        ctx.rotate(angle);
        const flick = 1 + Math.sin(time * 28 + p.id) * 0.18;
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.ellipse(-r * 0.4, 0, r * 1.6 * flick, r * 0.95, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.rotate(angle);
        ctx.fillStyle = p.color ?? '#0284c7';
        ctx.beginPath();
        ctx.roundRect(-r * 1.8, -r * 0.45, r * 3.0, r * 0.9, r * 0.4);
        ctx.fill();
        ctx.fillStyle = p.secondaryColor ?? '#e0f2fe';
        ctx.beginPath();
        ctx.roundRect(-r * 1.2, -r * 0.22, r * 2.1, r * 0.44, r * 0.2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawGroundShadow(
    ctx: CanvasRenderingContext2D, physics: PhysicsState, vehicle: VehicleDef, mapId: MapId,
    toScreenX: (x: number) => number, toScreenY: (y: number) => number, zoom: number
  ): void {
    const gY = getTerrainHeight(mapId, physics.x);
    const alt = Math.max(0, physics.y - gY - vehicle.wheelRadius);
    const alpha = Math.max(0.06, 0.34 - alt * 0.055);
    const widthScale = Math.max(0.45, 1 - alt * 0.08);
    ctx.fillStyle = `rgba(10, 15, 24, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(toScreenX(physics.x), toScreenY(gY) + 3, vehicle.chassisWidth * 0.56 * zoom * widthScale, Math.max(4, zoom * 0.22), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawVehicle(
    ctx: CanvasRenderingContext2D, physics: PhysicsState, vehicle: VehicleDef, map: MapDef,
    selectedPower: PowerType, toScreenX: (x: number) => number, toScreenY: (y: number) => number,
    zoom: number, time: number, crash: CrashSequenceState | null = null, characterId: CharacterId = 'classic',
    hideDriver = false
  ): void {
    const isCrashing = Boolean(crash && crash.active);
    const rearDetached = Boolean(crash?.active && crash.tyres[0]?.detached);
    const frontDetached = Boolean(crash?.active && crash.tyres[1]?.detached);
    const cosA = Math.cos(physics.angle);
    const sinA = Math.sin(physics.angle);

    const drawStrut = (localX: number, wx: number, wy: number) => {
      const mountX = toScreenX(physics.x + localX * cosA);
      const mountY = toScreenY(physics.y + localX * sinA);
      const hubX = toScreenX(wx);
      const hubY = toScreenY(wy);

      if (vehicle.silhouette === 'spaceship') {
        // Subtle anti-gravity plasma tether instead of heavy coil struts
        ctx.save();
        ctx.strokeStyle = vehicle.glowColor ?? '#38bdf8';
        ctx.globalAlpha = 0.52 + Math.sin(time * 12) * 0.16;
        ctx.lineWidth = Math.max(4, zoom * 0.24);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(mountX, mountY);
        ctx.lineTo(hubX, hubY);
        ctx.stroke();
        ctx.restore();
        return;
      }

      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = Math.max(3, zoom * 0.14);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(toScreenX(physics.x), toScreenY(physics.y - 0.12));
      ctx.lineTo(hubX, hubY);
      ctx.stroke();

      const dx = hubX - mountX;
      const dy = hubY - mountY;
      const len = Math.hypot(dx, dy);
      if (len > 4) {
        const nx = -dy / len;
        const ny = dx / len;
        ctx.strokeStyle = vehicle.accentColor;
        ctx.lineWidth = Math.max(2, zoom * 0.085);
        ctx.beginPath();
        ctx.moveTo(mountX, mountY);
        for (let i = 1; i < 5; i++) {
          const t = i / 5;
          const side = i % 2 === 0 ? 1 : -1;
          ctx.lineTo(mountX + dx * t + nx * side * zoom * 0.14, mountY + dy * t + ny * side * zoom * 0.14);
        }
        ctx.lineTo(hubX, hubY);
        ctx.stroke();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = Math.max(1.8, zoom * 0.06);
        ctx.beginPath();
        ctx.moveTo(mountX, mountY);
        ctx.lineTo(hubX, hubY);
        ctx.stroke();
      }
    };

    drawStrut(vehicle.rearWheelOffset, physics.rear.worldX, physics.rear.worldY);
    drawStrut(vehicle.frontWheelOffset, physics.front.worldX, physics.front.worldY);

    ctx.save();
    ctx.translate(toScreenX(physics.x), toScreenY(physics.y));
    ctx.rotate(-physics.angle);

    // Modern vehicle neon underglow strip
    if (vehicle.glowColor) {
      ctx.fillStyle = vehicle.glowColor;
      ctx.globalAlpha = 0.28 + Math.sin(time * 5) * 0.08;
      ctx.beginPath();
      ctx.ellipse(0, zoom * 0.42, vehicle.chassisWidth * 0.45 * zoom, zoom * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Active Nitro / Boost Pad flame jet (cached gradient, zero per-frame allocation)
    if (physics.nitroActive || physics.boostPadTimer > 0) {
      const flicker = 0.8 + Math.random() * 0.44;
      const ex = -vehicle.chassisWidth * 0.52 * zoom;
      const ey = -zoom * 0.05;
      const flameLen = zoom * (physics.boostPadTimer > 0 ? 2.3 : 1.9) * flicker;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.fillStyle = this.nitroFlameGrad!;
      ctx.beginPath();
      ctx.moveTo(0, -zoom * 0.26);
      ctx.lineTo(-flameLen, 0);
      ctx.lineTo(0, zoom * 0.26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(0, -zoom * 0.11);
      ctx.lineTo(-flameLen * 0.52, 0);
      ctx.lineTo(0, zoom * 0.11);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Headlight cone on dusk/dark maps (cached gradient)
    if (map.hasDarknessLights) {
      const hx = vehicle.chassisWidth * 0.48 * zoom;
      const hy = -zoom * 0.22;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.fillStyle = this.headlightBrightGrad!;
      ctx.beginPath();
      ctx.moveTo(0, -zoom * 0.14);
      ctx.lineTo(zoom * 9.5, -zoom * 2.2);
      ctx.lineTo(zoom * 9.5, zoom * 1.7);
      ctx.lineTo(0, zoom * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (!isCrashing && !hideDriver) {
      this.drawDriver(ctx, vehicle, physics, zoom, time, characterId);
    }
    this.drawChassisSilhouette(ctx, vehicle, physics, zoom);

    // Scorch marks, cracks & flickering wreckage fire when crashed
    if (isCrashing) {
      const cw = vehicle.chassisWidth * zoom;
      const ch = vehicle.chassisHeight * zoom;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
      ctx.beginPath();
      ctx.ellipse(-cw * 0.12, -ch * 0.08, cw * 0.42, ch * 0.38, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cw * 0.25, -ch * 0.14, cw * 0.28, ch * 0.26, 0.22, 0, Math.PI * 2);
      ctx.fill();

      // Jagged crack lines across body
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = Math.max(1.8, zoom * 0.065);
      ctx.beginPath();
      ctx.moveTo(-cw * 0.3, -ch * 0.32);
      ctx.lineTo(-cw * 0.14, -ch * 0.08);
      ctx.lineTo(-cw * 0.2, ch * 0.14);
      ctx.moveTo(cw * 0.08, -ch * 0.36);
      ctx.lineTo(cw * 0.18, -ch * 0.06);
      ctx.lineTo(cw * 0.32, ch * 0.12);
      ctx.stroke();

      // Flickering wreckage flames from the hood
      const flicker = 0.8 + Math.sin(time * 24) * 0.25;
      const fx = cw * 0.22;
      const fy = -ch * 0.35;
      ctx.fillStyle = 'rgba(249, 115, 22, 0.9)';
      ctx.beginPath();
      ctx.moveTo(fx - zoom * 0.35, fy + zoom * 0.1);
      ctx.quadraticCurveTo(fx - zoom * 0.15, fy - zoom * 0.85 * flicker, fx + zoom * 0.08, fy - zoom * 1.1 * flicker);
      ctx.quadraticCurveTo(fx + zoom * 0.32, fy - zoom * 0.65 * flicker, fx + zoom * 0.36, fy + zoom * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.92)';
      ctx.beginPath();
      ctx.moveTo(fx - zoom * 0.16, fy + zoom * 0.05);
      ctx.quadraticCurveTo(fx, fy - zoom * 0.65 * flicker, fx + zoom * 0.18, fy + zoom * 0.05);
      ctx.closePath();
      ctx.fill();
    }

    // Mounted Roof/Hood Combat Weapon Pod with recoil animation!
    const podColor = POWER_META[selectedPower].color;
    const recoil = physics.weaponRecoil * zoom * 0.24;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(zoom * 0.55 - recoil, -zoom * 0.72, zoom * 0.95, zoom * 0.34, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = podColor;
    ctx.fillRect(zoom * 1.32 - recoil, -zoom * 0.66, zoom * 0.26, zoom * 0.22);

    // Glowing brake lights when braking!
    if (physics.braking) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(-vehicle.chassisWidth * 0.49 * zoom, -zoom * 0.08, zoom * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active Magnet Field swirling rings around car
    if (physics.magnetTimer > 0) {
      const mAlpha = Math.min(0.65, physics.magnetTimer * 0.4);
      ctx.strokeStyle = `rgba(34, 211, 238, ${mAlpha.toFixed(2)})`;
      ctx.lineWidth = 2.5;
      for (let ring = 0; ring < 2; ring++) {
        const phase = (time * 2.2 + ring * 0.5) % 1;
        const rr = zoom * (1.8 + phase * 2.4);
        ctx.globalAlpha = mAlpha * (1 - phase);
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Active Energy Shield shimmering dome around car
    if (physics.shieldTimer > 0) {
      const pulse = 1 + Math.sin(time * 8) * 0.04;
      const sr = vehicle.chassisWidth * 0.68 * zoom * pulse;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.strokeStyle = physics.shieldTimer < 2.2 && Math.sin(time * 24) > 0 ? '#facc15' : '#60a5fa';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, -zoom * 0.15, sr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    if (!rearDetached) {
      this.drawWheel(ctx, physics.rear.worldX, physics.rear.worldY, physics.rear.angle, vehicle, toScreenX, toScreenY, zoom);
    } else {
      // Exposed broken smoking axle hub
      const hx = toScreenX(physics.rear.worldX);
      const hy = toScreenY(physics.rear.worldY);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(hx, hy, zoom * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (!frontDetached) {
      this.drawWheel(ctx, physics.front.worldX, physics.front.worldY, physics.front.angle, vehicle, toScreenX, toScreenY, zoom);
    } else {
      const hx = toScreenX(physics.front.worldX);
      const hy = toScreenY(physics.front.worldY);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(hx, hy, zoom * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  private drawCrashDebris(
    ctx: CanvasRenderingContext2D,
    crash: CrashSequenceState,
    toScreenX: (x: number) => number,
    toScreenY: (y: number) => number,
    zoom: number
  ): void {
    for (let i = 0; i < crash.debris.length; i++) {
      const d = crash.debris[i];
      ctx.save();
      ctx.translate(toScreenX(d.x), toScreenY(d.y));
      ctx.rotate(-d.angle);
      ctx.fillStyle = d.color;
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = 1.4;
      const rw = Math.max(4, d.w * zoom);
      const rh = Math.max(3, d.h * zoom);
      ctx.fillRect(-rw * 0.5, -rh * 0.5, rw, rh);
      ctx.strokeRect(-rw * 0.5, -rh * 0.5, rw, rh);
      ctx.restore();
    }
  }

  private drawDetachedTyres(
    ctx: CanvasRenderingContext2D,
    crash: CrashSequenceState,
    v: VehicleDef,
    mapId: MapId,
    toScreenX: (x: number) => number,
    toScreenY: (y: number) => number,
    zoom: number,
    time: number
  ): void {
    for (let i = 0; i < crash.tyres.length; i++) {
      const t = crash.tyres[i];
      if (!t.detached) continue;
      // Soft ground shadow under flying/bouncing tyre
      const gy = getTerrainHeight(mapId, t.x);
      const alt = Math.max(0, t.y - gy - t.radius);
      ctx.fillStyle = `rgba(10,15,24,${Math.max(0.08, 0.34 - alt * 0.06).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(toScreenX(t.x), toScreenY(gy) + 2, t.radius * zoom * 0.95, Math.max(3, zoom * 0.16), 0, 0, Math.PI * 2);
      ctx.fill();
      this.drawDamagedWheel(ctx, t, v, toScreenX, toScreenY, zoom, time);
    }
  }

  private drawDamagedWheel(
    ctx: CanvasRenderingContext2D,
    t: DetachedTyre,
    v: VehicleDef,
    toScreenX: (x: number) => number,
    toScreenY: (y: number) => number,
    zoom: number,
    time: number
  ): void {
    const sx = toScreenX(t.x);
    const sy = toScreenY(t.y);
    const r = t.radius * zoom;
    const squash = 1 - t.damageLevel * 0.16;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-t.angle);
    // Flat / warped rubber tire profile
    ctx.scale(1 + t.damageLevel * 0.12, squash);

    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Jagged torn tread chunks missing around the tire!
    const lugs = 10;
    for (let i = 0; i < lugs; i++) {
      if (i === 2 || i === 3 || i === 7) continue; // torn off chunks
      ctx.save();
      ctx.rotate((i / lugs) * Math.PI * 2);
      ctx.fillStyle = i === 1 || i === 6 ? '#374151' : '#090d14';
      ctx.fillRect(-r * 0.13, -r * 1.05, r * 0.24, r * 0.15);
      ctx.restore();
    }

    // Cracked inner rim & bent spokes
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = Math.max(1.8, r * 0.1);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0.25, Math.PI * 1.85);
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    for (let s = 0; s < 5; s++) {
      ctx.save();
      ctx.rotate((s / 5) * Math.PI * 2 + (s === 2 ? 0.35 : s === 4 ? -0.25 : 0));
      ctx.fillRect(-r * 0.08, -r * 0.46, r * 0.16, r * 0.38);
      ctx.restore();
    }

    // Crack line across rim
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.18);
    ctx.lineTo(-r * 0.05, r * 0.08);
    ctx.lineTo(r * 0.38, -r * 0.28);
    ctx.stroke();

    // Small spark/glow on damaged axle bolt
    ctx.fillStyle = Math.sin(time * 22 + t.angle) > 0 ? '#fde047' : v.accentColor;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawInjuredDriver(
    ctx: CanvasRenderingContext2D,
    crash: CrashSequenceState,
    vehicle: VehicleDef,
    mapId: MapId,
    toScreenX: (x: number) => number,
    toScreenY: (y: number) => number,
    zoom: number,
    time: number,
    characterId: CharacterId = 'classic'
  ): void {
    const ch = CHARACTERS[characterId] ?? CHARACTERS.classic;
    const d = crash.driver;

    // 1. Popped-off cracked helmet rolling nearby
    const hGround = getTerrainHeight(mapId, d.hx);
    const hAlt = Math.max(0, d.hy - hGround - 0.28);
    ctx.fillStyle = `rgba(10,15,24,${Math.max(0.08, 0.3 - hAlt * 0.06).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(toScreenX(d.hx), toScreenY(hGround) + 2, zoom * 0.32, Math.max(3, zoom * 0.11), 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(toScreenX(d.hx), toScreenY(d.hy));
    ctx.rotate(-d.hAngle);
    const hr = zoom * 0.3;
    ctx.fillStyle = ch.maskColor ?? vehicle.helmetColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(2, zoom * 0.07);
    ctx.beginPath();
    ctx.arc(0, 0, hr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(hr * 0.1, -hr * 0.35, hr * 0.85, hr * 0.62, hr * 0.22);
    ctx.fill();
    // Crack zigzag on helmet
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-hr * 0.55, -hr * 0.5);
    ctx.lineTo(-hr * 0.15, -hr * 0.1);
    ctx.lineTo(-hr * 0.35, hr * 0.2);
    ctx.lineTo(-hr * 0.05, hr * 0.45);
    ctx.stroke();
    ctx.restore();

    // 2. Ground shadow beneath injured driver
    const dg = getTerrainHeight(mapId, d.x);
    const dAlt = Math.max(0, d.y - dg - 0.32);
    ctx.fillStyle = `rgba(10,15,24,${Math.max(0.08, 0.36 - dAlt * 0.06).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(toScreenX(d.x), toScreenY(dg) + 3, zoom * 0.72, Math.max(4, zoom * 0.16), 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Ejected main character body + injury details
    const sx = toScreenX(d.x);
    const sy = toScreenY(d.y);
    const wince = d.grounded ? Math.sin(d.wincePulse) * zoom * 0.05 : 0;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-d.bodyAngle);

    // Flailing/splayed legs
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = Math.max(4, zoom * 0.18);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-zoom * 0.35, zoom * 0.08);
    ctx.lineTo(-zoom * 0.78, zoom * 0.22 + wince);
    ctx.moveTo(-zoom * 0.35, -zoom * 0.02);
    ctx.lineTo(-zoom * 0.72, -zoom * 0.24 - wince * 0.8);
    ctx.stroke();

    // Boots
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-zoom * 0.8, zoom * 0.22 + wince, zoom * 0.12, 0, Math.PI * 2);
    ctx.arc(-zoom * 0.74, -zoom * 0.24 - wince * 0.8, zoom * 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Torso hero suit
    ctx.fillStyle = ch.suitColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(2, zoom * 0.07);
    ctx.beginPath();
    ctx.roundRect(-zoom * 0.42, -zoom * 0.22, zoom * 0.68, zoom * 0.44, zoom * 0.16);
    ctx.fill();
    ctx.stroke();

    // Trailing ripped scarf
    ctx.strokeStyle = vehicle.scarfColor;
    ctx.lineWidth = Math.max(2.5, zoom * 0.1);
    ctx.beginPath();
    ctx.moveTo(zoom * 0.15, zoom * 0.1);
    ctx.quadraticCurveTo(-zoom * 0.12, zoom * 0.34, -zoom * 0.42, zoom * 0.28 + Math.sin(time * 9) * zoom * 0.06);
    ctx.stroke();

    // Arms (one raised weakly clutching head when dizzy/groggy)
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = Math.max(3.5, zoom * 0.14);
    ctx.beginPath();
    if (d.grounded) {
      ctx.moveTo(zoom * 0.12, -zoom * 0.18);
      ctx.lineTo(zoom * 0.38, -zoom * 0.48 + wince * 0.7);
      ctx.moveTo(zoom * 0.08, zoom * 0.18);
      ctx.lineTo(-zoom * 0.08, zoom * 0.5 + wince * 0.5);
    } else {
      ctx.moveTo(zoom * 0.12, -zoom * 0.18);
      ctx.lineTo(zoom * 0.45, -zoom * 0.52);
      ctx.moveTo(zoom * 0.08, zoom * 0.18);
      ctx.lineTo(zoom * 0.38, zoom * 0.5);
    }
    ctx.stroke();

    // Bare injured head tinted to character skin & hair
    const headX = zoom * 0.46;
    const headY = -zoom * 0.04;
    const headR = zoom * 0.29;
    ctx.fillStyle = ch.id === 'dr_doom' ? '#94a3b8' : ch.skinColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(2, zoom * 0.065);
    ctx.beginPath();
    ctx.arc(headX, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Messy hair tuft
    ctx.fillStyle = ch.hairColor ?? ch.suitColor;
    ctx.beginPath();
    ctx.arc(headX - headR * 0.2, headY - headR * 0.55, headR * 0.55, Math.PI * 0.85, Math.PI * 2.05);
    ctx.fill();

    // Red cartoon forehead bump (pulsing!)
    if (d.bumpScale > 0.05) {
      const bPulse = 1 + Math.sin(time * 9) * 0.14;
      const br = headR * 0.36 * d.bumpScale * bPulse;
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(headX - headR * 0.42, headY - headR * 0.78, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fca5a5';
      ctx.beginPath();
      ctx.arc(headX - headR * 0.5, headY - headR * 0.86, br * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // White cross band-aid on cheek
    ctx.save();
    ctx.translate(headX + headR * 0.36, headY + headR * 0.25);
    ctx.rotate(-0.35);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.fillRect(-headR * 0.3, -headR * 0.13, headR * 0.6, headR * 0.26);
    ctx.strokeRect(-headR * 0.3, -headR * 0.13, headR * 0.6, headR * 0.26);
    ctx.restore();

    // Dizzy X-eyes!
    const drawXEye = (ex: number, ey: number) => {
      const es = headR * 0.17;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(1.8, zoom * 0.06);
      ctx.beginPath();
      ctx.moveTo(ex - es, ey - es);
      ctx.lineTo(ex + es, ey + es);
      ctx.moveTo(ex + es, ey - es);
      ctx.lineTo(ex - es, ey + es);
      ctx.stroke();
    };
    drawXEye(headX - headR * 0.12, headY - headR * 0.08);
    drawXEye(headX + headR * 0.4, headY - headR * 0.12);

    // Wincing "O" mouth
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(headX + headR * 0.14, headY + headR * 0.38, headR * 0.18, headR * (0.14 + Math.abs(Math.sin(time * 7)) * 0.05), 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // 4. Orbiting golden dizzy stars above the head!
    if (d.grounded || d.injuryStage === 'tumble') {
      const starCx = sx + Math.cos(-d.bodyAngle) * headX;
      const starCy = sy + Math.sin(-d.bodyAngle) * headX - zoom * 0.64;

      // Subtle dashed orbit ring
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(starCx, starCy, zoom * 0.56, zoom * 0.19, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let i = 0; i < 3; i++) {
        const ang = d.dizzyPhase + (i * Math.PI * 2) / 3;
        const stx = starCx + Math.cos(ang) * zoom * 0.56;
        const sty = starCy + Math.sin(ang) * zoom * 0.19;
        const sr = zoom * (0.14 + (Math.sin(ang) > 0 ? 0.04 : -0.02));
        this.drawFourPointStar(ctx, stx, sty, sr, i === 0 ? '#fde047' : i === 1 ? '#fb923c' : '#ffffff');
      }
      ctx.restore();
    }
  }

  private drawFourPointStar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    color: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rr = i % 2 === 0 ? r : r * 0.38;
      const a = (i / 8) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawCrashBlastBloom(
    ctx: CanvasRenderingContext2D,
    crash: CrashSequenceState,
    toScreenX: (x: number) => number,
    toScreenY: (y: number) => number,
    zoom: number
  ): void {
    const hexToRgb = (hex: string): string => {
      const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      if (!m) return '253, 224, 71';
      return `${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}`;
    };

    const drawBloom = (strength: number, radiusMult: number) => {
      if (strength <= 0.02) return;
      const sx = toScreenX(crash.originX);
      const sy = toScreenY(crash.originY);
      const r = zoom * radiusMult * (1.2 + (1 - strength) * 2.2);
      const g = ctx.createRadialGradient(sx, sy, r * 0.08, sx, sy, r);

      if (!crash.blastHasPower || crash.blastTheme === 'default') {
        // Default orange-yellow fireball ONLY for non-powered classic character
        g.addColorStop(0, `rgba(255, 255, 255, ${strength.toFixed(2)})`);
        g.addColorStop(0.32, `rgba(253, 224, 71, ${(strength * 0.9).toFixed(2)})`);
        g.addColorStop(0.65, `rgba(249, 115, 22, ${(strength * 0.65).toFixed(2)})`);
        g.addColorStop(1, 'rgba(220, 38, 38, 0)');
      } else {
        const c1 = hexToRgb(crash.blastPrimary);
        const c2 = hexToRgb(crash.blastSecondary);
        g.addColorStop(0, `rgba(255, 255, 255, ${strength.toFixed(2)})`);
        g.addColorStop(0.34, `rgba(${c1}, ${(strength * 0.88).toFixed(2)})`);
        g.addColorStop(0.68, `rgba(${c2}, ${(strength * 0.62).toFixed(2)})`);
        g.addColorStop(1, `rgba(${c2}, 0)`);
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();

      // Distinctive themed hero blast geometry overlay
      if (crash.blastHasPower && crash.blastTheme !== 'default') {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.globalAlpha = Math.min(1, strength * 0.92);
        const t = crash.blastTheme;
        if (t === 'web') {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(2, zoom * 0.08);
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
          ctx.stroke();
        } else if (t === 'batarang') {
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2;
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2 + (1 - strength) * 2.4;
            ctx.save();
            ctx.translate(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
            ctx.rotate(a);
            ctx.beginPath();
            ctx.moveTo(-zoom * 0.42, 0);
            ctx.lineTo(0, -zoom * 0.2);
            ctx.lineTo(zoom * 0.42, 0);
            ctx.lineTo(0, zoom * 0.14);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        } else if (t === 'water') {
          ctx.fillStyle = 'rgba(6, 182, 212, 0.72)';
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 2;
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + (1 - strength) * 0.6;
            const d = r * (0.35 + (i % 2) * 0.3);
            ctx.save();
            ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
            ctx.rotate(a);
            ctx.fillRect(-zoom * 0.28, -zoom * 0.28, zoom * 0.56, zoom * 0.56);
            ctx.strokeRect(-zoom * 0.28, -zoom * 0.28, zoom * 0.56, zoom * 0.56);
            ctx.restore();
          }
        } else if (t === 'heat_vision' || t === 'optic') {
          ctx.strokeStyle = crash.blastPrimary;
          ctx.lineWidth = Math.max(4, zoom * 0.24 * strength);
          for (let i = -1; i <= 1; i += 2) {
            ctx.beginPath();
            ctx.moveTo(-r * 0.2, i * zoom * 0.15);
            ctx.lineTo(r * 1.1, i * r * 0.32);
            ctx.stroke();
          }
        } else if (t === 'thunder' || t === 'speed_force' || t === 'tempest' || t === 'electric') {
          ctx.strokeStyle = crash.blastPrimary;
          ctx.lineWidth = Math.max(3, zoom * 0.12);
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a + 0.18) * r * 0.45, Math.sin(a + 0.18) * r * 0.45);
            ctx.lineTo(Math.cos(a - 0.12) * r * 0.92, Math.sin(a - 0.12) * r * 0.92);
            ctx.stroke();
          }
        } else if (t === 'doom_hex' || t === 'ten_rings' || t === 'lasso' || t === 'force_dome') {
          ctx.strokeStyle = crash.blastPrimary;
          ctx.lineWidth = Math.max(3, zoom * 0.11);
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
          ctx.stroke();
          ctx.rotate((1 - strength) * 1.8);
          ctx.strokeRect(-r * 0.45, -r * 0.45, r * 0.9, r * 0.9);
        } else if (t === 'phoenix') {
          ctx.fillStyle = 'rgba(236, 72, 153, 0.52)';
          for (let side = -1; side <= 1; side += 2) {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(side * r * 0.6, -r * 0.9, side * r * 1.05, -r * 0.25);
            ctx.quadraticCurveTo(side * r * 0.5, r * 0.2, 0, 0);
            ctx.fill();
          }
        } else if (t === 'eldritch' || t === 'chaos' || t === 'infinity') {
          const ringCols =
            t === 'infinity'
              ? ['#facc15', '#a855f7', '#38bdf8', '#ef4444', '#22c55e', '#f97316']
              : [crash.blastPrimary, crash.blastSecondary];
          ctx.rotate((1 - strength) * 2.2);
          ctx.lineWidth = Math.max(3, zoom * 0.12);
          ringCols.forEach((rc, idx) => {
            ctx.strokeStyle = rc;
            ctx.beginPath();
            ctx.arc(0, 0, r * (0.48 + idx * 0.08), 0, Math.PI * 2);
            ctx.stroke();
          });
          ctx.strokeStyle = '#ffffff';
          ctx.strokeRect(-r * 0.52, -r * 0.52, r * 1.04, r * 1.04);
          ctx.rotate(Math.PI / 4);
          ctx.strokeRect(-r * 0.52, -r * 0.52, r * 1.04, r * 1.04);
        } else if (t === 'repulsor' || t === 'photon' || t === 'mind_stone' || t === 'vibranium') {
          ctx.strokeStyle = crash.blastPrimary;
          ctx.lineWidth = Math.max(4, zoom * 0.18 * strength);
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(2, zoom * 0.08);
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + (1 - strength) * 0.8;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35);
            ctx.lineTo(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05);
            ctx.stroke();
          }
        } else if (t === 'illusion' || t === 'pym' || t === 'tactical') {
          ctx.strokeStyle = crash.blastPrimary;
          ctx.fillStyle = crash.blastSecondary;
          ctx.lineWidth = Math.max(2.5, zoom * 0.09);
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + (1 - strength) * 1.6;
            ctx.save();
            ctx.translate(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
            ctx.rotate(a);
            ctx.beginPath();
            ctx.moveTo(zoom * 0.38, 0);
            ctx.lineTo(-zoom * 0.2, -zoom * 0.16);
            ctx.lineTo(-zoom * 0.2, zoom * 0.16);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        } else {
          ctx.strokeStyle = crash.blastPrimary;
          ctx.lineWidth = Math.max(2.5, zoom * 0.09);
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + (1 - strength);
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25);
            ctx.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    };
    drawBloom(crash.blastFlash, 2.5);
    drawBloom(crash.secondaryBlastFlash, 2.0);
  }

  private drawDriver(
    ctx: CanvasRenderingContext2D,
    vehicle: VehicleDef,
    physics: PhysicsState,
    zoom: number,
    time: number,
    characterId: CharacterId = 'classic'
  ): void {
    const ch = CHARACTERS[characterId] ?? CHARACTERS.classic;
    const dx = vehicle.driverOffsetX * zoom;
    const dy = -vehicle.driverOffsetY * zoom;
    const spd = Math.min(1, Math.abs(physics.vx) / 14);
    drawCharacterBust(ctx, ch, dx, dy, zoom, time, {
      headAngle: physics.head.angle,
      speedRatio: spd,
      drawTorso: true,
      drawCape: true,
    });
  }

  private drawChassisSilhouette(ctx: CanvasRenderingContext2D, v: VehicleDef, _physics: PhysicsState, z: number): void {
    const strokeW = Math.max(2, z * 0.085);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (v.silhouette === 'cyber_gt') {
      // Modern futuristic wedge hypercar with wing & LED lightbar
      ctx.fillStyle = v.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(-z * 2.1, -z * 0.48);
      ctx.lineTo(-z * 2.35, -z * 0.85);
      ctx.lineTo(-z * 1.9, -z * 0.82);
      ctx.lineTo(-z * 1.75, -z * 0.35);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = v.bodyColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(-z * 2.12, z * 0.25);
      ctx.lineTo(-z * 1.98, -z * 0.45);
      ctx.lineTo(-z * 0.85, -z * 0.65);
      ctx.lineTo(z * 0.52, -z * 0.55);
      ctx.lineTo(z * 2.18, -z * 0.08);
      ctx.lineTo(z * 2.12, z * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // LED front bar & accent stripe
      ctx.fillStyle = v.accentColor;
      ctx.fillRect(-z * 1.85, -z * 0.06, z * 3.85, z * 0.14);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(z * 1.88, -z * 0.14, z * 0.28, z * 0.12);
    } else if (v.silhouette === 'drift_ev') {
      // Sleek modern lifted EV SUV
      ctx.fillStyle = v.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(-z * 1.7, -z * 0.5);
      ctx.lineTo(-z * 1.32, -z * 1.3);
      ctx.lineTo(z * 0.45, -z * 1.3);
      ctx.lineTo(z * 1.0, -z * 0.45);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = v.bodyColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.roundRect(-z * 2.1, -z * 0.52, z * 4.22, z * 0.84, z * 0.24);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(-z * 1.9, -z * 0.12, z * 3.85, z * 0.12);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(z * 1.95, -z * 0.36, z * 0.18, z * 0.26);
    } else if (v.silhouette === 'mecha_rig') {
      // Heavy armored interceptor with side plates
      ctx.fillStyle = v.secondaryColor;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-z * 1.9, -z * 0.4);
      ctx.lineTo(-z * 1.35, -z * 1.48);
      ctx.lineTo(z * 0.65, -z * 1.48);
      ctx.lineTo(z * 1.25, -z * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = v.bodyColor;
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(-z * 2.25, z * 0.32);
      ctx.lineTo(-z * 2.18, -z * 0.55);
      ctx.lineTo(-z * 1.2, -z * 0.72);
      ctx.lineTo(z * 1.35, -z * 0.64);
      ctx.lineTo(z * 2.28, -z * 0.22);
      ctx.lineTo(z * 2.16, z * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = v.accentColor;
      ctx.fillRect(-z * 1.9, -z * 0.15, z * 3.8, z * 0.18);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(z * 2.02, -z * 0.34, z * 0.22, z * 0.28);
    } else if (v.silhouette === 'buggy') {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = Math.max(2.5, z * 0.11);
      ctx.beginPath();
      ctx.moveTo(-z * 1.15, -z * 0.15);
      ctx.lineTo(-z * 0.85, -z * 1.38);
      ctx.lineTo(z * 0.32, -z * 1.38);
      ctx.lineTo(z * 0.92, -z * 0.38);
      ctx.stroke();
      ctx.fillStyle = v.bodyColor;
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(-z * 1.82, z * 0.22);
      ctx.lineTo(-z * 1.65, -z * 0.45);
      ctx.lineTo(-z * 0.95, -z * 0.55);
      ctx.lineTo(-z * 0.55, -z * 0.22);
      ctx.lineTo(z * 0.55, -z * 0.25);
      ctx.lineTo(z * 1.75, -z * 0.42);
      ctx.lineTo(z * 1.96, z * 0.12);
      ctx.lineTo(z * 1.68, z * 0.32);
      ctx.lineTo(-z * 1.68, z * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = v.accentColor;
      ctx.beginPath();
      ctx.moveTo(-z * 1.5, -z * 0.1);
      ctx.lineTo(z * 1.8, -z * 0.18);
      ctx.lineTo(z * 1.84, z * 0.02);
      ctx.lineTo(-z * 1.55, z * 0.08);
      ctx.closePath();
      ctx.fill();
    } else if (v.silhouette === 'truck') {
      ctx.strokeStyle = v.secondaryColor;
      ctx.lineWidth = Math.max(2.5, z * 0.12);
      ctx.beginPath();
      ctx.moveTo(-z * 1.6, -z * 0.48);
      ctx.lineTo(-z * 0.78, -z * 1.25);
      ctx.lineTo(z * 0.55, -z * 1.48);
      ctx.lineTo(z * 1.05, -z * 0.55);
      ctx.stroke();
      ctx.fillStyle = v.bodyColor;
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(-z * 2.18, z * 0.26);
      ctx.lineTo(-z * 2.1, -z * 0.62);
      ctx.lineTo(-z * 0.85, -z * 0.62);
      ctx.lineTo(-z * 0.68, -z * 0.28);
      ctx.lineTo(z * 0.62, -z * 0.28);
      ctx.lineTo(z * 1.98, -z * 0.52);
      ctx.lineTo(z * 2.22, -z * 0.05);
      ctx.lineTo(z * 2.04, z * 0.32);
      ctx.lineTo(-z * 2.05, z * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = v.accentColor;
      ctx.fillRect(-z * 0.5, -z * 0.12, z * 1.15, z * 0.3);
      ctx.fillStyle = '#f8fafc';
      ctx.font = `800 ${Math.max(10, Math.round(z * 0.36))}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('47', z * 0.08, z * 0.04);
    } else if (v.silhouette === 'crawler') {
      ctx.strokeStyle = v.secondaryColor;
      ctx.lineWidth = Math.max(3, z * 0.13);
      ctx.beginPath();
      ctx.moveTo(-z * 1.55, -z * 0.35);
      ctx.lineTo(-z * 1.2, -z * 1.48);
      ctx.lineTo(z * 0.45, -z * 1.48);
      ctx.lineTo(z * 0.98, -z * 0.42);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(z * 0.18, -z * 1.62, z * 0.35, z * 0.16);
      ctx.fillStyle = v.bodyColor;
      ctx.strokeStyle = '#064e3b';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.roundRect(-z * 1.95, -z * 0.55, z * 3.92, z * 0.92, z * 0.22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = v.accentColor;
      ctx.beginPath();
      ctx.moveTo(-z * 1.7, z * 0.05);
      ctx.lineTo(z * 1.78, -z * 0.28);
      ctx.lineTo(z * 1.84, -z * 0.06);
      ctx.lineTo(-z * 1.64, z * 0.24);
      ctx.closePath();
      ctx.fill();
    } else if (v.silhouette === 'f1') {
      // Formula Hyper F1: low ground-effect nose, sculpted sidepod, halo & giant rear aero wing
      ctx.fillStyle = v.secondaryColor;
      ctx.fillRect(-z * 2.38, -z * 0.92, z * 0.22, z * 0.92);
      ctx.fillRect(-z * 2.52, -z * 0.98, z * 0.56, z * 0.16);
      ctx.fillStyle = v.bodyColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(-z * 2.3, z * 0.28);
      ctx.lineTo(-z * 1.9, -z * 0.32);
      ctx.lineTo(-z * 0.65, -z * 0.62);
      ctx.lineTo(z * 0.45, -z * 0.44);
      ctx.lineTo(z * 2.42, -z * 0.02);
      ctx.lineTo(z * 2.36, z * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = v.accentColor;
      ctx.fillRect(-z * 1.55, -z * 0.14, z * 3.45, z * 0.14);
    } else if (v.silhouette === 'tank') {
      // Stealth Heavy Tank: sloped angular hull & heavy armored cannon turret
      ctx.fillStyle = v.bodyColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(-z * 2.25, z * 0.34);
      ctx.lineTo(-z * 2.05, -z * 0.44);
      ctx.lineTo(z * 1.85, -z * 0.44);
      ctx.lineTo(z * 2.25, z * 0.12);
      ctx.lineTo(z * 2.05, z * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = v.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(-z * 1.15, -z * 0.44);
      ctx.lineTo(-z * 0.85, -z * 1.15);
      ctx.lineTo(z * 0.65, -z * 1.15);
      ctx.lineTo(z * 0.95, -z * 0.44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.fillRect(z * 0.72, -z * 0.92, z * 1.75, z * 0.22);
      ctx.fillStyle = v.accentColor;
      ctx.fillRect(-z * 1.65, -z * 0.1, z * 3.2, z * 0.14);
    } else if (v.silhouette === 'cyber_truck') {
      // Stainless Polygon Cyber Truck: iconic crisp wedge triangle silhouette + full-width LED bar
      ctx.fillStyle = v.secondaryColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(-z * 2.15, -z * 0.48);
      ctx.lineTo(-z * 0.15, -z * 1.48);
      ctx.lineTo(z * 1.9, -z * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = v.bodyColor;
      ctx.beginPath();
      ctx.moveTo(-z * 2.25, z * 0.3);
      ctx.lineTo(-z * 2.18, -z * 0.48);
      ctx.lineTo(-z * 0.15, -z * 1.0);
      ctx.lineTo(z * 2.25, -z * 0.26);
      ctx.lineTo(z * 2.18, z * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = v.accentColor;
      ctx.fillRect(z * 1.85, -z * 0.32, z * 0.4, z * 0.12);
    } else if (v.silhouette === 'jet') {
      // Hover Jet Racer: sleek fuselage, twin vertical stabilizers & glowing intake
      ctx.fillStyle = v.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(-z * 1.8, -z * 0.4);
      ctx.lineTo(-z * 2.42, -z * 1.28);
      ctx.lineTo(-z * 1.45, -z * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = v.bodyColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(-z * 2.25, z * 0.2);
      ctx.lineTo(-z * 1.95, -z * 0.46);
      ctx.lineTo(z * 0.25, -z * 0.62);
      ctx.lineTo(z * 2.42, 0);
      ctx.lineTo(z * 2.12, z * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.ellipse(z * 0.35, -z * 0.42, z * 0.68, z * 0.22, 0.12, 0, Math.PI * 2);
      ctx.fill();
    } else if (v.silhouette === 'monster') {
      // Lifted Monster V8 Truck: towering pickup cab, roof light bar & vivid side stripes
      ctx.fillStyle = v.secondaryColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.roundRect(-z * 1.35, -z * 1.56, z * 1.85, z * 0.92, z * 0.16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-z * 0.15, -z * 1.7, z * 0.48, z * 0.16);
      ctx.fillStyle = v.bodyColor;
      ctx.beginPath();
      ctx.roundRect(-z * 2.25, -z * 0.72, z * 4.5, z * 0.96, z * 0.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = v.accentColor;
      ctx.beginPath();
      ctx.moveTo(-z * 2.0, -z * 0.12);
      ctx.lineTo(z * 2.0, -z * 0.44);
      ctx.lineTo(z * 2.05, -z * 0.08);
      ctx.lineTo(-z * 1.95, z * 0.12);
      ctx.closePath();
      ctx.fill();
    } else if (v.silhouette === 'modern_car') {
      // Sleek modern aerodynamic hyper-coupe / stealth SUV
      ctx.fillStyle = v.secondaryColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(2, strokeW * 0.85);
      ctx.beginPath();
      ctx.moveTo(-z * 1.48, -z * 0.48);
      ctx.lineTo(-z * 0.88, -z * 1.16);
      ctx.lineTo(z * 0.45, -z * 1.14);
      ctx.lineTo(z * 1.25, -z * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = v.bodyColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(-z * 2.18, z * 0.24);
      ctx.lineTo(-z * 2.02, -z * 0.48);
      ctx.lineTo(-z * 1.0, -z * 0.62);
      ctx.lineTo(z * 0.9, -z * 0.52);
      ctx.lineTo(z * 2.24, -z * 0.08);
      ctx.lineTo(z * 2.12, z * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing side blade & twin LED headlights
      ctx.fillStyle = v.accentColor;
      ctx.fillRect(-z * 1.82, -z * 0.14, z * 3.65, z * 0.11);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(z * 1.84, -z * 0.24, z * 0.34, z * 0.14);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-z * 2.12, -z * 0.34, z * 0.24, z * 0.12);
    } else if (v.silhouette === 'bike') {
      if (v.id === 'hellcycle') {
        // Ghost Rider Blazing Skeleton Fire Bike!
        const fl = 1 + Math.sin(performance.now() * 0.022) * 0.18;
        // Flaming wheel halos
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const wx of [-z * 1.48, z * 1.48]) {
          const wg = ctx.createRadialGradient(wx, z * 0.32, z * 0.15, wx, z * 0.32, z * 0.95 * fl);
          wg.addColorStop(0, 'rgba(254,240,138,0.68)');
          wg.addColorStop(0.45, 'rgba(249,115,22,0.52)');
          wg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.arc(wx, z * 0.32, z * 0.95 * fl, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Twin blazing rear hellfire exhaust plumes
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(-z * 0.5, z * 0.12);
        ctx.lineTo(-z * 1.95 * fl, -z * 0.08);
        ctx.lineTo(-z * 1.65, z * 0.24);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(-z * 0.6, z * 0.12);
        ctx.lineTo(-z * 1.45 * fl, 0);
        ctx.lineTo(-z * 1.25, z * 0.2);
        ctx.closePath();
        ctx.fill();

        // Obsidian & chrome armored chopper frame
        ctx.strokeStyle = '#3f3f46';
        ctx.lineWidth = Math.max(5, z * 0.22);
        ctx.beginPath();
        ctx.moveTo(-z * 1.46, z * 0.2);
        ctx.lineTo(-z * 0.2, -z * 0.28);
        ctx.lineTo(z * 1.0, -z * 0.36);
        ctx.lineTo(z * 1.48, z * 0.22);
        ctx.stroke();

        // Metallic Skeleton Ribcage Fuel Tank / Chassis!
        ctx.fillStyle = '#18181b';
        ctx.strokeStyle = '#e4e4e7';
        ctx.lineWidth = strokeW;
        ctx.beginPath();
        ctx.roundRect(-z * 0.72, -z * 0.54, z * 1.42, z * 0.58, z * 0.18);
        ctx.fill();
        ctx.stroke();
        // Glowing fiery inner furnace ribs
        ctx.fillStyle = '#f97316';
        ctx.fillRect(-z * 0.56, -z * 0.42, z * 1.08, z * 0.32);
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = Math.max(2.2, z * 0.09);
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(i * z * 0.22, -z * 0.48);
          ctx.quadraticCurveTo(i * z * 0.28, -z * 0.26, i * z * 0.22, -z * 0.04);
          ctx.stroke();
        }

        // Sculpted Bone Skull Headlight Fairing with flaming eye sockets!
        ctx.fillStyle = '#f4f4f5';
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = Math.max(1.8, strokeW * 0.9);
        ctx.beginPath();
        ctx.arc(z * 1.08, -z * 0.48, z * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Skull jaw
        ctx.fillRect(z * 0.92, -z * 0.24, z * 0.36, z * 0.22);
        // Blazing eye sockets
        ctx.fillStyle = '#f97316';
        ctx.shadowColor = '#f97316';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(z * 1.18, -z * 0.52, z * 0.11, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Ape-hanger spiked handlebars
        ctx.strokeStyle = '#e4e4e7';
        ctx.lineWidth = Math.max(2.8, z * 0.11);
        ctx.beginPath();
        ctx.moveTo(z * 0.8, -z * 0.52);
        ctx.lineTo(z * 0.42, -z * 1.05);
        ctx.lineTo(z * 0.15, -z * 1.02);
        ctx.stroke();

        // Hellfire crest flames riding along top fairing
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(z * 0.88, -z * 0.78);
        ctx.lineTo(z * 0.32, -z * 1.12 * fl);
        ctx.lineTo(z * 0.55, -z * 0.62);
        ctx.closePath();
        ctx.fill();
      } else {
        // True 2-wheel motorcycle / motocross frame with angled fairing & exhaust
        ctx.strokeStyle = v.secondaryColor;
        ctx.lineWidth = Math.max(4, z * 0.2);
        ctx.beginPath();
        ctx.moveTo(-z * 1.32, z * 0.12);
        ctx.lineTo(-z * 0.1, -z * 0.36);
        ctx.lineTo(z * 0.95, -z * 0.2);
        ctx.lineTo(z * 1.34, z * 0.16);
        ctx.stroke();

        // Exhaust pipe
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = Math.max(3, z * 0.12);
        ctx.beginPath();
        ctx.moveTo(-z * 0.25, z * 0.22);
        ctx.lineTo(-z * 1.55, z * 0.04);
        ctx.stroke();

        // sculpted fuel tank / fairing body
        ctx.fillStyle = v.bodyColor;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = strokeW;
        ctx.beginPath();
        ctx.moveTo(-z * 1.45, -z * 0.32);
        ctx.lineTo(-z * 0.35, -z * 0.22);
        ctx.lineTo(z * 0.45, -z * 0.68);
        ctx.lineTo(z * 1.25, -z * 0.42);
        ctx.lineTo(z * 0.85, z * 0.02);
        ctx.lineTo(-z * 0.85, -z * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Accent stripe + headlight
        ctx.fillStyle = v.accentColor;
        ctx.fillRect(-z * 0.15, -z * 0.48, z * 0.95, z * 0.12);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(z * 1.18, -z * 0.32, z * 0.16, 0, Math.PI * 2);
        ctx.fill();
        // Handlebars
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = Math.max(2.5, z * 0.1);
        ctx.beginPath();
        ctx.moveTo(z * 0.72, -z * 0.56);
        ctx.lineTo(z * 0.52, -z * 0.95);
        ctx.stroke();
      }
    } else if (v.silhouette === 'spaceship') {
      // Hovering sci-fi delta spacecraft / alien saucer hull
      if (v.id === 'quantum_ufo') {
        ctx.fillStyle = v.bodyColor;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = strokeW;
        ctx.beginPath();
        ctx.ellipse(0, 0, z * 2.15, z * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, -z * 0.42, z * 0.92, z * 0.58, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = v.accentColor;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.arc(i * z * 0.65, z * 0.05, z * 0.12, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Delta wing tail fin
        ctx.fillStyle = v.secondaryColor;
        ctx.beginPath();
        ctx.moveTo(-z * 1.6, -z * 0.25);
        ctx.lineTo(-z * 2.42, -z * 1.05);
        ctx.lineTo(-z * 0.9, -z * 0.42);
        ctx.closePath();
        ctx.fill();
        // Sleek hull
        ctx.fillStyle = v.bodyColor;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = strokeW;
        ctx.beginPath();
        ctx.moveTo(-z * 2.22, z * 0.22);
        ctx.lineTo(-z * 1.88, -z * 0.36);
        ctx.lineTo(z * 0.2, -z * 0.54);
        ctx.lineTo(z * 2.46, 0);
        ctx.lineTo(z * 1.98, z * 0.28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Canopy dome
        ctx.fillStyle = v.glowColor ?? '#38bdf8';
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.ellipse(z * 0.38, -z * 0.32, z * 0.72, z * 0.26, 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        // Accent trim & twin engine ring
        ctx.fillStyle = v.accentColor;
        ctx.fillRect(-z * 1.82, -z * 0.04, z * 3.4, z * 0.11);
        ctx.fillStyle = v.glowColor ?? '#38bdf8';
        ctx.fillRect(-z * 2.34, -z * 0.22, z * 0.2, z * 0.38);
      }
    } else {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = Math.max(2, z * 0.075);
      ctx.beginPath();
      ctx.moveTo(-z * 1.25, -z * 0.35);
      ctx.lineTo(-z * 1.55, -z * 1.55);
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(-z * 1.55, -z * 1.55, z * 0.22, Math.PI * 0.2, Math.PI * 1.3);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-z * 2.08, -z * 0.35, z * 0.5, z * 0.52, z * 0.1);
      ctx.fill();
      ctx.fillStyle = v.bodyColor;
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(-z * 1.78, z * 0.28);
      ctx.lineTo(-z * 1.55, -z * 0.42);
      ctx.lineTo(z * 0.85, -z * 0.48);
      ctx.lineTo(z * 1.95, -z * 0.1);
      ctx.lineTo(z * 1.85, z * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-z * 1.25, -z * 0.28, z * 2.1, z * 0.28);
    }
  }

  private drawWheel(
    ctx: CanvasRenderingContext2D, wx: number, wy: number, angle: number,
    v: VehicleDef, toScreenX: (x: number) => number, toScreenY: (y: number) => number, zoom: number
  ): void {
    const sx = toScreenX(wx);
    const sy = toScreenY(wy);
    const r = v.wheelRadius * zoom;

    ctx.save();
    ctx.translate(sx, sy);

    // Subtle static rubber sidewall gloss highlight (doesn't spin with tire)
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = Math.max(1.5, r * 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, Math.PI * 1.1, Math.PI * 1.7);
    ctx.stroke();

    // Rotate for lugs & alloy spokes using individual transforms
    ctx.rotate(-angle);
    const lugs = v.silhouette === 'crawler' || v.silhouette === 'mecha_rig' ? 12 : 10;
    ctx.fillStyle = '#020617';
    for (let i = 0; i < lugs; i++) {
      ctx.save();
      ctx.rotate((i / lugs) * Math.PI * 2);
      ctx.fillRect(r * 0.88, -r * 0.13, r * 0.22, r * 0.26);
      ctx.restore();
    }

    // Glowing alloy lip / rim ring
    ctx.strokeStyle = v.glowColor ?? '#475569';
    ctx.lineWidth = Math.max(1.8, r * 0.1);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
    ctx.stroke();

    // Brushed metallic brake rotor disc inside wheel
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();

    // Performance brake caliper accent
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(r * 0.34, -r * 0.16, r * 0.13, 0, Math.PI * 2);
    ctx.fill();

    // 5-spoke sculpted rim drawn with individual rotations
    ctx.fillStyle = v.bodyColor;
    for (let s = 0; s < 5; s++) {
      ctx.save();
      ctx.rotate((s / 5) * Math.PI * 2);
      ctx.fillRect(-r * 0.09, -r * 0.52, r * 0.18, r * 0.42);
      ctx.restore();
    }

    ctx.fillStyle = v.accentColor;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, system: ParticleSystem, toScreenX: (x: number) => number, toScreenY: (y: number) => number, zoom: number): void {
    for (let i = 0; i < system.particles.length; i++) {
      const p = system.particles[i];
      if (!p.active) continue;
      const t = 1 - p.life / p.maxLife;
      const size = (p.size + (p.sizeEnd - p.size) * t) * zoom;
      const alpha = p.alpha * (1 - t);
      if (alpha <= 0.02 || size <= 0.5) continue;
      const sx = toScreenX(p.x);
      const sy = toScreenY(p.y);
      ctx.globalAlpha = alpha;

      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(2, (1 - t) * 5);
        ctx.beginPath();
        ctx.arc(sx, sy, size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'confetti' || p.kind === 'debris') {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-size, -size * 0.5, size * 2, size);
        ctx.restore();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(sx, sy, size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, system: ParticleSystem, toScreenX: (x: number) => number, toScreenY: (y: number) => number): void {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < system.texts.length; i++) {
      const t = system.texts[i];
      if (!t.active) continue;
      const u = 1 - t.life / t.maxLife;
      const alpha = u < 0.7 ? 1 : (1 - u) / 0.3;
      const pop = u < 0.14 ? 0.7 + (u / 0.14) * 0.42 : 1.05;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = `800 ${Math.round(22 * t.scale * pop)}px "Barlow Condensed", sans-serif`;
      ctx.strokeStyle = 'rgba(10, 15, 24, 0.9)';
      ctx.lineWidth = 4.5;
      ctx.lineJoin = 'round';
      ctx.strokeText(t.text, toScreenX(t.x), toScreenY(t.y));
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, toScreenX(t.x), toScreenY(t.y));
    }
    ctx.globalAlpha = 1;
  }

  private drawWeatherOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, map: MapDef, time: number, graphicsQuality: GraphicsQuality): void {
    if (map.weather === 'none' || map.weather === 'stars') return;
    const count = graphicsQuality === 'high' ? this.weatherMotes.length : Math.floor(this.weatherMotes.length * 0.55);

    if (map.weather === 'neon_rain' || map.weather === 'rain') {
      ctx.strokeStyle = map.weather === 'neon_rain' ? 'rgba(103, 232, 249, 0.44)' : 'rgba(203, 213, 225, 0.38)';
      ctx.lineWidth = 1.6;
      const rainCount = Math.min(count, 44);
      for (let i = 0; i < rainCount; i++) {
        const m = this.weatherMotes[i];
        const px = ((((m.x - time * m.speed * 0.65) % 1) + 1) % 1) * w;
        const py = ((((m.y + time * m.speed * 2.5) % 1) + 1) % 1) * h;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 6, py + 18);
        ctx.stroke();
      }
      return;
    }

    ctx.fillStyle =
      map.weather === 'snow' || map.weather === 'aurora_snow' ? '#e0f2fe' :
      map.weather === 'petals' ? '#f9a8d4' :
      map.weather === 'spores' ? '#a3e635' :
      map.weather === 'embers' ? '#fb923c' :
      map.weather === 'fireflies' ? '#bef264' : '#fcd9a8';

    for (let i = 0; i < count; i++) {
      const m = this.weatherMotes[i];
      const vyMult =
        map.weather === 'embers' ? -m.speed * 0.75 :
        map.weather === 'fireflies' || map.weather === 'spores' ? Math.sin(time * 2 + i) * 0.035 :
        map.weather === 'snow' || map.weather === 'aurora_snow' ? m.speed :
        map.weather === 'petals' ? m.speed * 0.55 : 0.02;
      const driftMult = map.weather === 'petals' ? m.drift * 2.2 + Math.sin(time * 2.2 + i) * 0.04 : map.weather === 'dust' ? m.speed * 1.4 : m.drift;
      const px = ((((m.x - time * driftMult) % 1) + 1) % 1) * w;
      const py = ((((m.y + time * vyMult) % 1) + 1) % 1) * h;
      ctx.globalAlpha = m.alpha * (map.weather === 'fireflies' || map.weather === 'spores' ? 0.45 + 0.55 * Math.sin(time * 4 + i) : 0.72);
      ctx.beginPath();
      if (map.weather === 'petals') {
        ctx.ellipse(px, py, m.size * 1.45, m.size * 0.75, time + i, 0, Math.PI * 2);
      } else {
        ctx.arc(px, py, m.size, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawSpeedLines(ctx: CanvasRenderingContext2D, w: number, h: number, alpha: number, time: number): void {
    ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const y = (i * 97 + time * 120) % h;
      const x = w - (((time * 1800 + i * 240) % (w + 260)) - 130);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 90 + (i % 3) * 40, y);
      ctx.stroke();
    }
  }
}
