import type { FieldShape } from './pixel-math';
import type { HeroField } from './hero-field';
import { REDUCE_QUERY, prefersReducedMotion } from './motion';
import { whenCoverGone } from './page-cover';
import { markHeroPoured } from './hero-poured';
import { IGNITE_MS, createIgnite } from './hero-ignite';

const HERO_SEED = 1.3;
const SETTLE_MS = 150;

const ignite = createIgnite(HERO_SEED);
let igniteStart = -1;
let igniteDone = false;
let igniteResolve: () => void = () => {};
const ignited = new Promise<void>((resolve) => (igniteResolve = resolve));
let emptied = new Float32Array(0);

export function igniteElapsed(start: number, now: number): number | null {
  if (start < 0) return -1;
  return now - start >= IGNITE_MS ? null : now - start;
}

export function emptyDepth(horizonRow: number, hostRows: number): number {
  return horizonRow + hostRows * 0.22 + 14;
}

function finishIgnite(): void {
  igniteDone = true;
  ignite.end();
  markHeroPoured();
  igniteResolve();
}

export function heroLifeShape(hero: HeroField | undefined, motion: boolean, base: FieldShape): FieldShape {
  const field = hero?.field();
  if (!hero || !field || !motion) return {};
  if (igniteStart < 0 && !igniteDone) void whenCoverGone().then(() => (igniteStart = performance.now()));
  const now = performance.now();
  if (igniteDone) return {};
  const elapsed = igniteElapsed(igniteStart, now);
  if (elapsed === null) {
    finishIgnite();
    return {};
  }
  if (emptied.length !== field.columns)
    emptied = new Float32Array(field.columns).fill(-emptyDepth(field.horizonRow, field.hostRows));
  ignite.draw(hero, base, elapsed);
  return { swell: emptied };
}

export function mountHeroLife(hero: HeroField | null): Promise<void> {
  if (!hero || prefersReducedMotion()) {
    finishIgnite();
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    const reduce = window.matchMedia(REDUCE_QUERY);
    let wait = 0;
    const stop = () => {
      if (!reduce.matches) return;
      reduce.removeEventListener('change', stop);
      clearTimeout(wait);
      finishIgnite();
      resolve();
    };
    reduce.addEventListener('change', stop);
    void ignited.then(() => {
      wait = window.setTimeout(() => {
        reduce.removeEventListener('change', stop);
        resolve();
      }, SETTLE_MS);
    });
  });
}
