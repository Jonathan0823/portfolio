// How a mascot comes out of the lava and down onto the headline: it slides out trailing a neck of lava,
// hangs from it for a moment (wriggling, then peeking down), lets go as the neck pinches off, falls, hits, rebounds, and
// sees stars. Pi does the same more gently and in less time. The pure functions give each beat's numbers; the steppers
// (stepOoze, stepHang, stepDrop, stepLand, stepDizzy, stepCaught) are not pure: they move and mutate an actor through
// them a frame at a time.
import type { Actor } from './hero-actor';
import { startHop } from './hero-hop';
import { newLook, type Look } from './hero-look';

/** how much of Clawd's motion Pi has: smaller wriggles, stretch, sway and rebound, and a shorter hang */
export const PI_GENTLENESS = 0.5;

const smooth = (p: number) => p * p * (3 - 2 * p);
const clamp01 = (p: number) => Math.min(1, Math.max(0, p));

export interface FallState {
  /** where the body hung from the neck, before it dipped to peek */
  hangY: number;
  /** the speed it hit the headline at, which sets how high it rebounds */
  impact: number;
  /** the pinched-off bead of lava, while there is one */
  droplet: Droplet | null;
  /** its second squash has been given (Pi, once its rebound is over) */
  rebounded: boolean;
}

export const newFall = (): FallState => ({ hangY: 0, impact: 0, droplet: null, rebounded: false });

/** the speed of the slide out of the lava: it speeds up as more of the body hangs below the surface */
export const OOZE_ACCEL = 1100;

// ---- hanging from the lava neck

/** Clawd hangs this long once his body is out; Pi hangs HANG_S * PI_GENTLENESS */
const HANG_S = 0.4;
const WRIGGLE_DEG = 6;
const WRIGGLE_HZ = 4;
const LEG_FLICKER_S = 0.07;
/** the small bob of a body dangling from its neck, in px and hertz */
const DANGLE_PX = 2.5;
const DANGLE_HZ = 2.5;
/** just before letting go he looks down: he dips this far and squashes toward the drop, over this long */
const PEEK_S = 0.12;
const PEEK_DIP_PX = 3.5;
/** the stretch of hanging by the neck, and the squash of the peek */
const HANG_SY = 1.06;
const PEEK_SY = 0.9;

export const hangSeconds = (gentle: number) => HANG_S * gentle;

export interface HangLook {
  /** how far below where it first hung it is, in px */
  dy: number;
  tilt: number;
  leg: 0 | 1;
  tsx: number;
  tsy: number;
}

/** the dangling body t seconds into a hang; gentle is 1 for Clawd, PI_GENTLENESS for Pi */
export function hangLook(t: number, gentle: number): HangLook {
  const peekS = Math.min(PEEK_S, hangSeconds(gentle) / 3);
  const peek = smooth(clamp01((t - (hangSeconds(gentle) - peekS)) / peekS));
  const tsy = HANG_SY + (PEEK_SY - HANG_SY) * peek;
  return {
    dy: DANGLE_PX * gentle * Math.sin(t * Math.PI * 2 * DANGLE_HZ) + PEEK_DIP_PX * gentle * peek,
    // the wriggle stills as he looks down
    tilt: Math.sin(t * Math.PI * 2 * WRIGGLE_HZ) * WRIGGLE_DEG * gentle * (1 - peek),
    leg: Math.floor(t / LEG_FLICKER_S) % 2 ? 1 : 0,
    tsx: 2 - tsy,
    tsy,
  };
}

// ---- the fall

/** the pull of the intro fall, well under a blast's throw so the drop can be followed by eye: a 135px drop takes 0.57s, a 180px drop 0.65s */
export const FALL_GRAVITY = 900;
/** letting go it speeds up from this to the full pull, over RAMP_S */
const LET_GO_ACCEL = 600;
const RAMP_S = 0.12;
/** the body snaps back to this squash as it lets go */
export const LET_GO_SY = 0.95;
/** it stretches by speed / STRETCH_SPEED, up to STRETCH_CAP */
const STRETCH_SPEED = 7000;
const STRETCH_CAP = 0.15;
const FALL_LEG_S = 0.07;
const SWAY_DEG = 3;
const SWAY_HZ = 0.9;
/** the eyes shut only this long before impact */
const BRACE_S = 0.07;

