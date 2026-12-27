import { CharacterDef, CrashBlastTheme } from './characters';
import { getTerrainHeight } from './terrain';
import { MapId, PhysicsState, VehicleDef } from './types';

export const CRASH_SEQUENCE_DURATION = 3.0;
export const SECONDARY_BLAST_TIME = 0.58;
export const CRASH_SKIP_READY_TIME = 0.65;

export interface DetachedTyre {
  kind: 'rear' | 'front';
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angVel: number;
  radius: number;
  bounces: number;
  damaged: boolean;
  damageLevel: number; // 0..1 squash/wobble/tear
  detachTime: number;
  detached: boolean;
}

export interface InjuredDriverState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bodyAngle: number;
  bodyAngVel: number;
  grounded: boolean;
  bounces: number;
  injuryStage: 'launch' | 'tumble' | 'dizzy' | 'groggy';
  helmetOff: boolean;
  hx: number;
  hy: number;
  hvx: number;
  hvy: number;
  hAngle: number;
  hAngVel: number;
  hGrounded: boolean;
  dizzyPhase: number;
  wincePulse: number;
  bumpScale: number;
}

export interface CrashDebris {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angVel: number;
  w: number;
  h: number;
  color: string;
  kind: 'metal' | 'rubber' | 'spark' | 'trim';
  bounces: number;
}

export interface CrashSequenceState {
  active: boolean;
  elapsed: number;
  duration: number;
  originX: number;
  originY: number;
  blastFlash: number;
  secondaryBlastDone: boolean;
  secondaryBlastFlash: number;
  tyres: DetachedTyre[];
  driver: InjuredDriverState;
  debris: CrashDebris[];
  smokeAccum: number;
  flameAccum: number;
  blastTheme: CrashBlastTheme;
  blastPrimary: string;
  blastSecondary: string;
  blastHasPower: boolean;
  blastLabel: string;
}

export interface CrashStepEvents {
  blastStage: 'initial' | 'secondary' | null;
  driverHitGround: boolean;
  tyreBounce: boolean;
  finished: boolean;
}

export function createInactiveCrashState(): CrashSequenceState {
  return {
    active: false,
    elapsed: 0,
    duration: CRASH_SEQUENCE_DURATION,
    originX: 0,
    originY: 0,
    blastFlash: 0,
    secondaryBlastDone: false,
    secondaryBlastFlash: 0,
    tyres: [],
    driver: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      bodyAngle: 0,
      bodyAngVel: 0,
      grounded: false,
      bounces: 0,
      injuryStage: 'launch',
      helmetOff: false,
      hx: 0,
      hy: 0,
      hvx: 0,
      hvy: 0,
      hAngle: 0,
      hAngVel: 0,
      hGrounded: false,
      dizzyPhase: 0,
      wincePulse: 0,
      bumpScale: 0,
    },
    debris: [],
    smokeAccum: 0,
    flameAccum: 0,
    blastTheme: 'default',
    blastPrimary: '#f97316',
    blastSecondary: '#fde047',
    blastHasPower: false,
    blastLabel: 'BOOM!',
  };
}

