import type { CharacterId } from './characters';

export type HeroIdleActivity =
  | 'web_hang'
  | 'hover_repulsor'
  | 'lightning_summon'
  | 'magic_portal'
  | 'shield_salute'
  | 'smash_flex'
  | 'speed_vibrations'
  | 'batarang_toss'
  | 'claw_slash'
  | 'rings_orbit'
  | 'superman_hover'
  | 'water_swirl'
  | 'flora_grow'
  | 'elastic_stretch'
  | 'stretch_ready'
  | 'blades_chaos';

export type BoardingStyle = 'jump' | 'fly' | 'dash' | 'teleport';

export interface BoardingState {
  active: boolean;
  elapsed: number;
  duration: number;
  startX: number;
  startY: number;
  style: BoardingStyle;
  landedBurstDone: boolean;
}

export interface BoardingPose {
  x: number;
  y: number;
  angle: number;
  scaleX: number;
  scaleY: number;
  alpha: number;
  phase: 'approach' | 'airborne' | 'seat';
  portalAlpha: number;
}

export const BOARDING_DURATION = 0.92;

export function createInactiveBoardingState(): BoardingState {
  return {
    active: false,
    elapsed: 0,
    duration: BOARDING_DURATION,
    startX: 0,
    startY: 0,
    style: 'jump',
    landedBurstDone: false,
  };
}

const IDLE_ACTIVITY_MAP: Partial<Record<CharacterId, HeroIdleActivity>> = {
  classic: 'stretch_ready',
  spider_man: 'web_hang',
  iron_man: 'hover_repulsor',
  captain_marvel: 'hover_repulsor',
  vision: 'hover_repulsor',
  human_torch: 'hover_repulsor',
  thor: 'lightning_summon',
  storm: 'lightning_summon',
  doctor_strange: 'magic_portal',
  scarlet_witch: 'magic_portal',
  dr_doom: 'magic_portal',
  loki: 'magic_portal',
  invisible_woman: 'magic_portal',
  jean_grey: 'magic_portal',
  mantis: 'magic_portal',
  captain_america: 'shield_salute',
  winter_soldier: 'shield_salute',
  hulk: 'smash_flex',
  the_thing: 'smash_flex',
  thanos: 'smash_flex',
  the_flash: 'speed_vibrations',
  batman: 'batarang_toss',
  hawkeye: 'batarang_toss',
  black_widow: 'batarang_toss',
  star_lord: 'batarang_toss',
  wolverine: 'claw_slash',
  deadpool: 'claw_slash',
  gamora: 'claw_slash',
  black_panther: 'claw_slash',
  shang_chi: 'rings_orbit',
  magneto: 'rings_orbit',
  cyclops: 'rings_orbit',
  ant_man: 'rings_orbit',
  superman: 'superman_hover',
  wonder_woman: 'superman_hover',
  aquaman: 'water_swirl',
  groot: 'flora_grow',
  rocket: 'flora_grow',
  rogue: 'flora_grow',
  mr_fantastic: 'elastic_stretch',
  warmachine: 'hover_repulsor',
  falcon: 'shield_salute',
  ms_marvel: 'elastic_stretch',
  she_hulk: 'smash_flex',
  daredevil: 'claw_slash',
  punisher: 'batarang_toss',
  moon_knight: 'batarang_toss',
  blade: 'claw_slash',
  ghost_rider: 'lightning_summon',
  silver_surfer: 'superman_hover',
  sentry: 'superman_hover',
  valkyrie: 'claw_slash',
  green_lantern: 'rings_orbit',
  shazam: 'lightning_summon',
  cyborg: 'hover_repulsor',
  martian_manhunter: 'magic_portal',
  nightwing: 'batarang_toss',
  green_arrow: 'batarang_toss',
  supergirl: 'superman_hover',
  harley_quinn: 'smash_flex',
  kratos: 'blades_chaos',
};

const BOARDING_STYLE_MAP: Partial<Record<CharacterId, BoardingStyle>> = {
  iron_man: 'fly',
  superman: 'fly',
  thor: 'fly',
  captain_marvel: 'fly',
  vision: 'fly',
  human_torch: 'fly',
  scarlet_witch: 'fly',
  jean_grey: 'fly',
  storm: 'fly',
  magneto: 'fly',
  the_flash: 'dash',
  spider_man: 'dash',
  black_panther: 'dash',
  wolverine: 'dash',
  deadpool: 'dash',
  captain_america: 'dash',
  wonder_woman: 'dash',
  black_widow: 'dash',
  gamora: 'dash',
  shang_chi: 'dash',
  winter_soldier: 'dash',
  doctor_strange: 'teleport',
  dr_doom: 'teleport',
  loki: 'teleport',
  warmachine: 'fly',
  falcon: 'fly',
  silver_surfer: 'fly',
  sentry: 'fly',
  green_lantern: 'fly',
  shazam: 'fly',
  cyborg: 'fly',
  martian_manhunter: 'fly',
  supergirl: 'fly',
  daredevil: 'dash',
  moon_knight: 'dash',
  blade: 'dash',
  nightwing: 'dash',
  valkyrie: 'dash',
  ghost_rider: 'dash',
  kratos: 'dash',
};

export function getHeroIdleActivity(characterId: CharacterId): HeroIdleActivity {
  return IDLE_ACTIVITY_MAP[characterId] ?? 'stretch_ready';
}

