import { JELLY, RELEASE_POP, leanOf, release, straighten, strain } from './letter-spring';
import type { Letter } from './hero-headline';
import type { Actor } from './hero-actor';
import { startHop } from './hero-hop';
import { newLook, type Look } from './hero-look';

export const PANIC_S = 0.82;
const SWEEP_HZ = 6;
const SWEEP_RAMP_S = 0.25;
const SWEEP_OVERSHOOT = 40;
const SWEEP_SPAN = 0.92;
const SWEEP_PHASE = 1.2;
const LEG_S = 0.06;

const FIRST_SCALE = 1.25;
const LAST_SCALE = 0.75;
const HOP_S = 0.12;
const PUSH_S = 0.08;
const DWELL_S = 0.034;
export const FIX_HOP_PX = 18;

const PROUD_BOB_S = 0.15;
export const PROUD_S = 0.3;
const PROUD_LIFT_PX = 10;

export function fixScale(i: number, n: number): number {
  return FIRST_SCALE - (FIRST_SCALE - LAST_SCALE) * (n > 1 ? i / (n - 1) : 0);
}
export const hopSeconds = (i: number, n: number) => HOP_S * fixScale(i, n);
export const pushSeconds = (i: number, n: number) => PUSH_S * fixScale(i, n);
export const dwellSeconds = (i: number, n: number) => DWELL_S * fixScale(i, n);

export function sweepRange(line: Letter[], queue: Letter[], width: number): { lo: number; hi: number } {
  const last = queue[queue.length - 1];
  return {
    lo: Math.max(line[0].x, queue[0].x - SWEEP_OVERSHOOT),
    hi: last.x + last.w - width + SWEEP_OVERSHOOT,
  };
}

export function panicX(t: number, from: number, range: { lo: number; hi: number }): number {
  const mid = (range.lo + range.hi) / 2;
  const amp = (range.hi - range.lo) / 2;
  const want = mid + amp * SWEEP_SPAN * Math.sin(t * SWEEP_HZ + SWEEP_PHASE);
  const ramp = Math.min(1, t / SWEEP_RAMP_S);
  const eased = ramp * ramp * (3 - 2 * ramp);
  return ramp < 1 ? from + (want - from) * eased : want;
}

export interface PanicLook {
  lift: number;
  tilt: number;
  leg: 0 | 1;
}

export function panicLook(t: number): PanicLook {
  return {
    lift: Math.abs(Math.sin(t * 18)) * 6,
    tilt: Math.cos(t * SWEEP_HZ + SWEEP_PHASE) * 6,
    leg: Math.floor(t / LEG_S) % 2 ? 1 : 0,
  };
}

export interface PushLook {
  tilt: number;
  tsx: number;
  tsy: number;
  jitter: number;
  progress: number;
}

const PUSH_TILT = 8;
const STRAIN_SX = 1 + (0.9 - 1) * JELLY;
const STRAIN_SY = 1 + (1.12 - 1) * JELLY;
const STRAIN_JITTER_PX = JELLY;

export function pushLook(t: number, pushS: number, lean: 1 | -1): PushLook {
  const p = Math.min(1, t / pushS);
  return {
    tilt: -lean * PUSH_TILT,
    tsx: STRAIN_SX,
    tsy: STRAIN_SY,
    jitter: (Math.sin(t * 120) > 0 ? 1 : -1) * STRAIN_JITTER_PX,
    progress: p * p * (3 - 2 * p),
  };
}

export const RELEASE_SQUASH_POP = { sx: 1 + RELEASE_POP, sy: 1 - RELEASE_POP };

export interface ProudLook {
  lift: number;
  tsx: number;
  tsy: number;
}

export function proudLook(t: number): ProudLook {
  const p = (t / PROUD_BOB_S) % 1;
  const [tsx, tsy] = p < 0.2 ? [1.05, 0.92] : [0.95, 1.07];
  return { lift: Math.sin(p * Math.PI) * PROUD_LIFT_PX, tsx, tsy };
}

export interface FixCtx {
  dt: number;
  w: number;
  glint(x: number, y: number): void;
}

export function carryOn(a: Actor, w: number): void {
  if (a.next < a.queue.length) startHop(a, a.queue[a.next], hopSeconds(a.next, a.queue.length), FIX_HOP_PX, 'fix', w);
  else startHop(a, a.home, 0.46, 46, 'home', w);
}

const topAt = (line: Letter[], x: number) =>
  line.reduce((b, l) => (Math.abs(l.x + l.w / 2 - x) < Math.abs(b.x + b.w / 2 - x) ? l : b)).top;

export function stepPanic(a: Actor, c: FixCtx): Look {
  a.x = panicX(a.t, a.panicFrom, sweepRange(a.letters, a.queue, c.w));
  const panic = panicLook(a.t);
  a.leg = panic.leg;
  a.y += (topAt(a.letters, a.x + c.w / 2) - a.y) * Math.min(1, c.dt * 20);
  if (a.t > PANIC_S) carryOn(a, c.w);
  return newLook({ panic: true, lift: panic.lift, tilt: panic.tilt });
}

export function stepPush(a: Actor, c: FixCtx): Look {
  const l = a.queue[a.next];
  const push = pushLook(a.t, pushSeconds(a.next, a.queue.length), leanOf(l));
  strain(l, push.progress);
  const look = newLook({ tilt: push.tilt, tsx: push.tsx, tsy: push.tsy, jx: push.jitter });
  if (a.t > pushSeconds(a.next, a.queue.length)) {
    release(l);
    straighten(l);
    c.glint(l.x + l.w / 2, l.top);
    a.sx = RELEASE_SQUASH_POP.sx;
    a.sy = RELEASE_SQUASH_POP.sy;
    a.next++;
    a.squint = 0.3;
    a.mode = 'dwell';
    a.t = 0;
  }
  return look;
}

export function stepDwell(a: Actor, c: FixCtx): Look {
  if (a.t > dwellSeconds(a.next - 1, a.queue.length)) {
    if (a.next >= a.queue.length) {
      a.mode = 'proud';
      a.t = 0;
    } else carryOn(a, c.w);
  }
  return newLook();
}

export function stepProud(a: Actor, c: FixCtx): Look {
  const proud = proudLook(a.t);
  if (a.t > PROUD_S) carryOn(a, c.w);
  return newLook(proud);
}
