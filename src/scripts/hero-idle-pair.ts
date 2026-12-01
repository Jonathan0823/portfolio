// The two mascots' life together once the intro is over, on top of each one's own breathing and blinking (stepIdle):
// Pi wanders too, Clawd scuttles sideways like a crab, they glance at each other and react to each other's hops, and now
// and then Pi hops onto Clawd's head, sits a while, and hops home.
import type { Actor } from './hero-actor';
import { bob } from './hero-actor';
import { startHop } from './hero-hop';
import type { Letter } from './hero-headline';
import type { Look } from './hero-look';

interface Mood {
  nextGlance: number;
  glanceFrom: number;
  glanceUntil: number;
  prevOther: string;
  tiltIn: number;
  tiltUntil: number;
  tiltFrom: number;
  /** Pi: asked to hop onto Clawd's head, and sitting there with this long left */
  perching: boolean;
  sitLeft: number;
  nextPerch: number;
}
const moods = new WeakMap<Actor, Mood>();
const moodOf = (a: Actor, now: number): Mood => {
  let m = moods.get(a);
  if (!m) {
    m = {
      nextGlance: now + 5000 + Math.random() * 5000,
      glanceFrom: 0,
      glanceUntil: 0,
      prevOther: 'idle',
      tiltIn: 0,
      tiltUntil: 0,
      tiltFrom: 0,
      perching: false,
      sitLeft: 0,
      nextPerch: now + 9000 + Math.random() * 6000,
    };
    moods.set(a, m);
  }
  return m;
};

export interface PairIdle {
  /** is Pi sitting on Clawd's head (or on its way there) */
  sitting(): boolean;
  /** the wander the idle stepper calls, for both mascots */
  wander(a: Actor, back: boolean): boolean;
  /** extra life on top of stepIdle's look for this mascot */
  layer(a: Actor, look: Look, now: number, dt: number): void;
}

/** spots: the letters they may stand on; unit: pixels per half cell */
export function createPairIdle(clawd: Actor, pi: Actor, spots: Letter[], unit: number): PairIdle {
  const widthOf = (a: Actor) => a.sprite.width * unit;
  const other = (a: Actor) => (a === clawd ? pi : clawd);
  const mid = (l: Letter) => l.x + l.w / 2;
  const sitting = () => moods.get(pi)?.perching ?? false;

  const wander = (a: Actor, back: boolean): boolean => {
    const w = widthOf(a);
    // Clawd scuttles: low, long, quick; everything else hops as it always did
    const scuttle = a === clawd;
    const go = (to: Letter) => {
      const dist = Math.abs(mid(to) - (a.x + w / 2));
      if (scuttle) startHop(a, to, 0.28 + dist / 420, 4, 'idle', w);
      else startHop(a, to, 0.3, 22, 'idle', w);
    };
    if (back) {
      go(a.home);
      return true;
    }
    const o = other(a);
    const sep = (widthOf(a) + widthOf(o)) / 2 + 4;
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
    // a crab prefers the far one: a proper scuttle
    const pick = scuttle
      ? options.reduce((b, l) => (Math.abs(mid(l) - mid(a.home)) > Math.abs(mid(b) - mid(a.home)) ? l : b))
      : options[Math.floor(Math.random() * options.length)];
    go(pick);
    return true;
  };

  const layer = (a: Actor, look: Look, now: number, dt: number) => {
    const m = moodOf(a, now);
    const o = other(a);
    const towards = o.x > a.x ? 1 : -1;
    {
      // both glance at each other together now and then: the tilt is a turn of the head toward the other
      const gm = moodOf(clawd, now);
      if (a === clawd && now >= gm.nextGlance) {
        gm.nextGlance = now + 7000 + Math.random() * 8000;
        for (const x of [clawd, pi]) {
          const mm = moodOf(x, now);
          mm.glanceFrom = now + (x === pi ? 250 : 0);
          mm.glanceUntil = mm.glanceFrom + 1400;
        }
        // and Pi answers with a little bob, sometimes
        if (Math.random() < 0.5) pi.reactIn = 1.6;
      }
      if (now >= m.glanceFrom && now < m.glanceUntil) {
        const p = (now - m.glanceFrom) / (m.glanceUntil - m.glanceFrom);
        look.tilt += towards * Math.sin(p * Math.PI) * 6;
      }
      // when the other sets off on a hop, this one turns to watch, and now and then hops in place after it
      if (o.mode === 'hop' && m.prevOther !== 'hop' && !m.perching) {
        m.tiltFrom = now;
        m.tiltUntil = now + 900;
        if (Math.random() < 0.35 && a.bobs === 0) a.reactIn = 0.5;
      }
      m.prevOther = o.mode;
      if (now < m.tiltUntil) look.tilt += towards * Math.sin(((now - m.tiltFrom) / 900) * Math.PI) * 5;
    }
    if (a === clawd && a.shuffled) look.tilt *= 0.4;
    if (a === pi) {
      if (m.perching) {
        // on his head: rides him, then hops home
        a.x = clawd.x + (widthOf(clawd) - widthOf(pi)) / 2;
        a.y = clawd.y - clawd.sprite.height * unit * clawd.sy - clawd.lift;
        m.sitLeft -= dt;
        look.tilt = look.tilt * 0.3 + Math.sin(now / 900) * 2;
        if (m.sitLeft <= 0) {
          m.perching = false;
          m.nextPerch = now + 14000 + Math.random() * 10000;
          startHop(a, a.home, 0.34, 26, 'idle', widthOf(a));
          a.shuffled = false;
        }
      } else if (
        now >= m.nextPerch &&
        a.mode === 'idle' &&
        clawd.mode === 'idle' &&
        !a.shuffled &&
        !clawd.shuffled &&
        a.bobs === 0 &&
        clawd.bobs === 0
      ) {
        const head = {
          x: clawd.x,
          w: widthOf(clawd),
          top: clawd.y - clawd.sprite.height * unit - clawd.lift,
        } as Letter;
        startHop(a, head, 0.42, 30, 'idle', widthOf(a));
        m.perching = true;
        m.sitLeft = 3.5 + Math.random() * 2.5;
        bob(clawd, 1, 3);
      }
    }
  };

  // if a blast or poke takes Pi off the head, the perch is forgotten
  const guard = (a: Actor, look: Look, now: number, dt: number) => {
    const m = moodOf(pi, now);
    if (m.perching && pi.mode !== 'idle' && pi.mode !== 'hop') m.perching = false;
    layer(a, look, now, dt);
  };
  return { sitting, wander, layer: guard };
}
