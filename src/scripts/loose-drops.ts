export const FALL_MS = 600;

export interface LooseDrop {
  column: number;
  from: number;
  to: number;
  born: number;
}

export interface PlacedDrop {
  column: number;
  row: number;
  falling: number;
}

export function placeDrop(drop: LooseDrop, now: number): PlacedDrop | null {
  const falling = (now - drop.born) / FALL_MS;
  if (falling < 0 || falling >= 1) return null;
  return { column: drop.column, row: drop.from + Math.round((drop.to - drop.from) * falling * falling), falling };
}
