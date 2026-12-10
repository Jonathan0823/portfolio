import { bob, type Actor } from './hero-actor';
import { BLAST_MIN_MS, chargeOf, launch, throwOf } from './hero-blast';
import type { Sparks } from './hero-sparks';

const STREAK_MS = 900;

export interface PokeStage {
  actors: Actor[];
  sizeOf(a: Actor): { w: number; h: number };
  effects: Sparks;
  introDone(): boolean;
}

const throwable = (a: Actor) => a.mode === 'idle' || (a.mode === 'hop' && a.then !== 'fix');

export function pokeHandlers(s: PokeStage) {
  let streak = 0;
  let lastPress = 0;
  return {
    press(x: number, y: number) {
      for (const a of s.actors) {
        const { w, h } = s.sizeOf(a);
        if (a.mode !== 'idle' || x < a.x - 6 || x > a.x + w + 6 || y < a.y - h - 6 || y > a.y + 6) continue;
        const t = performance.now();
        streak = t - lastPress < STREAK_MS ? Math.min(3, streak + 1) : 1;
        lastPress = t;
        bob(a, 1, 18 + 9 * streak);
        s.effects.burst(a.x + w / 2, a.y, 2 + streak, t);
        const other = s.actors.find((o) => o !== a && o.mode === 'idle');
        if (other) other.reactIn = 0.15;
        return;
      }
    },
    release(x: number, y: number, held: number) {
      if (held < BLAST_MIN_MS || !s.introDone()) return;
      const now = performance.now();
      const charge = chargeOf(held);
      s.effects.blast(x, y, charge, now);
      for (const a of s.actors) {
        if (!throwable(a)) continue;
        const { w, h } = s.sizeOf(a);
        launch(a, throwOf({ x, y }, { x: a.x + w / 2, y: a.y - h / 2 }, charge, Math.random));
      }
    },
  };
}