/** the pull t seconds after letting go: it builds up to the full pull */
export function fallPull(t: number): number {
  return LET_GO_ACCEL + (FALL_GRAVITY - LET_GO_ACCEL) * smooth(clamp01(t / RAMP_S));
}

/** advances a fall by dt: where it is and how fast it is going, t seconds after letting go */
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

/** the falling body: stretched by its speed, legs flailing, swaying a little */
export function fallLook(vy: number, t: number, gentle: number): FallLook {
  const tsy = 1 + Math.min(STRETCH_CAP * gentle, vy / STRETCH_SPEED);
  return {
    tilt: Math.sin(t * Math.PI * 2 * SWAY_HZ) * SWAY_DEG * gentle,
    leg: Math.floor(t / FALL_LEG_S) % 2 ? 1 : 0,
    tsx: 2 - tsy,
    tsy,
  };
}

/** true in the last moments before it hits, when it shuts its eyes; distance is what is left to fall */
export function isBracing(distance: number, vy: number, t: number): boolean {
  const pull = fallPull(t);
  const toHit = (-vy + Math.sqrt(vy * vy + 2 * pull * Math.max(0, distance))) / pull;
  return toHit <= BRACE_S;
}

// ---- the pinched-off droplet

export interface Droplet {
  y: number;
  vy: number;
  age: number;
}

/** the droplet lives this long, and falls at this fraction of the pull, so it trails the body */
export const DROPLET_S = 0.3;
const DROPLET_PULL = 0.8;

export const pinchDroplet = (y: number): Droplet => ({ y, vy: 0, age: 0 });

/** advances the droplet; false once it is gone */
export function stepDroplet(d: Droplet, pull: number, dt: number): boolean {
  d.age += dt;
  d.vy += pull * DROPLET_PULL * dt;
  d.y += d.vy * dt;
  return d.age < DROPLET_S;
}

// ---- the landing, rebound and stars

/** how long the landing lasts, rebound and second squash included, before the next beat */
export const LAND_S = 0.4;
/** rebound: px of height per px/s of impact speed, its cap for Clawd, and how long it is in the air */
const REBOUND_PX_PER_SPEED = 0.036;
const REBOUND_CAP_PX = 20;
export const REBOUND_S = 0.18;
const REBOUND_STRETCH = 0.12;
/** the second squash on touching down again, as a fraction of the first, and Pi's squash from it */
const SECOND_SQUASH = 0.5;
export const PI_SECOND_SQUASH = { sx: 1.1, sy: 0.9 };
/** Clawd's landing squash: 1.4 wide and 0.6 tall at the hit, springing back underdamped */
const LAND_SQUASH = 0.4;
const LAND_DECAY = 13.7;
const LAND_HZ_RAD = 31.4;
const SECOND_DECAY = 14;
const SECOND_HZ_RAD = 28;

/** how high it rebounds off the headline, px: faster hits go higher, up to a cap, and Pi has half */
export function reboundHeight(impact: number, gentle: number): number {
  return Math.min(REBOUND_CAP_PX, impact * REBOUND_PX_PER_SPEED) * gentle;
}

/** how far it is off the headline t seconds after hitting, for a rebound of the given height */
export function reboundLift(t: number, height: number): number {
  return t < REBOUND_S ? height * Math.sin((t / REBOUND_S) * Math.PI) : 0;
}

/** Clawd's squash t seconds after the hit: the first underdamped squash, a stretch through the rebound, a smaller second squash */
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

/** Clawd's hop from where he lands to his spot on the name: seconds, and px high */
const CLAWD_HOME_HOP_S = 0.4;
const CLAWD_HOME_HOP_PX = 34;

