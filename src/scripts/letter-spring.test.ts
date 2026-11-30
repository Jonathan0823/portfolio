import { describe, expect, it } from 'vitest';
import {
  LANDING_SQUASH,
  deformMatrix,
  dip,
  isDeformed,
  isMoving,
  knock,
  leanOf,
  newSpring,
  release,
  squash,
  straighten,
  strain,
  stepSpring,
} from './letter-spring';

const run = (s: ReturnType<typeof newSpring>, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) stepSpring(s, 1 / 60);
};

describe('letter spring', () => {
  it('starts still', () => {
    expect(isMoving(newSpring())).toBe(false);
  });

  it('is knocked to a crooked rest, in the direction given and scaled by amp', () => {
    const near = newSpring();
    const far = newSpring();
    knock(near, 1, 1, () => 0.5);
    knock(far, 0.35, 1, () => 0.5);
    expect(near.tr).toBeGreaterThan(far.tr);
    expect(far.tr).toBeGreaterThan(0);
    const left = newSpring();
    knock(left, 1, -1, () => 0.5);
    expect(left.tr).toBeLessThan(0);
  });

  it('settles at its crooked rest and stays there', () => {
    const s = newSpring();
    knock(s, 1, 1, () => 0.5);
    run(s, 3);
    expect(s.rot).toBeCloseTo(s.tr, 2);
    expect(s.dy).toBeCloseTo(s.tdy, 1);
  });

  it('is straightened back to exactly upright without swinging past it for long', () => {
    const s = newSpring();
    knock(s, 1, 1, () => 0.5);
    run(s, 2);
    straighten(s);
    run(s, 2);
    expect(Math.abs(s.rot)).toBeLessThan(0.003);
    expect(Math.abs(s.dy)).toBeLessThan(0.2);
    expect(s.tr).toBe(0);
  });

  it('counts as moving while knocked or wobbling, and not once straight and still', () => {
    const s = newSpring();
    knock(s, 1, 1, () => 0.5);
    expect(isMoving(s)).toBe(true);
    straighten(s);
    run(s, 3);
    expect(isMoving(s)).toBe(false);
  });
});

/** the largest swing of a value over seconds, and how many times it crosses zero */
const trace = (s: ReturnType<typeof newSpring>, read: () => number, seconds: number) => {
  let crossings = 0;
  let prev = read();
  let peak = 0;
  for (let t = 0; t < seconds; t += 1 / 240) {
    stepSpring(s, 1 / 240);
    const v = read();
    if (Math.sign(v) !== Math.sign(prev) && Math.abs(v) > 1e-4) crossings++;
    if (Math.abs(v) > Math.abs(peak)) peak = v;
    prev = v;
  }
  return { crossings, peak };
};

describe('letter jelly', () => {
  it('starts undeformed', () => {
    expect(isDeformed(newSpring())).toBe(false);
  });

  it('squashes under a weight, overshoots only once or twice, and is still within half a second', () => {
    const s = newSpring();
    squash(s, LANDING_SQUASH);
    const { crossings, peak } = trace(s, () => s.q, 0.5);
    expect(peak).toBeGreaterThan(LANDING_SQUASH * 0.95);
    expect(crossings).toBeLessThanOrEqual(2);
    expect(isDeformed(s)).toBe(false);
  });

  it('is held bent against its lean while strained, and the bend follows progress', () => {
    const s = newSpring();
    s.tr = 0.2;
    strain(s, 1);
    expect(s.tb).toBeGreaterThan(0);
    strain(s, 0.5);
    expect(s.tb).toBeCloseTo(0.25 * 0.18 * 0.5, 6);
    s.tr = -0.2;
    strain(s, 1);
    expect(s.tb).toBeLessThan(0);
    expect(leanOf(s)).toBe(-1);
  });

  it('whips back through straight when released, then settles', () => {
    const s = newSpring();
    s.tr = 0.2;
    strain(s, 1);
    for (let t = 0; t < 0.5; t += 1 / 240) stepSpring(s, 1 / 240);
    expect(s.b).toBeCloseTo(s.tb, 2);
    const held = s.b;
    release(s);
    expect(s.tb).toBe(0);
    const { crossings } = trace(s, () => s.b, 0.6);
    expect(held).toBeGreaterThan(0);
    expect(crossings).toBeGreaterThanOrEqual(1);
    expect(isDeformed(s)).toBe(false);
  });

  it('makes a squashed letter wider and shorter, and a bent one skewed', () => {
    const s = newSpring();
    squash(s, 0.1);
    const [a, , , d] = deformMatrix(s);
    expect(a).toBeGreaterThan(1);
    expect(d).toBeLessThan(1);
    const bent = newSpring();
    bent.b = 0.1;
    expect(deformMatrix(bent)[2]).toBeLessThan(0);
  });

  it('counts a deformed letter as moving, so the headline stays drawn until it is still', () => {
    const s = newSpring();
    squash(s, LANDING_SQUASH);
    expect(isMoving(s)).toBe(true);
  });

  it('dips a letter down and lets it spring back', () => {
    const s = newSpring();
    dip(s);
    expect(s.dy).toBeGreaterThan(0);
    expect(s.vdy).toBeGreaterThan(0);
  });
});
