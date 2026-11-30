import { describe, expect, it } from 'vitest';
import {
  FALL_GRAVITY,
  LAND_S,
  PI_GENTLENESS,
  REBOUND_S,
  clawdLandSquash,
  fallLook,
  fallPull,
  hangLook,
  hangSeconds,
  isBracing,
  pinchDroplet,
  reboundHeight,
  reboundLift,
  stepDroplet,
  stepFall,
} from './hero-fall';

/** seconds a mascot let go from rest takes to fall a distance, and how fast it is going then */
const drop = (distance: number) => {
  let state = { y: 0, vy: 0 };
  let t = 0;
  while (state.y < distance) {
    t += 1 / 240;
    state = stepFall(state.y, state.vy, t, 1 / 240);
  }
  return { t, vy: state.vy };
};

describe('hang', () => {
  it('lasts 0.4s for Clawd and half that for gentler Pi', () => {
    expect(hangSeconds(1)).toBeCloseTo(0.4, 6);
    expect(hangSeconds(PI_GENTLENESS)).toBeCloseTo(0.2, 6);
  });

  it('wriggles within 6 degrees and bobs within 2 to 3px while it hangs', () => {
    let tilt = 0;
    let dy = 0;
    for (let t = 0; t < 0.28; t += 0.005) {
      const look = hangLook(t, 1);
      tilt = Math.max(tilt, Math.abs(look.tilt));
      dy = Math.max(dy, Math.abs(look.dy));
    }
    expect(tilt).toBeGreaterThan(4);
    expect(tilt).toBeLessThanOrEqual(6);
    expect(dy).toBeGreaterThan(2);
    expect(dy).toBeLessThanOrEqual(3);
  });

  it('flickers its legs', () => {
    expect(hangLook(0.01, 1).leg).toBe(0);
    expect(hangLook(0.08, 1).leg).toBe(1);
  });

  it('peeks down at the end: dips 3 to 4px, squashes toward the drop, and has stopped wriggling', () => {
    const end = hangLook(hangSeconds(1), 1);
    expect(end.dy).toBeGreaterThanOrEqual(3);
    expect(end.dy).toBeLessThanOrEqual(4.5);
    expect(end.tsy).toBeLessThan(1);
    expect(end.tilt).toBeCloseTo(0, 6);
    expect(hangLook(0.1, 1).tsy).toBeGreaterThan(1);
  });

  it('is gentler for Pi', () => {
    const pi = hangLook(hangSeconds(PI_GENTLENESS), PI_GENTLENESS);
    expect(pi.dy).toBeLessThan(hangLook(hangSeconds(1), 1).dy);
  });
});

describe('fall', () => {
  it('takes about 0.6s for a typical drop, much slower than a blast throw would', () => {
    expect(drop(135).t).toBeGreaterThan(0.5);
    expect(drop(135).t).toBeLessThan(0.65);
    expect(drop(180).t).toBeGreaterThan(0.58);
    expect(drop(180).t).toBeLessThan(0.72);
    expect(FALL_GRAVITY).toBeLessThan(2600);
  });

  it('builds up its pull after letting go', () => {
    expect(fallPull(0)).toBeLessThan(fallPull(0.06));
    expect(fallPull(0.06)).toBeLessThan(fallPull(0.12));
    expect(fallPull(5)).toBe(FALL_GRAVITY);
  });

  it('stretches with speed, up to 1.15, and Pi less', () => {
    expect(fallLook(0, 0, 1).tsy).toBe(1);
    expect(fallLook(5000, 1, 1).tsy).toBeCloseTo(1.15, 6);
    expect(fallLook(5000, 1, PI_GENTLENESS).tsy).toBeCloseTo(1.075, 6);
    expect(fallLook(500, 1, 1).tsx).toBeCloseTo(2 - fallLook(500, 1, 1).tsy, 6);
  });

  it('shuts its eyes only in the last 70ms before impact', () => {
    const t = 0.5;
    const vy = 600;
    const pull = fallPull(t);
    const distanceIn = (s: number) => vy * s + 0.5 * pull * s * s;
    expect(isBracing(distanceIn(0.05), vy, t)).toBe(true);
    expect(isBracing(distanceIn(0.2), vy, t)).toBe(false);
    expect(isBracing(0, vy, t)).toBe(true);
  });
});

describe('droplet', () => {
  it('falls behind the body and is gone after 0.3s', () => {
    const d = pinchDroplet(100);
    let alive = true;
    let steps = 0;
    while (alive) {
      alive = stepDroplet(d, FALL_GRAVITY, 1 / 60);
      steps++;
    }
    expect(steps * (1 / 60)).toBeGreaterThanOrEqual(0.29);
    expect(steps * (1 / 60)).toBeLessThan(0.35);
    expect(d.y).toBeGreaterThan(100);
  });
});

describe('landing', () => {
  it('rebounds 15 to 20px for Clawd at a typical impact, capped at 20, and half that for Pi', () => {
    const typical = reboundHeight(drop(135).vy, 1);
    expect(typical).toBeGreaterThanOrEqual(15);
    expect(typical).toBeLessThanOrEqual(20);
    expect(reboundHeight(5000, 1)).toBe(20);
    expect(reboundHeight(5000, PI_GENTLENESS)).toBe(10);
    expect(reboundHeight(0, 1)).toBe(0);
    expect(reboundHeight(300, 1)).toBeLessThan(typical);
  });

  it('is in the air for the rebound, peaking in the middle, then on the ground', () => {
    expect(reboundLift(0, 18)).toBeCloseTo(0, 6);
    expect(reboundLift(REBOUND_S / 2, 18)).toBeCloseTo(18, 6);
    expect(reboundLift(REBOUND_S, 18)).toBe(0);
    expect(reboundLift(LAND_S, 18)).toBe(0);
  });

  it('hits 1.4 wide and 0.6 tall, overshoots, and squashes again, smaller, after the rebound', () => {
    const hit = clawdLandSquash(0);
    expect(hit.sx).toBeCloseTo(1.4, 6);
    expect(hit.sy).toBeCloseTo(0.6, 6);
    let sawStretch = false;
    for (let t = 0.05; t < REBOUND_S; t += 0.005) if (clawdLandSquash(t).sy > 1.02) sawStretch = true;
    expect(sawStretch).toBe(true);
    const second = clawdLandSquash(REBOUND_S);
    expect(second.sy).toBeLessThan(0.95);
    expect(second.sy).toBeGreaterThan(hit.sy);
    const late = clawdLandSquash(LAND_S + 0.6);
    expect(late.sx).toBeCloseTo(1, 1);
  });
});
