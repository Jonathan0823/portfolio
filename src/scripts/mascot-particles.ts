import { HEAT_PALETTE } from '@/lib/palette';

export interface Particle {
  kind: 'splash' | 'bubble' | 'spark';
  x: number;
  y: number;
  dx: number;
  up: number;
  ms: number;
  hue: number;
}

export interface Drawn {
  x: number;
  y: number;
  size: number;
  alpha: number;
  color: string;
}

const HOT = [HEAT_PALETTE[5], HEAT_PALETTE[4], HEAT_PALETTE[3], HEAT_PALETTE[4]];
const SPARK_MS = 700;
const BUBBLE_MS = 420;
const SPARK_REACH = 3;
const RISE_SHARE = 0.45;

export function splash(
  x: number,
  y: number,
  count: number,
  height: number,
  spread: number,
  rng: () => number,
): Particle[] {
  return Array.from({ length: count }, (_, i) => ({
    kind: 'splash' as const,
    x,
    y,
    dx: Math.round((rng() * 2 - 1) * spread),
    up: Math.round(height * (0.5 + rng() * 0.5)),
    ms: 520 + rng() * 260,
    hue: i,
  }));
}

export const bubble = (x: number, y: number): Particle => ({
  kind: 'bubble',
  x,
  y,
  dx: 0,
  up: 1,
  ms: BUBBLE_MS,
  hue: 0,
});

export const spark = (x: number, y: number, dir: -1 | 1, up: number): Particle => ({
  kind: 'spark',
  x,
  y,
  dx: dir,
  up,
  ms: SPARK_MS,
  hue: 0,
});

export function particleAt(p: Particle, age: number): Drawn | null {
  if (age < 0 || age >= p.ms) return null;
  const t = age / p.ms;
  if (p.kind === 'bubble') {
    const rise = Math.min(1, t / 0.7);
    const size = t < 0.7 ? 0.5 + (0.7 * t) / 0.7 : 1.2 + 0.6 * ((t - 0.7) / 0.3);
    return { x: p.x, y: p.y + rise * p.up, size, alpha: t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3, color: HEAT_PALETTE[5] };
  }
  if (p.kind === 'spark') {
    return {
      x: p.x + p.dx * Math.round(t * SPARK_REACH),
      y: p.y + Math.round(4 * p.up * t * (1 - t)),
      size: 1,
      alpha: 1,
      color: t < 0.5 ? HEAT_PALETTE[5] : HEAT_PALETTE[4],
    };
  }
  const rising = t < RISE_SHARE;
  const x = rising ? p.dx * 0.6 * (t / RISE_SHARE) : p.dx * (0.6 + 0.4 * ((t - RISE_SHARE) / (1 - RISE_SHARE)));
  const y = rising ? p.up * (t / RISE_SHARE) : p.up - (p.up + 1) * ((t - RISE_SHARE) / (1 - RISE_SHARE));
  return { x: p.x + x, y: p.y + y, size: 1, alpha: rising ? 1 : 0.9, color: HOT[p.hue % HOT.length] };
}

export function crossed<T extends { at: number }>(beats: readonly T[], from: number, to: number): T[] {
  return beats.filter((b) => b.at >= from && b.at < to);
}
