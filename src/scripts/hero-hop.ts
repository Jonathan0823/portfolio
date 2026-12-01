// The hop of a mascot from one letter to another, and the idle step off its place and back.
import type { Actor, Then } from './hero-actor';
import type { Letter } from './hero-headline';
import { LANDING_SQUASH, squash } from './letter-spring';
import { newLook, type Look } from './hero-look';

const smooth = (p: number) => p * p * (3 - 2 * p);

/** starts a hop of dur seconds, h px high, onto letter to; w is the mascot's width in px */
export function startHop(a: Actor, to: Letter, dur: number, h: number, then: Then, w: number): void {
  a.mode = 'hop';
  a.t = 0;
  a.then = then;
  a.hop = { x0: a.x, y0: a.y, x1: to.x + to.w / 2 - w / 2, y1: to.top, dur, h };
  a.at = to;
}

/** the idle step off its place and back, among the given letters but never onto a taken one; unit is pixels per half cell */
export function makeWander(line: Letter[], unit: number, taken: Letter[] = []): (a: Actor, back: boolean) => boolean {
  return (a, back) => {
    const w = a.sprite.width * unit;
    if (back) {
      startHop(a, a.home, 0.3, 22, 'idle', w);
      return true;
    }
    const near = [a.home, ...line].filter((l) => l !== a.at && Math.abs(l.x - a.home.x) < 130 && !taken.includes(l));
    if (a.name !== 'clawd' || !near.length) return false;
    startHop(a, near[0], 0.3, 22, 'idle', w);
    return true;
  };
}

/** crouch, stretch in the air, land; on landing it starts shoving the letter, or goes idle where it came down */
export function stepHop(a: Actor, rand: () => number): Look {
  const p = Math.min(1, a.t / a.hop.dur);
  const e = smooth(p);
  a.x = a.hop.x0 + (a.hop.x1 - a.hop.x0) * e;
  a.y = a.hop.y0 + (a.hop.y1 - a.hop.y0) * e;
  a.leg = Math.floor(a.t / 0.06) % 2 ? 1 : 0;
  const [tsx, tsy] = p < 0.12 ? [1.08, 0.88] : p < 0.85 ? [0.94, 1.1] : [1, 1];
  const look = newLook({
    lift: Math.sin(p * Math.PI) * a.hop.h,
    tilt: (a.hop.x1 - a.hop.x0 > 0 ? 1 : -1) * Math.sin(p * Math.PI) * 5,
    tsx,
    tsy,
  });
  if (p >= 1) {
    a.sx = 1.18;
    a.sy = 0.84;
    if (a.then === 'fix') {
      // lands on the letter: it squashes under his weight, and he starts to shove it straight
      squash(a.queue[a.next], LANDING_SQUASH);
      a.mode = 'push';
    } else {
      a.mode = 'idle';
      a.evIn = 1.4 + rand() * 1.2;
      a.blinkIn = 1.5 + rand() * 1.5;
      if (a.then === 'home') a.shuffled = false;
    }
    a.t = 0;
  }
  return look;
}
