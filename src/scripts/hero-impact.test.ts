import { describe, expect, it, vi } from 'vitest';
import {
  createHitStop,
  createSchedule,
  createShake,
  balancedLeans,
  knockFor,
  rippleStep,
  shakeOffset,
} from './hero-impact';

describe('hit-stop', () => {
  it('lets time pass until it is told to freeze', () => {
    const stop = createHitStop();
    expect(stop.step(100, 0.016)).toBe(0.016);
  });

  it('stands the show still for the time asked, then lets it go on', () => {
    const stop = createHitStop();
    stop.freeze(1000, 70);
    expect(stop.step(1016, 0.016)).toBe(0);
    expect(stop.step(1069, 0.016)).toBe(0);
    expect(stop.step(1070, 0.016)).toBe(0.016);
  });
});

describe('shake', () => {
  it('is 3px at the start, dying away to nothing over 160ms', () => {
    expect(shakeOffset(0, () => 1)).toEqual({ x: 3, y: 3 });
    const mid = shakeOffset(80, () => 1)!;
    expect(mid.x).toBeCloseTo(1.5, 6);
    expect(shakeOffset(160, () => 1)).toBeNull();
    expect(shakeOffset(400, () => 1)).toBeNull();
  });

  it('shoves both ways', () => {
    expect(shakeOffset(0, () => 0)).toEqual({ x: -3, y: -3 });
  });
});

describe('ripple', () => {
  it('reaches each letter 40ms after the one before it', () => {
    expect(rippleStep(2).knockAt).toBeCloseTo(0.08, 6);
    expect(rippleStep(3).knockAt).toBeCloseTo(0.12, 6);
  });

  it('dips the nearest letters first, then knocks them', () => {
    const near = rippleStep(1);
    expect(near.dipAt).toBeCloseTo(0.04, 6);
    expect(near.knockAt).toBeCloseTo(0.09, 6);
    expect(rippleStep(0).dipAt).toBe(0);
    expect(rippleStep(2).dipAt).toBeNull();
  });
});

describe('knock', () => {
  it('leans as many letters left as right, never three alike in a row', () => {
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 2; n < 12; n++) {
      const leans = balancedLeans(n, rand);
      expect(Math.abs(leans.reduce((s, x) => s + x, 0))).toBeLessThanOrEqual(1);
      expect(leans.some((s, i) => i > 1 && s === leans[i - 1] && s === leans[i - 2])).toBe(false);
    }
  });
  it('turns a letter the way it leans, from barely to hard over', () => {
    expect(knockFor(-1, () => 0.5).tr).toBeLessThan(0);
    expect(knockFor(1, () => 0).tr).toBeCloseTo(0.05, 6);
    expect(knockFor(1, () => 0.999).tr).toBeGreaterThan(0.3);
  });
});

describe('schedule', () => {
  it('runs things at once when there is no wait, and later ones when their time has come', () => {
    const schedule = createSchedule();
    const now = vi.fn();
    const later = vi.fn();
    schedule.after(0, now);
    schedule.after(0.05, later);
    expect(now).toHaveBeenCalledTimes(1);
    schedule.advance(0.04);
    expect(later).not.toHaveBeenCalled();
    schedule.advance(0.02);
    expect(later).toHaveBeenCalledTimes(1);
    schedule.advance(1);
    expect(later).toHaveBeenCalledTimes(1);
  });

  it('waits with a frozen show, which advances by nothing', () => {
    const schedule = createSchedule();
    const fn = vi.fn();
    schedule.after(0.04, fn);
    schedule.advance(0);
    schedule.advance(0);
    expect(fn).not.toHaveBeenCalled();
  });
});

describe('shake controller', () => {
  const fakes = () => ({ h1: { style: { transform: '' } }, canvas: { style: { transform: '' } } });

  it('shakes the headline and canvas together once it begins, and rests when it is over', () => {
    const { h1, canvas } = fakes();
    const shake = createShake(h1, canvas, () => 1);
    shake.start(100);
    shake.update(50);
    expect(h1.style.transform).toBe('');
    shake.update(100);
    expect(h1.style.transform).toMatch(/^translate\(/);
    expect(canvas.style.transform).toBe(h1.style.transform);
    shake.update(100 + 1000);
    expect(h1.style.transform).toBe('');
    expect(canvas.style.transform).toBe('');
  });

  it('clear puts both back at once and stops the shake', () => {
    const { h1, canvas } = fakes();
    const shake = createShake(h1, canvas, () => 1);
    shake.start(0);
    shake.update(10);
    expect(h1.style.transform).not.toBe('');
    shake.clear();
    expect(h1.style.transform).toBe('');
    expect(canvas.style.transform).toBe('');
    shake.update(20);
    expect(h1.style.transform).toBe('');
  });
});