/** seeing stars for this long after the landing, before the panic */
export const DIZZY_S = 0.5;

/** the dizzy wobble of the body t seconds in */
export const dizzyTilt = (t: number) => Math.sin(t * 14) * 4;

// ---- the steppers

/** Pi lands squashed this wide and this flat, on Clawd's head */
const PI_LANDING_SQUASH = { sx: 1.28, sy: 0.74 };
/** Pi rides Clawd's head this long before it hops down */
const CAUGHT_S = 0.5;

export interface FallCtx {
  dt: number;
  /** PI_GENTLENESS for Pi, else 1 */
  gentle: number;
  /** the mascot's size, px, and the lava's cell size */
  w: number;
  h: number;
  cell: number;
  /** where its soles land */
  landY: number;
  /** it has just hit the headline: the dust, the hit-stop, the knock */
  landed(a: Actor): void;
}

/** a mascot waiting in the lava starts to slide out of it */
export function beginOoze(a: Actor): void {
  a.mode = 'ooze';
  a.t = 0;
  a.y = a.lavaY;
  a.vy = 40;
}

/** pulled out of the lava by its own weight: it slides out slowly, then faster, trailing a neck of lava, until its body is clear */
export function stepOoze(a: Actor, c: FallCtx): Look {
  a.vy += OOZE_ACCEL * c.dt;
  a.y += a.vy * c.dt;
  // squeezed shut against the heat
  const look = newLook({ tsy: 1.12, tsx: 0.92, blink: true, neck: true });
  if (a.y - c.h >= a.lavaY + c.cell) {
    // out, and hanging from the neck
    a.mode = 'hang';
    a.t = 0;
    a.vy = 0;
    a.fall.hangY = a.y;
  }
  return look;
}

/** hangs from its neck of lava: wriggling, bobbing, then a peek down before it lets go */
export function stepHang(a: Actor, c: FallCtx): Look {
  const hang = hangLook(a.t, c.gentle);
  a.y = a.fall.hangY + hang.dy;
  a.leg = hang.leg;
  const look = newLook({ tilt: hang.tilt, tsx: hang.tsx, tsy: hang.tsy, neck: true });
  if (a.t >= hangSeconds(c.gentle)) {
    // the neck pinches off; its last two cells fall on as a droplet
    a.mode = 'fall';
    a.t = 0;
    a.vy = 0;
    a.fall.droplet = pinchDroplet(a.y - c.h - 2 * c.cell);
    a.sy = LET_GO_SY;
    a.sx = 2 - LET_GO_SY;
  }
  return look;
}

/** falls, stretched by its speed with the eyes open until the last moment, until it hits the headline */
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
    // the frame's easing would pull the squash back toward the fall's stretch; pin it so it holds through the hit-stop
    look.pin = squashed;
    c.landed(a);
  }
  return look;
}

/** the hit of landing: eyes screwed shut, a rebound off the headline, and a lighter second squash */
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
    // Clawd shakes off the landing and hops straight down to his spot on the second line; Pi rides his head first
    if (pi) a.mode = 'caught';
    else startHop(a, a.home, CLAWD_HOME_HOP_S, CLAWD_HOME_HOP_PX, 'home', c.w);
  } else if (!pi) look.pin = clawdLandSquash(a.t);
  return look;
}

/** seeing stars, wobbling, eyes shut, then panic */
export function stepDizzy(a: Actor): Look {
  const look = newLook({ blink: true, tilt: dizzyTilt(a.t) });
  if (a.t > DIZZY_S) {
    a.mode = 'panic';
    a.t = 0;
    a.panicFrom = a.x;
  }
  return look;
}

/** rides on Clawd's head for a moment, then hops down onto the name */
export function stepCaught(a: Actor, c: Pick<FallCtx, 'landY' | 'w'>): Look {
  a.y = c.landY;
  if (a.t > CAUGHT_S) startHop(a, a.home, 0.34, 30, 'idle', c.w);
  return newLook();
}
