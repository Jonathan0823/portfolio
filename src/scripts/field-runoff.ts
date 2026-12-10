import { hash, type Field } from './pixel-math';

const SPACING = 22;
const CYCLE = 2.4;
const STRETCH = 0.58;
const FALL = 0.3;
const STEM = 5;
const FALL_ROWS = 8;
const FLOOR_SHARE = 0.84;

export interface Drip {
  column: number;
  phase: number;
}

export function drips(columns: number, time: number, seed: number): Drip[] {
  return Array.from({ length: Math.ceil(columns / SPACING) }, (_, i) => ({
    column: Math.round((i + 0.5) * SPACING + (hash(i, seed, 5) - 0.5) * 9),
    phase: (time / CYCLE + i * 0.618) % 1,
  }));
}

export function sag(list: Drip[], x: number): number {
  let most = 0;
  for (const { column, phase } of list) {
    const near = Math.max(0, 1 - Math.abs(x - column - 0.5) / 6);
    const load = phase < STRETCH ? phase / STRETCH : Math.max(0, 1 - (phase - STRETCH) / FALL);
    most = Math.max(most, 3 * load * near * near);
  }
  return most;
}

function setCell(field: Field, x: number, y: number, level: number, opacity = 1): void {
  if (x < 0 || x >= field.columns || y < 0 || y >= field.rows) return;
  field.bucket[y * field.columns + x] = level;
  field.alpha[y * field.columns + x] = opacity;
}

function drawDrop(field: Field, x: number, y: number, width: number, level: number): void {
  if (width === 1) return setCell(field, x, y, level, 0.65);
  const side = width === 4 ? 1 : 0,
    height = width === 4 ? 3 : 2;
  for (let dx = -side; dx <= 1 + side; dx++)
    for (let dy = 0; dy < height; dy++) {
      const corner = side > 0 && (dx === -1 || dx === 2) && (dy === 0 || dy === 2);
      setCell(field, x + dx, y + dy, level, corner ? 0.5 : 1);
    }
}

export function drawFallingDrop(field: Field, column: number, y: number, falling: number): void {
  drawDrop(field, column, y, falling < 0.45 ? 4 : falling < 0.75 ? 2 : 1, falling < 0.4 ? 5 : falling < 0.7 ? 4 : 3);
  if (falling > 0.2 && falling < 0.8) setCell(field, column + 1, y - 3, 4, 0.5);
}

export function drawRunoff(field: Field, list: Drip[], coverage: number): void {
  const { hostRows, surface } = field;
  const set = (x: number, y: number, level: number) => setCell(field, x, y, level);
  const floor = Math.floor(hostRows * FLOOR_SHARE * coverage);
  for (const { column, phase } of list) {
    const root = Math.floor(Math.min(surface[column] ?? 0, surface[column + 1] ?? 0));
    if (root <= 0) continue;
    const stretched = Math.min(1, phase / STRETCH);
    const falling = (phase - STRETCH) / FALL;
    const stem = Math.round(STEM * (falling < 0 ? stretched * stretched : Math.max(0, 1 - falling * 2.5)));
    for (let k = 0; k < stem; k++) {
      set(column, root + k, k < 2 ? 4 : 5);
      set(column + 1, root + k, k < 2 ? 4 : 5);
    }
    if (falling < 0) {
      if (stretched > 0.45) drawDrop(field, column, root + stem - 1, stretched > 0.75 ? 4 : 2, 5);
      continue;
    }
    if (falling >= 1) continue;
    const from = root + STEM - 1;
    const y = from + Math.round(Math.min(FALL_ROWS, Math.max(0, floor - from)) * falling * falling);
    drawFallingDrop(field, column, y, falling);
  }
}
