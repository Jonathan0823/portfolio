import { describe, expect, it } from 'vitest';
import type { Letter } from './hero-headline';
import { headroom, middleLetter, perches, pickHomes } from './hero-perch';

/** a letter w px wide at x whose ink runs from top to bottom */
const L = (ch: string, x: number, top: number, bottom: number, w = 40) => ({ ch, x, w, top, bottom }) as Letter;

describe('middleLetter', () => {
  it('takes the middle letter, leaving punctuation out', () => {
    const hi = [
      L('H', 0, 0, 100),
      L('i', 40, 0, 100),
      L(',', 80, 80, 110),
      L('I', 100, 0, 100),
      L('’', 140, 0, 30),
      L('m', 160, 30, 100),
    ];
    expect(middleLetter(hi).ch).toBe('I');
    expect(middleLetter('Eguin'.split('').map((c, i) => L(c, i * 40, 0, 100))).ch).toBe('u');
  });
});

describe('headroom', () => {
  it('measures up to the lowest ink above the span, descenders included', () => {
    const above = [L('E', 0, 0, 100), L('g', 40, 30, 130)];
    expect(headroom(L('n', 40, 170, 230), above, 20)).toBe(40);
    expect(headroom(L('n', 300, 170, 230), above, 20)).toBe(Infinity);
  });
});

describe('perches', () => {
  // "Eguin" over "Jonathan": the J is a capital right under the E; the end of the second line has open sky
  const above = 'Eguin'.split('').map((c, i) => L(c, i * 40, c === 'E' ? 0 : 30, c === 'g' ? 130 : 100));
  const line = 'Jonathan'.split('').map((c, i) => L(c, i * 40, c === 'J' || c === 't' || c === 'h' ? 110 : 140, 230));

  it('never picks a letter with no room above it, and prefers open sky with flat tops', () => {
    const spots = perches(line, above, 40, 30, 80);
    expect(spots[0].ch).toBe('a');
    expect(spots[0].x).toBe(240);
    expect(spots.map((l) => l.ch)).not.toContain('J');
  });

  it('keeps Pi far enough from Clawd', () => {
    const spots = perches(line, above, 40, 30, 80);
    const { clawd, pi } = pickHomes(spots, 40, 40);
    expect(Math.abs(pi.x - clawd.x)).toBeGreaterThanOrEqual(40);
  });
});
