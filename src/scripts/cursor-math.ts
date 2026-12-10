export const FEEDBACK_CELL = 4;
export const TAP_MS = 150;
export const CHARGE_MS = 1100;
export const IMPACT_FROM = 0.35;
export const FLASH_FROM = 0.8;
export const MIN_WAVE_SPEED = 1800;
export const WAVE_REACH_S = 0.7;
export const KICK_CAP = 150;
export const CHARGE_GROWTH = 0.8;

export const SHOCKWAVE_EVENT = 'cursor-shockwave';
export interface ShockwaveDetail {
  x: number;
  y: number;
  charge: number;
  speed: number;
}

export const clampLevel = (n: number): number => Math.max(0, Math.min(5, Math.round(n)));
export const approach = (value: number, target: number, step: number): number =>
  value + Math.max(-step, Math.min(step, target - value));
export const smoothstep = (t: number): number => t * t * (3 - 2 * t);

export function chargeAt(heldMs: number): number {
  const t = Math.max(0, Math.min(1, (heldMs - TAP_MS) / CHARGE_MS));
  return 1 - (1 - t) * (1 - t);
}

export const chargeScale = (charge: number): number => 1 + CHARGE_GROWTH * charge;

export const impactRamp = (charge: number): number =>
  Math.max(0, Math.min(1, (charge - IMPACT_FROM) / (1 - IMPACT_FROM)));

export interface Impact {
  ramp: number;
  kick: number;
  rotate: number;
  shake: number;
  flash: boolean;
}

export function impactStrength(charge: number): Impact {
  const ramp = impactRamp(charge);
  return {
    ramp,
    kick: 18 * charge * ramp,
    rotate: 1.5 * ramp,
    shake: 8 * charge * ramp,
    flash: ramp > 0 && charge > FLASH_FROM,
  };
}

export function farthestCorner(x: number, y: number, width: number, height: number): number {
  return Math.max(
    Math.hypot(x, y),
    Math.hypot(width - x, y),
    Math.hypot(x, height - y),
    Math.hypot(width - x, height - y),
  );
}

export const waveSpeed = (farthest: number): number => Math.max(MIN_WAVE_SPEED, farthest / WAVE_REACH_S);

export const ringRadius = (elapsedMs: number, speed: number): number => (speed * Math.max(0, elapsedMs)) / 1000;

export const arrivalMs = (distance: number, speed: number): number => (distance / speed) * 1000;

export const kickFalloff = (distance: number, farthest: number): number =>
  Math.max(0.25, 1 - distance / (farthest * 1.1));

export const springValue = (u: number): number => Math.exp(-5 * u) * Math.cos(Math.PI * 2 * 1.25 * u);

export const POP_MS = 180;
const POP_PEAK = 1.1;
export function popScale(elapsedMs: number, from: number): number {
  const u = elapsedMs / POP_MS;
  if (u >= 1) return 1;
  return u < 0.5 ? from + (POP_PEAK - from) * smoothstep(u * 2) : POP_PEAK + (1 - POP_PEAK) * smoothstep((u - 0.5) * 2);
}

export interface ShockwaveShape {
  maxR: number;
  spokes: number;
  durationMs: number;
  thickness: number;
  spokeReach: number;
  spokeLength: number;
  full: boolean;
}

export function shockwaveShape(charge: number, strong: boolean): ShockwaveShape {
  const maxR = (10 + 16 * charge) * (strong ? 1 : 0.6);
  return {
    maxR,
    spokes: charge >= 0.99 ? 16 : charge >= 0.5 || strong ? 8 : 4,
    durationMs: 420 + 230 * charge,
    thickness: 2 + charge,
    spokeReach: maxR + 3 + 6 * charge,
    spokeLength: 3.5 + 3 * charge,
    full: charge >= 0.99,
  };
}

export const MOTE_FROM = 8;
export const moteRadius = (progress: number): number => MOTE_FROM * (1 - progress * progress);