export function createCrashSequence(
  physics: PhysicsState,
  vehicle: VehicleDef,
  mapId: MapId,
  character?: CharacterDef
): CrashSequenceState {
  const cosA = Math.cos(physics.angle);
  const sinA = Math.sin(physics.angle);
  const baseVx = Math.max(-6, Math.min(8, physics.vx * 0.35));

  const driverX = physics.x + vehicle.driverOffsetX * cosA - vehicle.driverOffsetY * sinA;
  const driverY = Math.max(
    getTerrainHeight(mapId, physics.x) + 0.65,
    physics.y + vehicle.driverOffsetX * sinA + vehicle.driverOffsetY * cosA + 0.25
  );

  // Rear tyre blasts off immediately; front tyre loosens & pops off slightly after
  const tyres: DetachedTyre[] = [
    {
      kind: 'rear',
      x: physics.rear.worldX,
      y: Math.max(getTerrainHeight(mapId, physics.rear.worldX) + vehicle.wheelRadius, physics.rear.worldY),
      vx: baseVx - 5.2 - Math.random() * 2.2,
      vy: 7.4 + Math.random() * 2.0,
      angle: physics.rear.angle,
      angVel: 14 + Math.random() * 6,
      radius: vehicle.wheelRadius,
      bounces: 0,
      damaged: true,
      damageLevel: 0.72,
      detachTime: 0,
      detached: true,
    },
    {
      kind: 'front',
      x: physics.front.worldX,
      y: Math.max(getTerrainHeight(mapId, physics.front.worldX) + vehicle.wheelRadius, physics.front.worldY),
      vx: baseVx + 6.4 + Math.random() * 2.4,
      vy: 8.6 + Math.random() * 2.1,
      angle: physics.front.angle,
      angVel: -16 - Math.random() * 6,
      radius: vehicle.wheelRadius,
      bounces: 0,
      damaged: true,
      damageLevel: 0.88,
      detachTime: 0.14,
      detached: false,
    },
  ];

  // Car body debris & torn rubber chunks
  const debrisColors = [vehicle.bodyColor, vehicle.accentColor, '#1f2937', '#475569', '#0f172a'];
  const debris: CrashDebris[] = [];
  for (let i = 0; i < 16; i++) {
    const spread = (i / 16) * Math.PI * 0.92 + 0.12;
    const spd = 4.2 + ((i * 37) % 10) * 0.72;
    const kind: CrashDebris['kind'] =
      i % 4 === 0 ? 'rubber' : i % 3 === 0 ? 'trim' : 'metal';
    debris.push({
      x: physics.x + (Math.random() - 0.5) * 1.4,
      y: physics.y + 0.2 + Math.random() * 0.5,
      vx: Math.cos(spread) * spd * (i % 2 === 0 ? 1 : -1) + baseVx * 0.4,
      vy: Math.abs(Math.sin(spread)) * spd + 3.2,
      angle: Math.random() * Math.PI * 2,
      angVel: (Math.random() - 0.5) * 18,
      w: kind === 'rubber' ? 0.34 : 0.24 + (i % 3) * 0.12,
      h: kind === 'rubber' ? 0.16 : 0.1 + (i % 2) * 0.08,
      color: kind === 'rubber' ? '#111827' : debrisColors[i % debrisColors.length],
      kind,
      bounces: 0,
    });
  }

  return {
    active: true,
    elapsed: 0,
    duration: CRASH_SEQUENCE_DURATION,
    originX: physics.x,
    originY: physics.y + 0.3,
    blastFlash: 1.0,
    secondaryBlastDone: false,
    secondaryBlastFlash: 0,
    tyres,
    driver: {
      x: driverX,
      y: driverY,
      vx: baseVx + 2.8,
      vy: 9.2,
      bodyAngle: physics.angle,
      bodyAngVel: 8.5,
      grounded: false,
      bounces: 0,
      injuryStage: 'launch',
      helmetOff: true,
      hx: driverX + 0.18,
      hy: driverY + 0.38,
      hvx: baseVx + 5.8,
      hvy: 11.4,
      hAngle: physics.angle,
      hAngVel: -13.5,
      hGrounded: false,
      dizzyPhase: 0,
      wincePulse: 0,
      bumpScale: 0,
    },
    debris,
    smokeAccum: 0,
    flameAccum: 0,
    blastTheme: character?.hasPower ? character.blastTheme : 'default',
    blastPrimary: character?.hasPower ? character.powerColor : '#f97316',
    blastSecondary: character?.hasPower ? character.powerSecondary : '#fde047',
    blastHasPower: Boolean(character?.hasPower),
    blastLabel: character?.hasPower ? character.blastLabel : 'BOOM!',
  };
}

