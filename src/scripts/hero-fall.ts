import type { Actor } from './hero-actor';
import { startHop } from './hero-hop';
import { newLook, type Look } from './hero-look';

export const PI_GENTLENESS = 0.5;

const smooth = (p: number) => p * p * (3 - 2 * p);
const clamp01 = (p: number) => Math.min(1, Math.max(0, p));

export interface FallState {
  hangY: number;
  impact: number;
  droplet: Droplet | null;
  rebounded: boolean;
}

export const newFall = (): FallState => ({ hangY: 0, impact: 0, droplet: null, rebounded: false });

export const OOZE_ACCEL = 1100;

const HANG_S = 0.28;
const WRIGGLE_DEG = 6;
const WRIGGLE_HZ = 4;
const LEG_FLICKER_S = 0.07;
const DANGLE_PX = 2.5;
const DANGLE_HZ = 2.5;
const PEEK_S = 0.12;
const PEEK_DIP_PX = 3.5;
const HANG_SY = 1.06;
const PEEK_SY = 0.9;

export const hangSeconds = (gentle: number) => HANG_S * gentle;

export interface HangLook {
  dy: number;
  tilt: number;
  leg: 0 | 1;
  tsx: number;
  tsy: number;
}

export function hangLook(t: number, gentle: number): HangLook {
  const peekS = Math.min(PEEK_S, hangSeconds(gentle) / 3);
  const peek = smooth(clamp01((t - (hangSeconds(gentle) - peekS)) / peekS));
  const tsy = HANG_SY + (PEEK_SY - HANG_SY) * peek;
  return {
    dy: DANGLE_PX * gentle * Math.sin(t * Math.PI * 2 * DANGLE_HZ) + PEEK_DIP_PX * gentle * peek,
    tilt: Math.sin(t * Math.PI * 2 * WRIGGLE_HZ) * WRIGGLE_DEG * gentle * (1 - peek),
    leg: Math.floor(t / LEG_FLICKER_S) % 2 ? 1 : 0,
    tsx: 2 - tsy,
    tsy,
  };
}

export const FALL_GRAVITY = 1350;
const LET_GO_ACCEL = 900;
const RAMP_S = 0.12;
export const LET_GO_SY = 0.95;
const STRETCH_SPEED = 7000;
const STRETCH_CAP = 0.15;
const FALL_LEG_S = 0.07;
const SWAY_DEG = 3;
const SWAY_HZ = 0.9;
const BRACE_S = 0.07;

export function fallPull(t: number): number {
  return LET_GO_ACCEL + (FALL_GRAVITY - LET_GO_ACCEL) * smooth(clamp01(t / RAMP_S));
}

export function stepFall(y: number, vy: number, t: number, dt: number): { y: number; vy: number } {
  const speed = vy + fallPull(t) * dt;
  return { y: y + speed * dt, vy: speed };
}

export interface FallLook {
  tilt: number;
  leg: 0 | 1;
  tsx: number;
  tsy: number;
}

export function fallLook(vy: number, t: number, gentle: number): FallLook {
  const tsy = 1 + Math.min(STRETCH_CAP * gentle, vy / STRETCH_SPEED);
  return {
    tilt: Math.sin(t * Math.PI * 2 * SWAY_HZ) * SWAY_DEG * gentle,
    leg: Math.floor(t / FALL_LEG_S) % 2 ? 1 : 0,
    tsx: 2 - tsy,
    tsy,
  };
}

export function isBracing(distance: number, vy: number, t: number): boolean {
  const pull = fallPull(t);
  const toHit = (-vy + Math.sqrt(vy * vy + 2 * pull * Math.max(0, distance))) / pull;
  return toHit <= BRACE_S;
}

export interface Droplet {
  y: number;
  vy: number;
  age: number;
}

export const DROPLET_S = 0.3;
const DROPLET_PULL = 0.8;

export const pinchDroplet = (y: number): Droplet => ({ y, vy: 0, age: 0 });

export function stepDroplet(d: Droplet, pull: number, dt: number): boolean {
  d.age += dt;
  d.vy += pull * DROPLET_PULL * dt;
  d.y += d.vy * dt;
  return d.age < DROPLET_S;
}

export const LAND_S = 0.28;
const REBOUND_PX_PER_SPEED = 0.036;
const REBOUND_CAP_PX = 20;
export const REBOUND_S = 0.18;
const REBOUND_STRETCH = 0.12;
const SECOND_SQUASH = 0.5;
export const PI_SECOND_SQUASH = { sx: 1.1, sy: 0.9 };
const LAND_SQUASH = 0.4;
const LAND_DECAY = 13.7;
const LAND_HZ_RAD = 31.4;
const SECOND_DECAY = 14;
const SECOND_HZ_RAD = 28;

export function reboundHeight(impact: number, gentle: number): number {
  return Math.min(REBOUND_CAP_PX, impact * REBOUND_PX_PER_SPEED) * gentle;
}

