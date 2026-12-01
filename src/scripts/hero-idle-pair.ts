// The two mascots' life together once the intro is over, on top of each one's own breathing and blinking (stepIdle):
// both wander now and then, they glance at each other, and one turns to watch, sometimes hopping after, when the other hops.
import type { Actor } from './hero-actor';
import { startHop } from './hero-hop';
import type { Letter } from './hero-headline';
import type { Look } from './hero-look';

interface Mood {
  nextGlance: number;
  glanceFrom: number;
  glanceUntil: number;
  /** the other's mode last frame, to see a hop begin */
  prevOther: string;
  watchFrom: number;
  watchUntil: number;
}

export interface PairIdle {
  /** the wander the idle stepper calls, for both mascots */
  wander(a: Actor, back: boolean): boolean;
  /** extra life on top of stepIdle's look for this mascot */
  layer(a: Actor, look: Look, now: number): void;
}

/** spots: the letters they may stand on; unit: pixels per half cell */
export function createPairIdle(clawd: Actor, pi: Actor, spots: Letter[], unit: number): PairIdle {
  const moods = new Map<Actor, Mood>();
  const moodOf = (a: Actor, now: number): Mood => {
    let m = moods.get(a);
    if (!m) {
      m = {
        nextGlance: now + 5000 + Math.random() * 5000,
        glanceFrom: 0,
        glanceUntil: 0,
        prevOther: 'idle',
        watchFrom: 0,
        watchUntil: 0,
      };
      moods.set(a, m);
    }
    return m;
  };
  const widthOf = (a: Actor) => a.sprite.width * unit;
  const other = (a: Actor) => (a === clawd ? pi : clawd);
  const mid = (l: Letter) => l.x + l.w / 2;

  const wander = (a: Actor, back: boolean): boolean => {
    const w = widthOf(a);
    if (back) {
      startHop(a, a.home, 0.3, 22, 'idle', w);
      return true;
    }
    // a nearby letter, clear of the other mascot both where it is and where it lives
    const o = other(a);
    const sep = (w + widthOf(o)) / 2 + 4;
    const oAt = o.mode === 'hop' ? o.hop.x1 + widthOf(o) / 2 : o.x + widthOf(o) / 2;
    const range = a === clawd ? 150 : 190;
    const options = spots.filter(
      (l) =>
        l !== a.at &&
        l !== a.home &&
        Math.abs(mid(l) - mid(a.home)) < range &&
        Math.abs(mid(l) - oAt) >= sep &&
        Math.abs(mid(l) - mid(o.home)) >= sep,
    );
    if (!options.length) return false;
    startHop(a, options[Math.floor(Math.random() * options.length)], 0.3, 22, 'idle', w);
    return true;
  };

  const layer = (a: Actor, look: Look, now: number) => {
    const m = moodOf(a, now);
    const o = other(a);
    const towards = o.x > a.x ? 1 : -1;
    // now and then both glance at each other, Pi a beat later: a turn of the head toward the other
    const cm = moodOf(clawd, now);
    if (a === clawd && now >= cm.nextGlance) {
      cm.nextGlance = now + 7000 + Math.random() * 8000;
      for (const x of [clawd, pi]) {
        const mm = moodOf(x, now);
        mm.glanceFrom = now + (x === pi ? 250 : 0);
        mm.glanceUntil = mm.glanceFrom + 1400;
      }
      // and Pi answers with a little bob, sometimes
      if (Math.random() < 0.5) pi.reactIn = 1.6;
    }
    if (now >= m.glanceFrom && now < m.glanceUntil) {
      look.tilt += towards * Math.sin(((now - m.glanceFrom) / (m.glanceUntil - m.glanceFrom)) * Math.PI) * 6;
    }
    // when the other sets off on a hop, this one turns to watch, and now and then hops in place after it
    if (o.mode === 'hop' && m.prevOther !== 'hop') {
      m.watchFrom = now;
      m.watchUntil = now + 900;
      if (Math.random() < 0.35 && a.bobs === 0) a.reactIn = 0.5;
    }
    m.prevOther = o.mode;
    if (now < m.watchUntil) look.tilt += towards * Math.sin(((now - m.watchFrom) / 900) * Math.PI) * 5;
  };

  return { wander, layer };
}
