import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { throttle } from './timing';

describe('throttle', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('runs at once, then once more at the end of the window however often it was asked', () => {
    const fn = vi.fn();
    const run = throttle(fn, 100);
    run();
    expect(fn).toHaveBeenCalledTimes(1);
    run();
    run();
    vi.advanceTimersByTime(99);
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(500);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('keeps to one run a window while asked steadily', () => {
    const fn = vi.fn();
    const run = throttle(fn, 100);
    for (let i = 0; i < 50; i++) {
      run();
      vi.advanceTimersByTime(10);
    }
    expect(fn.mock.calls.length).toBeLessThanOrEqual(6);
  });

  it('drops the pending run when cancelled', () => {
    const fn = vi.fn();
    const run = throttle(fn, 100);
    run();
    run();
    run.cancel();
    vi.advanceTimersByTime(500);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
