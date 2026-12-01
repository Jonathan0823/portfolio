// One letter of the headline as damped springs: its turn and lift, so a knock wobbles back by itself, and its squash and
// bend, so a letter that is stood on or shoved gives like jelly.

export interface Spring {
  rot: number;
  vr: number;
  /** where the turn comes to rest: 0 is straight */
  tr: number;
  dy: number;
  vdy: number;
  tdy: number;
  /** being straightened: the spring is damped harder so it settles without wobbling about */
  fixing: boolean;
  /** squash (0 is rest, above 0 flattens and widens) and how fast it is changing */
  q: number;
  vq: number;
  /** bend (0 is straight, the sign is which way the top leans over its base), how fast it is changing, and where it is held */
  b: number;
  vb: number;
  tb: number;
}

const STIFFNESS = 230;
const DAMPING = 7;
const DAMPING_FIXING = 10;

/** how much of the full jelly the letters give: every squash and bend below is this fraction of its full size */
export const JELLY = 0.25;
const DEFORM_STIFFNESS = 1400;
/** 13 at full jelly, more the gentler it is; a letter overshoots once or twice and is still */
const DEFORM_DAMPING = 13 + (1 - JELLY) * 34;
/** how far a letter squashes under a mascot's landing */
export const LANDING_SQUASH = 0.22 * JELLY;
/** how far the top of a letter is held bent over while a mascot shoves it */
const STRAIN_BEND = 0.18 * JELLY;
/** the speed it whips back with once let go, and the squash it springs through */
const RELEASE_KICK = 16 * JELLY;
const RELEASE_SQUASH = -0.12 * JELLY;
/** the mascot's own stretch as it lets go, as a fraction of its height */
export const RELEASE_POP = 0.15 * JELLY;
/** the dip a nearby letter takes just before a knock reaches it */
const DIP_PX = 6;
const DIP_SPEED = 200;

export function newSpring(): Spring {
  return { rot: 0, vr: 0, tr: 0, dy: 0, vdy: 0, tdy: 0, fixing: false, q: 0, vq: 0, b: 0, vb: 0, tb: 0 };
}

/** advances the springs by dt seconds, in two half steps so a slow frame stays stable */
export function stepSpring(s: Spring, dt: number): void {
  const c = s.fixing ? DAMPING_FIXING : DAMPING;
  const h = dt / 2;
  for (let i = 0; i < 2; i++) {
    s.vr += (-STIFFNESS * (s.rot - s.tr) - c * s.vr) * h;
    s.rot += s.vr * h;
    s.vdy += (-STIFFNESS * (s.dy - s.tdy) - (c + 2) * s.vdy) * h;
    s.dy += s.vdy * h;
    s.vq += (-DEFORM_STIFFNESS * s.q - DEFORM_DAMPING * s.vq) * h;
    s.q += s.vq * h;
    s.vb += (-DEFORM_STIFFNESS * (s.b - s.tb) - DEFORM_DAMPING * s.vb) * h;
    s.b += s.vb * h;
  }
}

/** true while it is squashed or bent, or still on its way to be */
export function isDeformed(s: Spring): boolean {
  return Math.abs(s.q) > 0.004 || Math.abs(s.vq) > 0.05 || Math.abs(s.b) > 0.004 || Math.abs(s.vb) > 0.05 || s.tb !== 0;
}

/** true while it is bent, or still on its way to be */
export function isMoving(s: Spring): boolean {
  return (
    Math.abs(s.rot) > 0.003 ||
    Math.abs(s.vr) > 0.03 ||
    Math.abs(s.dy) > 0.2 ||
    s.tr !== 0 ||
    s.tdy !== 0 ||
    isDeformed(s)
  );
}

/** how a knock leaves a letter: the crooked rest it is sent to (turn and lift) and the shove that sends it there */
export interface Knock {
  tr: number;
  tdy: number;
  vr: number;
  vdy: number;
}

/** knocks it crooked: it springs toward the rest k gives it */
export function knock(s: Spring, k: Knock): void {
  s.fixing = false;
  s.tr = k.tr;
  s.tdy = k.tdy;
  s.vr += k.vr;
  s.vdy += k.vdy;
}

/** a quick dip, the letter pushed down just before the knock reaches it */
export function dip(s: Spring): void {
  s.dy = DIP_PX;
  s.vdy = DIP_SPEED;
}

/** a nudge straight: it is told to rest at 0 and given a push the way it was leaning */
export function straighten(s: Spring): void {
  s.fixing = true;
  s.tr = 0;
  s.tdy = 0;
  s.vr += (s.rot > 0 ? -1 : 1) * 2.5;
}

/** the way a crooked letter leans: 1 to the right, -1 to the left */
export function leanOf(s: Spring): 1 | -1 {
  return s.tr >= 0 ? 1 : -1;
}

/** squashes it flat under a weight; it springs back by itself */
export function squash(s: Spring, amount: number): void {
  s.q = amount;
  s.vq = 0;
}

/** holds its top bent over against its lean, by progress (0 to 1) of the full strain */
export function strain(s: Spring, progress: number): void {
  s.tb = leanOf(s) * STRAIN_BEND * progress;
}

/** lets go of a strained letter: it whips back through straight, squashing a little, and wobbles to rest */
export function release(s: Spring): void {
  s.vb += -leanOf(s) * RELEASE_KICK;
  s.tb = 0;
  s.q = RELEASE_SQUASH;
  s.vq = 0;
}

/** the 2D transform (a, b, c, d) that skews and squashes a letter about its base: squashed wider and shorter, bent sideways */
export function deformMatrix(s: Spring): [number, number, number, number] {
  return [1 + s.q * 0.6, 0, -s.b, 1 - s.q];
}
