import type { MascotSprite } from './mascot-sprites';

export interface Step {
  P: number;
  F: number;
  kind: 'walk' | 'hop';
}

const MIN_FLOOR = 8;
const MAX_WALK_RISE = 2;
const SPACING = 2;
const MAX_REACH = 48;
const MAX_COST = 60;
const HOT = 0.5;
const MIN_HOT_CELLS = 3;
const WALK_PREFERENCE = 0.65;

export function topsOf(ink: ReadonlyArray<readonly [column: number, height: number, delay: number]>, columns: number) {
  const tops = new Int16Array(columns);
  for (const [x, k] of ink) if (x >= 0 && x < columns) tops[x] = Math.max(tops[x], 2 * (k + 1));
  return tops;
}

const topAt = (tops: Int16Array, half: number) => {
  const c = Math.floor(half / 2);
  return c >= 0 && c < tops.length ? tops[c] : 0;
};

export function standFloor(sprite: MascotSprite, tops: Int16Array, P: number): number {
  let floor = 0;
  for (const group of sprite.feet) for (const u of group) floor = Math.max(floor, topAt(tops, P + u));
  if (floor < MIN_FLOOR) return -1;
  for (const group of sprite.feet) if (!group.some((u) => topAt(tops, P + u) === floor)) return -1;
  for (let u = 0; u < sprite.width; u++) if (topAt(tops, P + u) > floor + sprite.low[u]) return -1;
  return floor;
}

export function clearFloor(sprite: MascotSprite, tops: Int16Array, P: number): number {
  let floor = 0;
  for (let u = 0; u < sprite.width; u++) floor = Math.max(floor, topAt(tops, P + u) - sprite.low[u]);
  return floor;
}

export function standingSpots(sprite: MascotSprite, tops: Int16Array, x0: number, x1: number): Map<number, number> {
  const spots = new Map<number, number>();
  for (let P = x0 * 2 - sprite.width; P <= (x1 + 1) * 2; P++) {
    const floor = standFloor(sprite, tops, P);
    if (floor > 0) spots.set(P, floor);
  }
  return spots;
}

export function letterSpans(tops: Int16Array, x0: number, x1: number): Array<{ start: number; end: number }> {
  const spans: Array<{ start: number; end: number }> = [];
  let open = -1;
  for (let x = x0; x <= x1 + 1; x++) {
    const lit = x <= x1 && tops[x] > 0;
    if (lit && open < 0) open = x;
    if (!lit && open >= 0) {
      spans.push({ start: open, end: x - 1 });
      open = -1;
    }
  }
  return spans;
}

export function crowds(a: number, aw: number, b: number, bw: number): boolean {
  return a < b + bw + SPACING && b < a + aw + SPACING;
}

export function nearestSpot(
  spots: ReadonlyMap<number, number>,
  sprite: MascotSprite,
  centre: number,
  avoid?: (P: number) => boolean,
): number | null {
  let best: number | null = null;
  for (const P of spots.keys()) {
    if (avoid?.(P)) continue;
    if (best === null || Math.abs(P + sprite.width / 2 - centre) < Math.abs(best + sprite.width / 2 - centre)) best = P;
  }
  return best;
}

export function heatNear(
  heat: ArrayLike<number>,
  columns: number,
  rows: number,
  region: { left: number; right: number; row: number },
  reach: number,
  above: number,
): number | null {
  const c0 = Math.max(0, Math.floor(region.left / 2) - reach);
  const c1 = Math.min(columns - 1, Math.ceil(region.right / 2) + reach);
  const r0 = Math.max(0, region.row - 1);
  const r1 = Math.min(rows - 1, region.row + above);
  let sum = 0;
  let count = 0;
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++)
      if (heat[r * columns + c] >= HOT) {
        sum += c;
        count++;
      }
  return count > MIN_HOT_CELLS ? (sum / count) * 2 + 1 : null;
}

export interface RouteRequest {
  spots: ReadonlyMap<number, number>;
  from: number;
  blocked?: (P: number) => boolean;
  ends?: (P: number) => boolean;
  rng: () => number;
}

export function planRoute(sprite: MascotSprite, req: RouteRequest): Step[] | null {
  const { spots, from, blocked, ends, rng } = req;
  const { walks, hopMin, hopMax, hopCost } = sprite.gait;
  const nodes = [...spots.keys()].filter((P) => P === from || !blocked?.(P));
  const cost = new Map<number, number>([[from, 0]]);
  const prev = new Map<number, number>();
  const done = new Set<number>();
  for (;;) {
    let cur = NaN;
    let best = Infinity;
    for (const [P, c] of cost)
      if (!done.has(P) && c < best) {
        best = c;
        cur = P;
      }
    if (best === Infinity) break;
    done.add(cur);
    const here = spots.get(cur)!;
    for (const P of nodes) {
      if (done.has(P)) continue;
      const dist = Math.abs(P - cur);
      let step = Infinity;
      if (walks && dist === 1 && Math.abs(spots.get(P)! - here) <= MAX_WALK_RISE) step = 1;
      else if (dist >= hopMin && dist <= hopMax) step = hopCost;
      if (best + step < (cost.get(P) ?? Infinity)) {
        cost.set(P, best + step);
        prev.set(P, cur);
      }
    }
  }
  const minAway = walks ? 3 : 7;
  const far = [...cost.keys()].filter(
    (P) =>
      Math.abs(P - from) >= minAway &&
      Math.abs(P - from) <= MAX_REACH &&
      cost.get(P)! <= MAX_COST &&
      (!ends || ends(P)),
  );
  if (!far.length) return null;
  const walked = far.filter((P) => cost.get(P) === Math.abs(P - from));
  const pool = walks && walked.length && rng() < WALK_PREFERENCE ? walked : far;
  let P = pool[Math.floor(rng() * pool.length)];
  const path: Step[] = [];
  while (P !== from) {
    const before = prev.get(P)!;
    path.unshift({ P, F: spots.get(P)!, kind: walks && Math.abs(P - before) === 1 ? 'walk' : 'hop' });
    P = before;
  }
  return path;
}
