// The weight of a landing: the hit-stop that freezes the show for a beat, the shake that follows it (and the controller
// that applies it to the page), and the ripple that carries the knock outward along the headline one letter at a time.
import type { Actor } from './hero-actor';
import { dip, knock } from './letter-spring';

/** Clawd's landing freezes the show this long; Pi landing on his head, less */
export const HIT_STOP_CLAWD_MS = 70;
export const HIT_STOP_PI_MS = 40;

export interface HitStop {
  /** freezes the show for ms from now */
  freeze(now: number, ms: number): void;
  /** the time that really passes in a frame: none while frozen, else rawDt */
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

/** how far the headline and canvas are shoved sideways and down, ageMs after the shake began; null once it is over */
export function shakeOffset(ageMs: number, rand: () => number): { x: number; y: number } | null {
  if (ageMs >= SHAKE_MS) return null;
  const amp = SHAKE_PX * (1 - Math.max(0, ageMs) / SHAKE_MS);
  return { x: (rand() * 2 - 1) * amp, y: (rand() * 2 - 1) * amp };
}

export interface Shake {
  /** the shake begins at this time (it may be in the future, to follow a hit-stop) */
  start(at: number): void;
  /** moves the headline and canvas for this frame, and puts them back once the shake is over */
  update(now: number): void;
  /** puts them back at once */
  clear(): void;
}

/** shakes the headline and its canvas together; they are left untransformed whenever it is not shaking */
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

/** the knock reaches each letter this much later than the one before it */
const RIPPLE_S = 0.04;
/** the nearest letters dip this long before they are knocked, and are knocked harder */
const DIP_LEAD_S = 0.05;
const NEAR_BOOST = 1.25;

export interface RippleStep {
  /** seconds from the landing until the letter dips (null: it does not dip first) */
  dipAt: number | null;
  /** seconds until it is knocked, and by how much more than its share */
  knockAt: number;
  boost: number;
}

/** when the knock reaches a letter that is distance letters from where the mascot landed */
export function rippleStep(distance: number): RippleStep {
  const at = RIPPLE_S * distance;
  if (distance > 1) return { dipAt: null, knockAt: at, boost: 1 };
  return { dipAt: at, knockAt: at + DIP_LEAD_S, boost: NEAR_BOOST };
}

export interface Schedule {
  /** runs fn after s seconds of show time (at once when s is 0 or less) */
  after(s: number, fn: () => void): void;
  /** moves show time on by dt and runs whatever has come due */
  advance(dt: number): void;
}

/** a clock of show time, which stands still while the show is frozen, so the ripple freezes with it */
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

/** the landing knocks its whole line crooked, the nearest letters the most; they are what the mascot then has to fix */
export function knockLine(a: Actor, schedule: Schedule, rand: () => number): void {
  const at = a.letters.indexOf(a.landing);
  // the knock reaches both ends of the line, fading with distance as a two-letter reach used to
  const reach = Math.max(2, at, a.letters.length - 1 - at);
  a.queue = [...a.letters];
  a.letters.forEach((l, j) => {
    const distance = Math.abs(j - at);
    const amp = Math.max(0.35, 1 - distance / (reach + 1));
    const sign = rand() < 0.5 ? -1 : 1;
    // the knock travels outward, the nearest letters dipping first
    const step = rippleStep(distance);
    if (step.dipAt !== null) schedule.after(step.dipAt, () => dip(l));
    schedule.after(step.knockAt, () => knock(l, Math.min(1, amp * step.boost), sign, rand));
  });
}