export function getBoardingStyle(characterId: CharacterId): BoardingStyle {
  return BOARDING_STYLE_MAP[characterId] ?? 'jump';
}

export function getStandingHeroWorldX(physicsX: number, chassisWidth: number): number {
  return physicsX - Math.max(2.1, chassisWidth * 0.62) - 0.52;
}

export function computeSeatWorldPos(
  physicsX: number,
  physicsY: number,
  angle: number,
  driverOffsetX: number,
  driverOffsetY: number
): { x: number; y: number } {
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  return {
    x: physicsX + driverOffsetX * cosA - driverOffsetY * sinA,
    y: physicsY + driverOffsetX * sinA + driverOffsetY * cosA,
  };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * Pure interpolation computing the hero's world position, lean angle, squash/stretch,
 * and portal visibility as they board from standing beside the car into the driver seat.
 */
export function computeBoardingPose(
  rawProgress: number,
  startX: number,
  startY: number,
  seatX: number,
  seatY: number,
  style: BoardingStyle
): BoardingPose {
  const t = clamp01(rawProgress);

  if (style === 'teleport') {
    if (t < 0.42) {
      const k = t / 0.42;
      return {
        x: startX,
        y: startY + Math.sin(k * Math.PI * 0.5) * 0.35,
        angle: 0,
        scaleX: Math.max(0.15, 1 - k * 0.85),
        scaleY: 1 + k * 0.32,
        alpha: Math.max(0, 1 - k * 1.1),
        phase: 'approach',
        portalAlpha: Math.sin(k * Math.PI),
      };
    }
    const k = (t - 0.42) / 0.58;
    const e = easeOutCubic(k);
    return {
      x: seatX,
      y: seatY + (1 - e) * 0.72,
      angle: 0,
      scaleX: 0.25 + e * 0.75,
      scaleY: 1.28 - e * 0.28,
      alpha: Math.min(1, e * 1.35),
      phase: k < 0.82 ? 'airborne' : 'seat',
      portalAlpha: Math.max(0, 1 - k * 1.25),
    };
  }

  if (style === 'fly') {
    const e = easeInOutQuad(t);
    const arc = Math.sin(t * Math.PI) * 1.75;
    const x = startX + (seatX - startX) * e;
    const y = startY + (seatY - startY) * e + arc;
    const angle = Math.sin(t * Math.PI) * 0.38;
    return {
      x,
      y,
      angle,
      scaleX: t > 0.85 ? 1 + Math.sin(((t - 0.85) / 0.15) * Math.PI) * 0.14 : 0.94,
      scaleY: t > 0.85 ? 1 - Math.sin(((t - 0.85) / 0.15) * Math.PI) * 0.14 : 1.08,
      alpha: 1,
      phase: t < 0.15 ? 'approach' : t < 0.9 ? 'airborne' : 'seat',
      portalAlpha: 0,
    };
  }

  if (style === 'dash') {
    if (t < 0.32) {
      const k = easeOutCubic(t / 0.32);
      const midX = startX + (seatX - startX) * 0.42;
      return {
        x: startX + (midX - startX) * k,
        y: startY + Math.sin(k * Math.PI * 2) * 0.08,
        angle: 0.24,
        scaleX: 1.12,
        scaleY: 0.9,
        alpha: 1,
        phase: 'approach',
        portalAlpha: 0,
      };
    }
    const k = (t - 0.32) / 0.68;
    const e = easeOutCubic(k);
    const startDashX = startX + (seatX - startX) * 0.42;
    const arc = Math.sin(k * Math.PI) * 1.45;
    return {
      x: startDashX + (seatX - startDashX) * e,
      y: startY + (seatY - startY) * e + arc,
      angle: Math.sin(k * Math.PI) * 0.42,
      scaleX: k > 0.82 ? 1.15 : 0.92,
      scaleY: k > 0.82 ? 0.85 : 1.12,
      alpha: 1,
      phase: k < 0.86 ? 'airborne' : 'seat',
      portalAlpha: 0,
    };
  }

  // Default: athletic 'jump' sprint + parabolic vault into seat
  if (t < 0.28) {
    const k = t / 0.28;
    const midX = startX + (seatX - startX) * 0.3;
    return {
      x: startX + (midX - startX) * k,
      y: startY + Math.abs(Math.sin(k * Math.PI * 2)) * 0.12,
      angle: 0.14,
      scaleX: 0.98,
      scaleY: 1.02,
      alpha: 1,
      phase: 'approach',
      portalAlpha: 0,
    };
  }
  const k = (t - 0.28) / 0.72;
  const e = easeInOutQuad(k);
  const takeoffX = startX + (seatX - startX) * 0.3;
  const arc = Math.sin(k * Math.PI) * 1.65;
  const landSquash = k > 0.84 ? Math.sin(((k - 0.84) / 0.16) * Math.PI) : 0;
  return {
    x: takeoffX + (seatX - takeoffX) * e,
    y: startY + (seatY - startY) * e + arc,
    angle: Math.sin(k * Math.PI) * 0.26,
    scaleX: 1 + landSquash * 0.18 - (1 - landSquash) * 0.04,
    scaleY: 1 - landSquash * 0.18 + (1 - landSquash) * 0.06,
    alpha: 1,
    phase: k < 0.88 ? 'airborne' : 'seat',
    portalAlpha: 0,
  };
}