export function stepCrashSequence(
  state: CrashSequenceState,
  dt: number,
  mapId: MapId,
  gravity: number
): CrashStepEvents {
  const events: CrashStepEvents = {
    blastStage: null,
    driverHitGround: false,
    tyreBounce: false,
    finished: false,
  };
  if (!state.active) return events;

  const prevElapsed = state.elapsed;
  if (prevElapsed === 0) {
    events.blastStage = 'initial';
  }
  state.elapsed = Math.min(state.duration, state.elapsed + dt);
  state.blastFlash = Math.max(0, state.blastFlash - dt * 2.8);
  state.secondaryBlastFlash = Math.max(0, state.secondaryBlastFlash - dt * 3.1);

  if (!state.secondaryBlastDone && state.elapsed >= SECONDARY_BLAST_TIME) {
    state.secondaryBlastDone = true;
    state.secondaryBlastFlash = 1.0;
    events.blastStage = 'secondary';
  }

  // Slight dramatic slow-mo right around the initial blast
  const timeScale = state.elapsed < 0.24 ? 0.62 : state.elapsed < 0.68 ? 0.86 : 1.0;
  const sDt = dt * timeScale;
  const grav = Math.max(10, gravity * 1.15);

  // Step detached damaged tyres
  for (let i = 0; i < state.tyres.length; i++) {
    const t = state.tyres[i];
    if (!t.detached && state.elapsed >= t.detachTime) {
      t.detached = true;
    }
    if (!t.detached) continue;

    t.vy -= grav * sDt;
    t.x += t.vx * sDt;
    t.y += t.vy * sDt;
    t.angle += t.angVel * sDt;

    const groundY = getTerrainHeight(mapId, t.x);
    const minY = groundY + t.radius * (1 - t.damageLevel * 0.16);
    if (t.y <= minY) {
      t.y = minY;
      if (Math.abs(t.vy) > 1.35) {
        t.vy = Math.abs(t.vy) * 0.44;
        t.vx *= 0.74;
        t.angVel *= 0.76;
        t.bounces++;
        t.damageLevel = Math.min(1, t.damageLevel + 0.08);
        events.tyreBounce = true;
      } else {
        t.vy = 0;
        t.vx *= Math.pow(0.18, sDt);
        t.angVel = -t.vx / Math.max(0.25, t.radius);
      }
    }
  }

  // Step ejected injured driver & popped helmet
  const d = state.driver;
  d.dizzyPhase += dt * 4.4;
  d.wincePulse += dt * 5.2;

  if (!d.grounded) {
    d.vy -= grav * sDt;
    d.x += d.vx * sDt;
    d.y += d.vy * sDt;
    d.bodyAngle += d.bodyAngVel * sDt;

    const groundY = getTerrainHeight(mapId, d.x);
    const restY = groundY + 0.34;
    if (d.y <= restY) {
      d.y = restY;
      if (Math.abs(d.vy) > 2.2 && d.bounces < 2) {
        d.vy = Math.abs(d.vy) * 0.34;
        d.vx *= 0.56;
        d.bodyAngVel *= 0.4;
        d.bounces++;
        events.driverHitGround = true;
        d.injuryStage = 'tumble';
      } else {
        d.vy = 0;
        d.vx = 0;
        d.bodyAngVel = 0;
        d.grounded = true;
        d.injuryStage = 'dizzy';
        events.driverHitGround = true;
      }
    } else if (state.elapsed > 0.28) {
      d.injuryStage = 'tumble';
    }
  } else {
    // Grounded: settle flat on the ground with slight groan/twitch pose
    const targetRest = 0.06 * Math.sin(d.wincePulse * 0.8);
    d.bodyAngle += (targetRest - d.bodyAngle) * Math.min(1, dt * 8);
    d.y = getTerrainHeight(mapId, d.x) + 0.32;
    d.bumpScale = Math.min(1, d.bumpScale + dt * 3.2);
    if (state.elapsed >= 1.85) {
      d.injuryStage = 'groggy';
    }
  }

  // Helmet bounce & roll
  if (!d.hGrounded) {
    d.hvy -= grav * sDt;
    d.hx += d.hvx * sDt;
    d.hy += d.hvy * sDt;
    d.hAngle += d.hAngVel * sDt;
    const hGroundY = getTerrainHeight(mapId, d.hx) + 0.28;
    if (d.hy <= hGroundY) {
      d.hy = hGroundY;
      if (Math.abs(d.hvy) > 1.8) {
        d.hvy = Math.abs(d.hvy) * 0.42;
        d.hvx *= 0.68;
        d.hAngVel *= 0.72;
      } else {
        d.hvy = 0;
        d.hvx = 0;
        d.hAngVel = 0;
        d.hGrounded = true;
      }
    }
  }

  // Step flying metal/rubber debris
  for (let i = 0; i < state.debris.length; i++) {
    const p = state.debris[i];
    p.vy -= grav * sDt;
    p.x += p.vx * sDt;
    p.y += p.vy * sDt;
    p.angle += p.angVel * sDt;
    const gy = getTerrainHeight(mapId, p.x) + p.h * 0.5;
    if (p.y <= gy) {
      p.y = gy;
      if (Math.abs(p.vy) > 1.5 && p.bounces < 3) {
        p.vy = Math.abs(p.vy) * 0.35;
        p.vx *= 0.65;
        p.angVel *= 0.58;
        p.bounces++;
      } else {
        p.vy = 0;
        p.vx *= Math.pow(0.15, sDt);
        p.angVel *= Math.pow(0.1, sDt);
      }
    }
  }

  if (state.elapsed >= state.duration) {
    events.finished = true;
  }

  return events;
}

export function getCrashProgress(state: CrashSequenceState): number {
  if (!state.active || state.duration <= 0) return 0;
  return Math.max(0, Math.min(1, state.elapsed / state.duration));
}

export function getCrashRemainingSeconds(state: CrashSequenceState): number {
  if (!state.active) return 0;
  return Math.max(0, state.duration - state.elapsed);
}
