import type { Actor } from './hero-actor';
import { startHop } from './hero-hop';
import { newLook, type Look } from './hero-look';

const GRAVITY = 2600;

export const BLAST_MIN_MS = 220;
const CHARGE_FROM_MS = 200;
const CHARGE_MS = 1000;

export function chargeOf(heldMs: number): number {
  return Math.max(0, Math.min(1, (heldMs - CHARGE_FROM_MS) / CHARGE_MS));
}

export interface Throw {
  vx: number;
  vy: number;
  spin: number;
}

export function throwOf(
  blast: { x: number; y: number },
  at: { x: number; y: number },
  charge: number,
  rand: () => number,
): Throw {
  const power = 0.4 + 0.6 * charge;
  const dx = at.x - blast.x;
  const dy = at.y - blast.y;
  const d = Math.hypot(dx, dy) || 1;
  const falloff = Math.max(0.4, 1 - d / 1200);
  const ux = Math.abs(dx / d) < 0.2 ? (rand() < 0.5 ? -0.5 : 0.5) : dx / d;
  return {
    vx: ux * (500 + 500 * power) * falloff,
    vy: -(420 + 520 * power) * Math.max(0.5, falloff),
    spin: (ux >= 0 ? 1 : -1) * (360 + 500 * power),
  };
}

export function floorUnder(
  tops: { x: number; w: number; top: number }[],
  x: number,
  y: number,
  fallback: number,
): number {
  let floor = Infinity;
  for (const l of tops) if (x >= l.x && x <= l.x + l.w && l.top >= y - 2) floor = Math.min(floor, l.top);
  return floor === Infinity ? fallback : floor;
}

export function launch(a: Actor, t: Throw): void {
  Object.assign(a, { mode: 'fly', t: 0, vx: t.vx, vy: t.vy, spin: t.spin, ang: 0, sx: 0.8, sy: 1.25, shuffled: false });
  a.bobs = 0;
}

export interface FlyCtx {
  dt: number;
  w: number;
  stageW: number;
  floorAt(x: number, y: number): number;
  burst(x: number, y: number): void;
}

export function stepFly(a: Actor, c: FlyCtx): Look {
  a.vy += GRAVITY * c.dt;
  a.x += a.vx * c.dt;
  const fromY = a.y;
  a.y += a.vy * c.dt;
  a.ang += a.spin * c.dt;
  if (a.x < 0 || a.x > c.stageW - c.w) {
    a.x = Math.max(0, Math.min(c.stageW - c.w, a.x));
    a.vx *= -0.5;
    a.spin *= -0.5;
  }
  a.leg = Math.floor(a.t / 0.05) % 2 ? 1 : 0;
  const look = newLook({ tilt: a.ang, tsx: 0.92, tsy: 1.1, blink: true });
  const ground = c.floorAt(a.x + c.w / 2, fromY);
  if (a.vy > 0 && a.y >= ground && a.t > 0.08) {
    a.y = ground;
    a.mode = 'stunned';
    a.t = 0;
    a.sx = 1.35;
    a.sy = 0.66;
    c.burst(a.x + c.w / 2, a.y);
  }
  return look;
}

export function stepStunned(a: Actor, w: number): Look {
  const look = newLook({ blink: true, tilt: Math.sin(a.t * 30) * 3 * Math.max(0, 1 - a.t / 0.5) });
  if (a.t > 0.55) startHop(a, a.home, 0.4, 30, 'idle', w);
  return look;
}
