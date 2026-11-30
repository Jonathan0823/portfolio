import { describe, expect, it, vi } from 'vitest';
import { makeActor } from './hero-actor';
import type { Letter } from './hero-headline';
import { HIT_STOP_CLAWD_MS, HIT_STOP_PI_MS, createHitStop, createSchedule } from './hero-impact';
import { CLAWD_TAKES_PI, reactToLanding, type LandingStage } from './hero-landing';
import { CLAWD, PI } from './mascot-sprites';

const line = [0, 1, 2, 3, 4, 5].map((i) => ({ x: i * 50, w: 50, top: 300, ch: 'x' }) as Letter);
const stage = () => {
  const clawd = makeActor('clawd', CLAWD, line, line[3], line[3], 0, 5);
  const pi = makeActor('pi', PI, line, line[3], line[3], 0, 5);
  const s: LandingStage = {
    clawd,
    pi,
    widthOf: () => 50,
    effects: { burst: vi.fn(), dust: vi.fn() },
    hitStop: createHitStop(),
    schedule: createSchedule(),
    shake: { start: vi.fn(), update: vi.fn(), clear: vi.fn() },
    rand: () => 0.5,
  };
  return s;
};

describe('reactToLanding', () => {
  it('Clawd landing knocks his line, freezes for 70ms and starts the shake after the freeze', () => {
    const s = stage();
    reactToLanding(s, s.clawd, 1000);
    expect(s.clawd.queue.length).toBeGreaterThan(0);
    expect(s.hitStop.step(1000 + HIT_STOP_CLAWD_MS - 1, 0.016)).toBe(0);
    expect(s.hitStop.step(1000 + HIT_STOP_CLAWD_MS, 0.016)).toBe(0.016);
    expect(s.shake.start).toHaveBeenCalledWith(1000 + HIT_STOP_CLAWD_MS);
    expect(s.effects.dust).toHaveBeenCalledWith(expect.any(Number), expect.any(Number), 6, 1000);
  });

  it('Pi landing freezes for 40ms and squashes Clawd under his weight, with no knock or shake', () => {
    const s = stage();
    reactToLanding(s, s.pi, 2000);
    expect(s.hitStop.step(2000 + HIT_STOP_PI_MS - 1, 0.016)).toBe(0);
    expect(s.hitStop.step(2000 + HIT_STOP_PI_MS, 0.016)).toBe(0.016);
    expect(s.clawd.sx).toBe(CLAWD_TAKES_PI.sx);
    expect(s.clawd.sy).toBe(CLAWD_TAKES_PI.sy);
    expect(s.clawd.bobs).toBe(1);
    expect(s.clawd.queue).toEqual([]);
    expect(s.shake.start).not.toHaveBeenCalled();
  });
});
