import type { Letter } from './hero-headline';

const isGlyph = (l: Letter) => /[\p{L}\p{N}]/u.test(l.ch);
const FLAT_PX = 4;
const OPEN_SKY = 2;

export function middleLetter(line: Letter[]): Letter {
  const ls = line.filter(isGlyph);
  return ls.length ? ls[Math.floor(ls.length / 2)] : line[0];
}

export function headroom(l: Letter, above: Letter[], spanW: number): number {
  const c = l.x + l.w / 2;
  let floor = -Infinity;
  for (const a of above) if (a.x < c + spanW / 2 && a.x + a.w > c - spanW / 2) floor = Math.max(floor, a.bottom);
  return l.top - floor;
}

const centre = (l: Letter) => l.x + l.w / 2;

export function perches(line: Letter[], above: Letter[], spanW: number, needH: number, x: number): Letter[] {
  const fits = line
    .filter(isGlyph)
    .map((l) => ({ l, room: headroom(l, above, spanW) }))
    .filter((p) => p.room >= needH);
  if (!fits.length) return line.filter(isGlyph).sort((a, b) => Math.abs(centre(a) - x) - Math.abs(centre(b) - x));
  const open = fits.filter((p) => p.room >= needH * OPEN_SKY);
  const pool = (open.length ? open : fits).map((p) => p.l);
  const lowest = Math.max(...pool.map((l) => l.top));
  const flat = (l: Letter) => (l.top >= lowest - FLAT_PX ? 0 : 1);
  const rest = fits.map((p) => p.l).filter((l) => !pool.includes(l));
  const order = (ls: Letter[]) =>
    ls.sort((a, b) => flat(a) - flat(b) || Math.abs(centre(a) - x) - Math.abs(centre(b) - x));
  return [...order(pool), ...order(rest)];
}

export function pickHomes(spots: Letter[], clawdW: number, piW: number): { clawd: Letter; pi: Letter } {
  const clawd = spots[0];
  const apart = (clawdW + piW) / 2;
  const pi =
    spots.slice(1).find((l) => Math.abs(centre(l) - centre(clawd)) >= apart) ?? spots.find((l) => l !== clawd) ?? clawd;
  return { clawd, pi };
}
