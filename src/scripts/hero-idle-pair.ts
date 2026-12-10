import type { Actor } from './hero-actor';
import { startHop } from './hero-hop';
import type { Letter } from './hero-headline';
import type { Look } from './hero-look';

interface Mood {
  nextGlance: number;
  glanceFrom: number;
  glanceUntil: number;
  prevOther: string;
  watchFrom: number;
  watchUntil: number;
}

export interface PairIdle {
  wander(a: Actor, back: boolean): boolean;
  layer(a: Actor, look: Look, now: number): void;
}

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
    const cm = moodOf(clawd, now);
    if (a === clawd && now >= cm.nextGlance) {
      cm.nextGlance = now + 7000 + Math.random() * 8000;
      for (const x of [clawd, pi]) {
        const mm = moodOf(x, now);
        mm.glanceFrom = now + (x === pi ? 250 : 0);
        mm.glanceUntil = mm.glanceFrom + 1400;
      }
      if (Math.random() < 0.5) pi.reactIn = 1.6;
    }
    if (now >= m.glanceFrom && now < m.glanceUntil) {
      look.tilt += towards * Math.sin(((now - m.glanceFrom) / (m.glanceUntil - m.glanceFrom)) * Math.PI) * 6;
    }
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
