// How big a mascot's pixel is, shared by the hero show and the footer so Clawd and Pi are the same size in both.

/** a sprite pixel on a phone, px (half a lava cell there would be 4: a quarter smaller keeps them from crowding the type) */
export const PHONE_UNIT = 3;

/** px per sprite pixel: half a lava cell, except on phones */
export function spriteUnit(cell: number): number {
  return matchMedia('(min-width: 768px)').matches ? cell / 2 : PHONE_UNIT;
}
