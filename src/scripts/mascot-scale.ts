export const PHONE_UNIT = 3;

export function spriteUnit(cell: number): number {
  return matchMedia('(min-width: 768px)').matches ? cell / 2 : PHONE_UNIT;
}