export function reboundLift(t: number, height: number): number {
  return t < REBOUND_S ? height * Math.sin((t / REBOUND_S) * Math.PI) : 0;
}

export function clawdLandSquash(t: number): { sx: number; sy: number } {
  let e = Math.exp(-LAND_DECAY * t) * Math.cos(LAND_HZ_RAD * t);
  let stretch = 0;
  if (t < REBOUND_S) stretch = REBOUND_STRETCH * Math.sin((t / REBOUND_S) * Math.PI);
  else {
    const t2 = t - REBOUND_S;
    e += SECOND_SQUASH * Math.exp(-SECOND_DECAY * t2) * Math.cos(SECOND_HZ_RAD * t2);
  }
  return { sx: 1 + LAND_SQUASH * e - stretch * 0.5, sy: 1 - LAND_SQUASH * e + stretch };
}

export const DIZZY_S = 0.5;

export const dizzyTilt = (t: number) => Math.sin(t * 14) * 4;

const PI_LANDING_SQUASH = { sx: 1.28, sy: 0.74 };
const CAUGHT_S = 0.5;

export interface FallCtx {
  dt: number;
  gentle: number;
  w: number;
  h: number;
  cell: number;
  landY: number;
  landed(a: Actor): void;
}

export function beginOoze(a: Actor): void {
  a.mode = 'ooze';
  a.t = 0;
  a.y = a.lavaY;
  a.vy = 40;
}

export function stepOoze(a: Actor, c: FallCtx): Look {
  a.vy += OOZE_ACCEL * c.dt;
  a.y += a.vy * c.dt;
  const look = newLook({ tsy: 1.12, tsx: 0.92, blink: true, neck: true });
  if (a.y - c.h >= a.lavaY + c.cell) {
    a.mode = 'hang';
    a.t = 0;
    a.vy = 0;
    a.fall.hangY = a.y;
  }
  return look;
}

export function stepHang(a: Actor, c: FallCtx): Look {
  const hang = hangLook(a.t, c.gentle);
  a.y = a.fall.hangY + hang.dy;
  a.leg = hang.leg;
  const look = newLook({ tilt: hang.tilt, tsx: hang.tsx, tsy: hang.tsy, neck: true });
  if (a.t >= hangSeconds(c.gentle)) {
    a.mode = 'fall';
    a.t = 0;
    a.vy = 0;
    a.fall.droplet = pinchDroplet(a.y - c.h - 2 * c.cell);
    a.sy = LET_GO_SY;
    a.sx = 2 - LET_GO_SY;
  }
  return look;
}

export function stepDrop(a: Actor, c: FallCtx): Look {
  ({ y: a.y, vy: a.vy } = stepFall(a.y, a.vy, a.t, c.dt));
  const fall = fallLook(a.vy, a.t, c.gentle);
  a.leg = fall.leg;
  const look = newLook({
    tilt: fall.tilt,
    tsx: fall.tsx,
    tsy: fall.tsy,
    blink: isBracing(c.landY - a.y, a.vy, a.t),
    trail: a.y,
  });
  const droplet = a.fall.droplet;
  if (droplet && stepDroplet(droplet, fallPull(a.t), c.dt)) look.droplet = droplet;
  if (a.y >= c.landY) {
    a.mode = 'land';
    a.t = 0;
    a.y = c.landY;
    a.fall.impact = a.vy;
    a.fall.droplet = null;
    a.fall.rebounded = false;
    const squashed = a.name === 'pi' ? PI_LANDING_SQUASH : clawdLandSquash(0);
    a.sx = squashed.sx;
    a.sy = squashed.sy;
    look.pin = squashed;
    c.landed(a);
  }
  return look;
}

export function stepLand(a: Actor, c: FallCtx): Look {
  const pi = a.name === 'pi';
  if (pi) a.y = c.landY;
  const look = newLook({ blink: true, lift: reboundLift(a.t, reboundHeight(a.fall.impact, c.gentle)) });
  if (pi && a.t >= REBOUND_S && !a.fall.rebounded) {
    a.fall.rebounded = true;
    a.sx = PI_SECOND_SQUASH.sx;
    a.sy = PI_SECOND_SQUASH.sy;
  }
  if (a.t > LAND_S) {
    a.t = 0;
    a.mode = pi ? 'caught' : 'dizzy';
  } else if (!pi) look.pin = clawdLandSquash(a.t);
  return look;
}

export function stepDizzy(a: Actor): Look {
  const look = newLook({ blink: true, tilt: dizzyTilt(a.t) });
  if (a.t > DIZZY_S) {
    a.mode = 'panic';
    a.t = 0;
    a.panicFrom = a.x;
  }
  return look;
}

export function stepCaught(a: Actor, c: Pick<FallCtx, 'landY' | 'w'>): Look {
  a.y = c.landY;
  if (a.t > CAUGHT_S) startHop(a, a.home, 0.34, 30, 'idle', c.w);
  return newLook();
}
