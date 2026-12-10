import type { FieldShape } from './pixel-math';
import type { HeroField } from './hero-field';
import { tideSwell } from './footer-tide';
import { FINE_POINTER_QUERY } from './motion';

const LETTERS: Record<string, string[]> = {
  E: ['####', '#...', '###.', '#...', '####'],
  G: ['.###', '#...', '#.##', '#..#', '.###'],
  U: ['#..#', '#..#', '#..#', '#..#', '.##.'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
};
const SMALL_LETTERS: Record<string, string[]> = {
  E: ['######', '#.....', '#.....', '#####.', '#.....', '#.....', '######'],
  G: ['.#####', '#.....', '#.....', '#..###', '#....#', '#....#', '.####.'],
  U: ['#....#', '#....#', '#....#', '#....#', '#....#', '#....#', '.####.'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  N: ['#....#', '##...#', '#.#..#', '#..#.#', '#...##', '#....#', '#....#'],
};
const WORD = [...'EGUIN'];
const SIZES = {
  large: { letters: LETTERS, scale: 2, rows: 10, gap: 2, wade: 0.5 },
  small: { letters: SMALL_LETTERS, scale: 1, rows: 7, gap: 1, wade: -0.5 },
};
const HEADROOM = 2;
const SEEN_SHARE = 0.3;
const DISSOLVE_MS = 700;
const COOL_MS = 300;
const COLUMN_MS = { large: 30, small: 20 };
const FULL_MS = DISSOLVE_MS + COOL_MS;
const SINK_LAG_MS = 120;
const SINK_BLEND_MS = 150;
const OUT_RATE = 1.7;
const RETURN_MS = 200;
const MAX_DT_MS = 100;
const NARROW_QUERY = '(min-width: 768px)';

export type Ink = Array<[column: number, height: number, delay: number]>;

export interface Wordmark {
  ink: Ink;
  inkSet: Set<number>;
  x0: number;
  x1: number;
  height: number;
  wade: number;
}

export function revealDelay(col: number, small: boolean): number {
  return col * COLUMN_MS[small ? 'small' : 'large'];
}

export function layoutWordmark(left: number, small: boolean): Wordmark {
  const { letters, scale, rows, gap, wade } = SIZES[small ? 'small' : 'large'];
  const ink: Ink = [];
  let x = left;
  let cols = 0;
  for (const ch of WORD) {
    const glyph = letters[ch];
    glyph.forEach((row, r) =>
      [...row].forEach((c, j) => {
        if (c !== '#') return;
        for (let dy = 0; dy < scale; dy++)
          for (let dx = 0; dx < scale; dx++) {
            const cx = x + j * scale + dx;
            const k = (glyph.length - 1 - r) * scale + dy;
            ink.push([cx, k, revealDelay(cols + (j * scale + dx) / scale, small)]);
          }
      }),
    );
    x += glyph[0].length * scale + gap;
    cols += glyph[0].length + gap / scale;
  }
  return {
    ink,
    inkSet: new Set(ink.map(([cx, k]) => cx * 1000 + k)),
    x0: left,
    x1: x - gap - 1,
    height: rows,
    wade,
  };
}

export function coverageDrop(horizonRow: number, coverage: number): number {
  return Math.round(horizonRow * (1 - Math.max(0, Math.min(1, coverage))));
}

export function advanceClock(clock: number, dt: number, want: boolean, motion: boolean): number {
  if (!motion) return want ? FULL_MS : 0;
  if (want) return Math.min(FULL_MS, clock + dt);
  return Math.max(0, Math.min(clock, DISSOLVE_MS + SINK_LAG_MS) - dt * OUT_RATE);
}

export function cellThreshold(delay: number, k: number, height: number, sink: number): number {
  return delay + sink * SINK_LAG_MS * (k / Math.max(1, height - 1));
}

export function advanceSink(sink: number, dt: number, want: boolean): number {
  return Math.min(1, Math.max(0, sink + (want ? -dt : dt) / SINK_BLEND_MS));
}

export function popLevel(age: number, dissolvingIn: boolean): number {
  if (!dissolvingIn || age >= COOL_MS) return 0;
  return age < COOL_MS * 0.4 ? 5 : age < COOL_MS * 0.75 ? 4 : 0;
}

interface Layout extends Wordmark {
  key: string;
  shape: string;
  base: number;
}

let inView = false;
let watching = false;
let wanted = false;
let drop = 0;
let clock = 0;
let sink = 0;
let lastNow = 0;
let busyUntil = 0;
let mold = new Int8Array(0);
let layout: Layout | null = null;

const tideBusy = () => {
  for (let i = 0; i < tideSwell.rows.length; i++) if (tideSwell.rows[i] > 0.05) return true;
  for (let i = 0; i < tideSwell.stamp.length; i++) if (tideSwell.stamp[i] !== 0) return true;
  return false;
};

const isSmall = () => !window.matchMedia(NARROW_QUERY).matches || !window.matchMedia(FINE_POINTER_QUERY).matches;

function pageLeft(el: HTMLElement): number {
  let x = 0;
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) x += e.offsetLeft;
  return x;
}

function place(foot: HeroField, small: boolean): Layout {
  const f = foot.field();
  const { columns, hostRows, cellSize } = f;
  const heading = document.querySelector('#contact h2');
  const host = foot.canvas?.parentElement;
  const gutter = heading && host ? pageLeft(heading as HTMLElement) - pageLeft(host) : 96;
  const left = Math.max(1, Math.round(gutter / cellSize));
  const key = [columns, hostRows, cellSize, left, f.horizonRow, small].join('x');
  if (layout?.key === key) return layout;
  const word = layoutWordmark(left, small);
  layout = {
    ...word,
    key,
    shape: [columns, hostRows, cellSize, left, small].join('x'),
    base: Math.max(0, Math.min(f.horizonRow, hostRows - word.height + HEADROOM)),
  };
  return layout;
}

export const wordmarkWanted = () => wanted;

export const wordmarkRise = () => clock / FULL_MS;

export interface Stance extends Wordmark {
  key: string;
  shape: string;
  base: number;
}

export function wordmarkStance(foot: HeroField): Stance {
  const lay = place(foot, isSmall());
  return { ...lay, base: lay.base - drop };
}

export function footWordmarkShape(foot: HeroField | undefined, motion: boolean, coverage = 1): FieldShape {
  if (!foot) return {};
  const small = isSmall();
  const field = foot.field();
  const now = performance.now();

  if (!motion) inView = true;
  if (motion && !watching) {
    const host = foot.canvas.parentElement;
    if (host && 'IntersectionObserver' in window) {
      watching = true;
      const need = Math.min(SEEN_SHARE, (innerHeight * 0.9) / Math.max(1, host.clientHeight));
      const io = new IntersectionObserver(
        ([entry]) => {
          const ratio = entry.isIntersecting ? entry.intersectionRatio : 0;
          if (ratio >= need - 0.02) inView = true;
          else if (ratio < need - 0.005) inView = false;
          foot.markDirty();
        },
        { threshold: [0, need * 0.8, need, 1] },
      );
      io.observe(host);
    } else inView = true;
  }

  const busy = tideBusy();
  if (busy) busyUntil = now + RETURN_MS;
  const want = inView && (motion ? now >= busyUntil : !busy);
  wanted = want;
  const dt = lastNow ? Math.min(MAX_DT_MS, now - lastNow) : 16;
  lastNow = now;
  clock = advanceClock(clock, dt, want, motion);
  sink = motion ? advanceSink(sink, dt, want) : 0;
  drop = coverageDrop(field.horizonRow, coverage);
  if (clock <= 0) return {};
  if (motion && (!want || clock < FULL_MS)) foot.markDirty();

  const { columns, rows } = field;
  const lay = place(foot, small);
  const base = lay.base - drop;
  if (mold.length !== columns * rows) mold = new Int8Array(columns * rows);
  mold.fill(0);
  for (const [x, k, delay] of lay.ink) {
    const y = base + k;
    if (y < 0) continue;
    const at = cellThreshold(delay, k, lay.height, sink);
    if (x >= columns || y >= rows || at > clock) continue;
    const hot = popLevel(clock - at, want);
    mold[y * columns + x] = hot ? 10 + hot : 1;
  }
  const shore = { from: lay.x0, to: lay.x1, row: base + lay.wade, strength: clock / FULL_MS };
  return { mold, shore };
}
