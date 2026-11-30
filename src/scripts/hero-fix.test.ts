import { describe, expect, it } from 'vitest';
import {
  PROUD_S,
  dwellSeconds,
  fixScale,
  hopSeconds,
  panicLook,
  panicX,
  proudLook,
  pushLook,
  pushSeconds,
  sweepRange,
} from './hero-fix';
import type { Letter } from './hero-headline';

const at = (x: number, w = 20) => ({ x, w }) as Letter;

describe('fix timing', () => {
  it('runs 1.25x as quick at the first letter and 0.75x at the last', () => {
    expect(fixScale(0, 5)).toBeCloseTo(1.25, 6);
    expect(fixScale(4, 5)).toBeCloseTo(0.75, 6);
    expect(fixScale(2, 5)).toBeCloseTo(1, 6);
  });

  it('takes the first scale for a lone letter', () => {
    expect(fixScale(0, 1)).toBeCloseTo(1.25, 6);
  });

  it('scales the hop, the shove and the pause from their base times', () => {
    expect(hopSeconds(2, 5)).toBeCloseTo(0.2, 6);
    expect(pushSeconds(2, 5)).toBeCloseTo(0.14, 6);
    expect(dwellSeconds(2, 5)).toBeCloseTo(0.06, 6);
    expect(hopSeconds(0, 5)).toBeGreaterThan(hopSeconds(4, 5));
  });
});

describe('panic', () => {
  const line = [at(100), at(150), at(200), at(250)];
  it('runs a little past the crooked letters but never off the line', () => {
    const range = sweepRange(line, [line[1], line[2]], 40);
    expect(range.lo).toBe(110);
    expect(range.hi).toBe(200 + 20 - 40 + 40);
    expect(sweepRange(line, [line[0]], 40).lo).toBe(100);
  });

  it('eases in from where it stood, then follows the sweep', () => {
    const range = { lo: 100, hi: 300 };
    expect(panicX(0, 50, range)).toBeCloseTo(50, 6);
    const later = panicX(2, 50, range);
    expect(later).toBeGreaterThanOrEqual(100 - 1);
    expect(later).toBeLessThanOrEqual(300 + 1);
  });

  it('scurries: legs alternate and it hops', () => {
    expect(panicLook(0).leg).toBe(0);
    expect(panicLook(0.07).leg).toBe(1);
    expect(panicLook(0.05).lift).toBeGreaterThan(0);
  });
});

describe('shove and pride', () => {
  it('leans against the letter, and holds it bent more as the shove goes on', () => {
    expect(pushLook(0, 0.14, 1).tilt).toBeLessThan(0);
    expect(pushLook(0, 0.14, -1).tilt).toBeGreaterThan(0);
    expect(pushLook(0, 0.14, 1).progress).toBe(0);
    expect(pushLook(0.14, 0.14, 1).progress).toBe(1);
    expect(pushLook(0.07, 0.14, 1).progress).toBeCloseTo(0.5, 6);
  });

  it('strains only a little, at the jelly strength', () => {
    const look = pushLook(0.05, 0.14, 1);
    expect(look.tsx).toBeCloseTo(0.975, 6);
    expect(look.tsy).toBeCloseTo(1.03, 6);
    expect(Math.abs(look.jitter)).toBeCloseTo(0.25, 6);
  });

  it('bobs twice in the time it is proud for', () => {
    expect(PROUD_S).toBeCloseTo(0.4, 6);
    expect(proudLook(0.1).lift).toBeCloseTo(10, 6);
    expect(proudLook(0.3).lift).toBeCloseTo(10, 6);
    expect(proudLook(0.2).lift).toBeCloseTo(0, 6);
    expect(proudLook(0.01).tsy).toBeLessThan(1);
    expect(proudLook(0.1).tsy).toBeGreaterThan(1);
  });
});
