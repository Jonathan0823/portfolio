import { HEAT_PALETTE, hash } from './pixel-math';
import { levelForValue } from './blob-shape';
import { isShapeName, shapeCells, type ShapeName } from './cursor-shapes';

export const INK = '#111111';
export const FIELD_OUTLINE = '#ffffff';

export const invertedColor = (cell: { ink: boolean }): string => (cell.ink ? FIELD_OUTLINE : INK);

export const hasFieldLook = (state: PointerState): boolean => state === 'arrow' || state === 'hot' || state === 'text';
const WHITE = '#ffffff';

const ARROW = [
  'X........',
  'XX.......',
  'XoX......',
  'XooX.....',
  'XoooX....',
  'XooooX...',
  'XoooooX..',
  'XooXooX..',
  'XoX.XoX..',
  'XX..XoX..',
  'X....XX..',
];

const I_BEAM = [
  'XXXXXXX',
  'XoooooX',
  'XXXoXXX',
  '..XoX..',
  '..XoX..',
  '..XoX..',
  '..XoX..',
  '..XoX..',
  'XXXoXXX',
  'XoooooX',
  'XXXXXXX',
];

export type PointerState = 'arrow' | 'hot' | 'text' | ShapeName;

export interface SpriteCell {
  x: number;
  y: number;
  color: string;
  ink: boolean;
}
export interface Sprite {
  cells: SpriteCell[];
  ax: number;
  ay: number;
}

export function pointerStateFor(named: string | undefined, clickable: boolean, overText = false): PointerState {
  if (isShapeName(named)) return named;
  if (clickable) return 'hot';
  return overText ? 'text' : 'arrow';
}

export function haloOffset(state: PointerState): { x: number; y: number } {
  return state === 'text' ? { x: 0, y: 0 } : { x: 3, y: 5 };
}

const cache = new Map<string, Sprite>();

export function spriteFor(state: PointerState, heated = false): Sprite {
  const key = state + (heated ? '!' : '');
  const cached = cache.get(key);
  if (cached) return cached;
  let sprite: Sprite;
  if (state === 'arrow' || state === 'hot' || state === 'text') {
    const plain = state !== 'hot';
    const beam = state === 'text';
    const ink = plain ? INK : HEAT_PALETTE[5];
    const fill = heated ? HEAT_PALETTE[plain ? 4 : 5] : plain ? WHITE : HEAT_PALETTE[3];
    const cells: SpriteCell[] = [];
    (beam ? I_BEAM : ARROW).forEach((line, y) => {
      for (let x = 0; x < line.length; x++) {
        if (line[x] !== '.') cells.push({ x, y, color: line[x] === 'X' ? ink : fill, ink: line[x] === 'X' });
      }
    });
    sprite = beam ? { cells, ax: 3.5, ay: 5.5 } : { cells, ax: 0, ay: 0 };
  } else {
    sprite = {
      cells: shapeCells(state).map((c) => ({
        x: c.dx + 5,
        y: c.dy + 5,
        color: HEAT_PALETTE[levelForValue(1 - c.distance * 0.55 + (heated ? 0.3 : 0), hash(c.dx, c.dy, 5) * 0.6 - 0.3)],
        ink: false,
      })),
      ax: 5.5,
      ay: 5.5,
    };
  }
  cache.set(key, sprite);
  return sprite;
}
