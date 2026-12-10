import { arrivalMs, farthestCorner, impactStrength, kickFalloff, type ShockwaveDetail } from './cursor-math';

export const BLAST_PUSH = 1.1;

export interface BlastSurface {
  left: number;
  cell: number;
  edge: number;
  flipped: boolean;
  rows: ArrayLike<number>;
  columns: number;
}

export interface BlastHit {
  column: number;
  atMs: number;
  push: number;
}

export function planBlast(blast: ShockwaveDetail, surface: BlastSurface, width: number, height: number): BlastHit[] {
  const { ramp } = impactStrength(blast.charge);
  if (ramp <= 0) return [];
  const farthest = farthestCorner(blast.x, blast.y, width, height);
  const hits: BlastHit[] = [];
  for (let column = 0; column < surface.columns; column++) {
    const x = surface.left + (column + 0.5) * surface.cell;
    const y = surface.edge + (surface.flipped ? -1 : 1) * surface.rows[column] * surface.cell;
    if (x < 0 || x > width || y < 0 || y > height) continue;
    const distance = Math.hypot(x - blast.x, y - blast.y);
    hits.push({
      column,
      atMs: arrivalMs(distance, blast.speed),
      push: BLAST_PUSH * ramp * kickFalloff(distance, farthest),
    });
  }
  return hits.sort((a, b) => a.atMs - b.atMs);
}
