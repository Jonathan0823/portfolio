// The fix sequence of the hero's mascot intro as pure functions: how long Clawd panics, how the hops, shoves and pauses
// of straightening the headline speed up down the line, the strain of a shove, and the proud bobs at the end; and the
// steppers (stepPanic, stepPush, stepDwell, stepProud) that play them on an actor a frame at a time.
import { JELLY, RELEASE_POP, leanOf, release, straighten, strain } from './letter-spring';
import type { Letter } from './hero-headline';
import type { Actor } from './hero-actor';
import { startHop } from './hero-hop';
import { newLook, type Look } from './hero-look';

export const PANIC_S = 1.1;
const SWEEP_HZ = 6;
/** the sweep eases in from where he stood over this long */
const SWEEP_RAMP_S = 0.25;
/** how far past the crooked letters (px) the sweep runs, and how much of that span it uses */
const SWEEP_OVERSHOOT = 40;
const SWEEP_SPAN = 0.92;
const SWEEP_PHASE = 1.2;
const LEG_S = 0.06;

/** the first letter is fixed 1.25x as fast as the base time says, the last 0.75x */
const FIRST_SCALE = 1.25;
const LAST_SCALE = 0.75;
const HOP_S = 0.16;
const PUSH_S = 0.11;
const DWELL_S = 0.045;
/** a hop between letters is this high (px) */
export const FIX_HOP_PX = 18;

/** one proud bob, and how long the two of them take */
const PROUD_BOB_S = 0.2;
export const PROUD_S = 0.4;
const PROUD_LIFT_PX = 10;

/** the base time of a step, scaled for letter i of n: 1.25x as quick at the first letter, falling to 0.75x at the last */
export function fixScale(i: number, n: number): number {
  return FIRST_SCALE - (FIRST_SCALE - LAST_SCALE) * (n > 1 ? i / (n - 1) : 0);
}
export const hopSeconds = (i: number, n: number) => HOP_S * fixScale(i, n);
export const pushSeconds = (i: number, n: number) => PUSH_S * fixScale(i, n);
export const dwellSeconds = (i: number, n: number) => DWELL_S * fixScale(i, n);

/** the span he runs along in a panic: a little past the crooked letters either way, never off the line */
export function sweepRange(line: Letter[], queue: Letter[], width: number): { lo: number; hi: number } {
  const last = queue[queue.length - 1];
  return {
    lo: Math.max(line[0].x, queue[0].x - SWEEP_OVERSHOOT),
    hi: last.x + last.w - width + SWEEP_OVERSHOOT,
  };
}

/** x of a panicking mascot t seconds in: one smooth sweep after another, eased in from where it started */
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

/** the scurry of a panic: quick little hops, leaning with the sweep, legs going */
export function panicLook(t: number): PanicLook {
  return {
    lift: Math.abs(Math.sin(t * 18)) * 6,
    tilt: Math.cos(t * SWEEP_HZ + SWEEP_PHASE) * 6,
    leg: Math.floor(t / LEG_S) % 2 ? 1 : 0,
  };
}

/** the body's squash and lean while he shoves a letter, and how far through the shove (0 to 1) the letter is held bent */
export interface PushLook {
  tilt: number;
  tsx: number;
  tsy: number;
  /** sideways shaking of the body, in px */
  jitter: number;
  progress: number;
}

const PUSH_TILT = 8;
/** straining stretches him a little and shakes him, both scaled like the letters' jelly */
const STRAIN_SX = 1 + (0.9 - 1) * JELLY;
const STRAIN_SY = 1 + (1.12 - 1) * JELLY;
const STRAIN_JITTER_PX = JELLY;

/** t seconds into a shove of length pushS against a letter leaning lean (1 right, -1 left) */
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

/** the stretch he pops with as the letter lets go: the squash he is set to ease out of */
export const RELEASE_SQUASH_POP = { sx: 1 + RELEASE_POP, sy: 1 - RELEASE_POP };

export interface ProudLook {
  lift: number;
  tsx: number;
  tsy: number;
}

/** two quick proud bobs, t seconds in: crouch, then stretch up */
export function proudLook(t: number): ProudLook {
  const p = (t / PROUD_BOB_S) % 1;
  const [tsx, tsy] = p < 0.2 ? [1.05, 0.92] : [0.95, 1.07];
  return { lift: Math.sin(p * Math.PI) * PROUD_LIFT_PX, tsx, tsy };
}

// ---- the steppers

export interface FixCtx {
  dt: number;
  /** the mascot's width, px */
  w: number;
  /** a straightened letter glints at x, y */
  glint(x: number, y: number): void;
}

/** the next thing after a panic or a fix: the next crooked letter, or home onto the name */
export function carryOn(a: Actor, w: number): void {
  if (a.next < a.queue.length) startHop(a, a.queue[a.next], hopSeconds(a.next, a.queue.length), FIX_HOP_PX, 'fix', w);
  else startHop(a, a.home, 0.46, 46, 'home', w);
}

/** the top of the letter on its line nearest x */
const topAt = (line: Letter[], x: number) =>
  line.reduce((b, l) => (Math.abs(l.x + l.w / 2 - x) < Math.abs(b.x + b.w / 2 - x) ? l : b)).top;

/** runs back and forth along its line in one smooth sweep after another, a red "!" flashing over its head */
export function stepPanic(a: Actor, c: FixCtx): Look {
  a.x = panicX(a.t, a.panicFrom, sweepRange(a.letters, a.queue, c.w));
  const panic = panicLook(a.t);
  a.leg = panic.leg;
  a.y += (topAt(a.letters, a.x + c.w / 2) - a.y) * Math.min(1, c.dt * 20);
  if (a.t > PANIC_S) carryOn(a, c.w);
  return newLook({ panic: true, lift: panic.lift, tilt: panic.tilt });
}

/** shoving a letter back, leaning against its lean while it bends under his hands */
export function stepPush(a: Actor, c: FixCtx): Look {
  const l = a.queue[a.next];
  const push = pushLook(a.t, pushSeconds(a.next, a.queue.length), leanOf(l));
  strain(l, push.progress);
  const look = newLook({ tilt: push.tilt, tsx: push.tsx, tsy: push.tsy, jx: push.jitter });
  if (a.t > pushSeconds(a.next, a.queue.length)) {
    // let go: the letter whips back through straight and wobbles, with a little stretch pop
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

/** a beat after a shove, then on to the next letter, or to the proud bobs once all are straight */
export function stepDwell(a: Actor, c: FixCtx): Look {
  if (a.t > dwellSeconds(a.next - 1, a.queue.length)) {
    if (a.next >= a.queue.length) {
      a.mode = 'proud';
      a.t = 0;
    } else carryOn(a, c.w);
  }
  return newLook();
}

/** two proud bobs once everything is straight */
export function stepProud(a: Actor, c: FixCtx): Look {
  const proud = proudLook(a.t);
  if (a.t > PROUD_S) carryOn(a, c.w);
  return newLook(proud);
}
