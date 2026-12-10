import type { Actor } from './hero-actor';
import { dip, knock, type Knock } from './letter-spring';

export const HIT_STOP_CLAWD_MS = 70;
export const HIT_STOP_PI_MS = 40;

export interface HitStop {
  freeze(now: number, ms: number): void;
  step(now: number, rawDt: number): number;
}

export function createHitStop(): HitStop {
  let until = 0;
  return {
    freeze: (now, ms) => {
      until = now + ms;
    },
    step: (now, rawDt) => (now < until ? 0 : rawDt),
  };
}

const SHAKE_MS = 160;
const SHAKE_PX = 3;

export function shakeOffset(ageMs: number, rand: () => number): { x: number; y: number } | null {
  if (ageMs >= SHAKE_MS) return null;
  const amp = SHAKE_PX * (1 - Math.max(0, ageMs) / SHAKE_MS);
  return { x: (rand() * 2 - 1) * amp, y: (rand() * 2 - 1) * amp };
}

export interface Shake {
  start(at: number): void;
  update(now: number): void;
  clear(): void;
}

export function createShake(
  h1: { style: { transform: string } },
  canvas: { style: { transform: string } },
  rand: () => number = Math.random,
): Shake {
  let began: number | null = null;
  const set = (offset: { x: number; y: number } | null) => {
    const t = offset ? `translate(${offset.x}px, ${offset.y}px)` : '';
    h1.style.transform = t;
    canvas.style.transform = t;
  };
  return {
    start: (at) => {
      began = at;
    },
    update(now) {
      if (began === null) return;
      const offset = shakeOffset(now - began, rand);
      if (!offset) {
        set(null);
        began = null;
      } else if (now >= began) set(offset);
    },
    clear() {
      began = null;
      set(null);
    },
  };
}

const RIPPLE_S = 0.04;
const DIP_LEAD_S = 0.05;

export interface RippleStep {
  dipAt: number | null;
  knockAt: number;
}

export function rippleStep(distance: number): RippleStep {
  const at = RIPPLE_S * distance;
  if (distance > 1) return { dipAt: null, knockAt: at };
  return { dipAt: at, knockAt: at + DIP_LEAD_S };
}

export interface Schedule {
  after(s: number, fn: () => void): void;
  advance(dt: number): void;
}

export function createSchedule(): Schedule {
  let clock = 0;
  const pending: { at: number; fn: () => void }[] = [];
  return {
    after: (s, fn) => (s <= 0 ? fn() : void pending.push({ at: clock + s, fn })),
    advance(dt) {
      clock += dt;
      for (let i = 0; i < pending.length;) {
        if (pending[i].at <= clock) pending.splice(i, 1)[0].fn();
        else i++;
      }
    },
  };
}

export function balancedLeans(n: number, rand: () => number): (1 | -1)[] {
  const leans: (1 | -1)[] = Array.from({ length: n }, (_, i) => (i % 2 ? 1 : -1));
  for (let tries = 0; tries < 50; tries++) {
    for (let i = leans.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [leans[i], leans[j]] = [leans[j], leans[i]];
    }
    if (!leans.some((s, i) => i > 1 && s === leans[i - 1] && s === leans[i - 2])) break;
  }
  return leans;
}

export function knockFor(lean: 1 | -1, rand: () => number): Knock {
  const mag = 0.05 + 0.27 * Math.pow(rand(), 1.2);
  return { tr: lean * mag, tdy: (rand() * 2 - 1) * 6, vr: lean * 16 * mag, vdy: (rand() * 2 - 1) * 120 };
}

export function knockLine(a: Actor, schedule: Schedule, rand: () => number): void {
  const at = a.letters.indexOf(a.landing);
  const leans = balancedLeans(a.letters.length, rand);
  a.queue = [...a.letters];
  a.letters.forEach((l, j) => {
    const k = knockFor(leans[j], rand);
    const step = rippleStep(Math.abs(j - at));
    if (step.dipAt !== null) schedule.after(step.dipAt, () => dip(l));
    schedule.after(step.knockAt, () => knock(l, k));
  });
}
