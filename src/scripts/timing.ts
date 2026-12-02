export const REFERENCE_FRAME_MS = 1000 / 60;
const MAX_ELAPSED_MS = 100;

export function frameScale(elapsedMs: number): number {
  if (!(elapsedMs > 0)) return 0;
  return Math.min(elapsedMs, MAX_ELAPSED_MS) / REFERENCE_FRAME_MS;
}

export function easeFactor(k: number, scale: number): number {
  return 1 - Math.pow(1 - k, scale);
}

export function decayFactor(perFrame: number, scale: number): number {
  return Math.pow(perFrame, scale);
}

/** how often the page is hit-tested while it scrolls under a still pointer */
export const SCROLL_HIT_MS = 100;

/** fn at once, then at most once every ms; the last ask inside a window still runs, at its end */
export function throttle(fn: () => void, ms: number): { (): void; cancel(): void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let again = false;
  const fire = () => {
    again = false;
    fn();
    timer = setTimeout(() => {
      timer = undefined;
      if (again) fire();
    }, ms);
  };
  const run = () => {
    if (timer === undefined) fire();
    else again = true;
  };
  run.cancel = () => {
    clearTimeout(timer);
    timer = undefined;
    again = false;
  };
  return run;
}
