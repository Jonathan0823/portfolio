// The hold-and-release blast: how charged a hold is, how hard it throws a mascot, where a thrown mascot lands, and how it
// tumbles and recovers (stepFly, stepStunned).
import type { Actor } from './hero-actor';
import { startHop } from './hero-hop';
import { newLook, type Look } from './hero-look';

/** the pull on a mascot thrown by a blast */
const GRAVITY = 2600;

/** a press shorter than this is a click, not a hold */
export const BLAST_MIN_MS = 220;
/** the charge starts building after this long, and is full CHARGE_MS later */
const CHARGE_FROM_MS = 200;
const CHARGE_MS = 1000;

/** how charged a hold is after held ms: 0 (just started) to 1 (full) */
export function chargeOf(heldMs: number): number {
  return Math.max(0, Math.min(1, (heldMs - CHARGE_FROM_MS) / CHARGE_MS));
}

export interface Throw {
  vx: number;
  vy: number;
  /** degrees a second, turning away from the blast */
  spin: number;
}

/**
 * How a blast at `blast` throws something standing at `at`: away from it, mostly up, harder for a fuller charge and a
 * little less for what is further away. Straight above or below it picks a side. rand gives numbers in [0, 1).
 */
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

/**
 * The y something falling at x lands on: the first top of a letter under x that it has not already passed
 * (letters whose top is above y are behind it), else `fallback`.
 */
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

/** a mascot thrown by a blast starts tumbling */
export function launch(a: Actor, t: Throw): void {
  Object.assign(a, { mode: 'fly', t: 0, vx: t.vx, vy: t.vy, spin: t.spin, ang: 0, sx: 0.8, sy: 1.25, shuffled: false });
  a.bobs = 0;
}

export interface FlyCtx {
  dt: number;
  /** the mascot's width, px, and the width of the stage */
  w: number;
  stageW: number;
  /** the y it lands on, falling at x from y */
  floorAt(x: number, y: number): number;
  /** it has hit the headline: a puff of sparks at x, y */
  burst(x: number, y: number): void;
}

/** thrown by a blast: tumbling through the air until it lands on the headline again */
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
  // eyes shut: tumbling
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

/** dazed for a moment, then back to its place on the name */
export function stepStunned(a: Actor, w: number): Look {
  const look = newLook({ blink: true, tilt: Math.sin(a.t * 30) * 3 * Math.max(0, 1 - a.t / 0.5) });
  if (a.t > 0.55) startHop(a, a.home, 0.4, 30, 'idle', w);
  return look;
}
