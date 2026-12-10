import type { Droplet } from './hero-fall';

export interface Look {
  lift: number;
  tilt: number;
  tsx: number;
  tsy: number;
  blink: boolean;
  jx: number;
  panic: boolean;
  neck: boolean;
  trail: number | null;
  droplet: Droplet | null;
  pin: { sx: number; sy: number } | null;
}

export const newLook = (part: Partial<Look> = {}): Look => ({
  lift: 0,
  tilt: 0,
  tsx: 1,
  tsy: 1,
  blink: false,
  jx: 0,
  panic: false,
  neck: false,
  trail: null,
  droplet: null,
  pin: null,
  ...part,
});
