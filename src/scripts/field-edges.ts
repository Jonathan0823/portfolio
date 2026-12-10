import type { FieldShape } from './pixel-math';

export const FIELD_BLEED = 200;
export const NAV_BAND = 60;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (t: number) => t * t * (3 - 2 * t);

export const lavaLeft = (scrollY: number, height: number) => 1 - ease(clamp(scrollY / (height * 1.4))) * 0.85;

export function fieldShape(
  kind: string,
  box: { top: number; height: number },
  scrollY: number,
  viewportHeight: number,
  motion: boolean,
): FieldShape {
  if (kind === 'foot')
    return {
      low: true,
      boil: true,
      fadeRows: 2.5,
      coverage: motion ? ease(clamp((viewportHeight - box.top) / box.height)) : 1,
    };
  return {
    runoff: true,
    darkTop: NAV_BAND + Math.max(0, -box.top),
    coverage: motion ? lavaLeft(scrollY, box.height) : 1,
  };
}
