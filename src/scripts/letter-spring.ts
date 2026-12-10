export interface Spring {
  rot: number;
  vr: number;
  tr: number;
  dy: number;
  vdy: number;
  tdy: number;
  fixing: boolean;
  q: number;
  vq: number;
  b: number;
  vb: number;
  tb: number;
}

const STIFFNESS = 230;
const DAMPING = 7;
const DAMPING_FIXING = 10;

export const JELLY = 0.25;
const DEFORM_STIFFNESS = 1400;
const DEFORM_DAMPING = 13 + (1 - JELLY) * 34;
export const LANDING_SQUASH = 0.22 * JELLY;
const STRAIN_BEND = 0.18 * JELLY;
const RELEASE_KICK = 16 * JELLY;
const RELEASE_SQUASH = -0.12 * JELLY;
export const RELEASE_POP = 0.15 * JELLY;
const DIP_PX = 6;
const DIP_SPEED = 200;

export function newSpring(): Spring {
  return { rot: 0, vr: 0, tr: 0, dy: 0, vdy: 0, tdy: 0, fixing: false, q: 0, vq: 0, b: 0, vb: 0, tb: 0 };
}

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

export function isDeformed(s: Spring): boolean {
  return Math.abs(s.q) > 0.004 || Math.abs(s.vq) > 0.05 || Math.abs(s.b) > 0.004 || Math.abs(s.vb) > 0.05 || s.tb !== 0;
}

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

export interface Knock {
  tr: number;
  tdy: number;
  vr: number;
  vdy: number;
}

export function knock(s: Spring, k: Knock): void {
  s.fixing = false;
  s.tr = k.tr;
  s.tdy = k.tdy;
  s.vr += k.vr;
  s.vdy += k.vdy;
}

export function dip(s: Spring): void {
  s.dy = DIP_PX;
  s.vdy = DIP_SPEED;
}

export function straighten(s: Spring): void {
  s.fixing = true;
  s.tr = 0;
  s.tdy = 0;
  s.vr += (s.rot > 0 ? -1 : 1) * 2.5;
}

export function leanOf(s: Spring): 1 | -1 {
  return s.tr >= 0 ? 1 : -1;
}

export function squash(s: Spring, amount: number): void {
  s.q = amount;
  s.vq = 0;
}

export function strain(s: Spring, progress: number): void {
  s.tb = leanOf(s) * STRAIN_BEND * progress;
}

export function release(s: Spring): void {
  s.vb += -leanOf(s) * RELEASE_KICK;
  s.tb = 0;
  s.q = RELEASE_SQUASH;
  s.vq = 0;
}

export function deformMatrix(s: Spring): [number, number, number, number] {
  return [1 + s.q * 0.6, 0, -s.b, 1 - s.q];
}
