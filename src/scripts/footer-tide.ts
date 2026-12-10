import { BITMAPS, type GlyphName } from './glyph-model';
import { prefersReducedMotion } from './motion';
import type { HeroField } from './hero-field';

export const tideSwell = {
  rows: new Float32Array(0),
  stamp: new Float32Array(0),
  cap: 0,
};
export const FOOT_BLEED = 320;

const RISE_MS = 340;
const EBB_MS = 720;
const OVER_TOP = 4;
const SIDE_MARGIN = 3;
const DOME = 3;
const CHOP_ROOM = 2;
const LOGO_COOL = 0.46;
const LOGO_HOT = 0.92;
const COOL_MS = 280;
const LEAVE_GRACE_MS = 160;
const HEAD_CLEAR = 3;
const SKY_GAP = 4;
const LOGOS: GlyphName[] = ['mail', 'git', 'linkedin', 'resume'];

interface Placed {
  cells: Array<[number, number]>;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function crestRow(x: number, left: number, right: number, crest: number, dome: number): number {
  const u = Math.min(1, Math.abs(x - (left + right) / 2) / ((right - left) / 2));
  return crest - dome * u * u;
}

export function mountFooterTide(foot: HeroField): () => void {
  const buttons = [...document.querySelectorAll<HTMLAnchorElement>('#contact a[data-pixel-btn]')];
  const nameFor = (a: HTMLAnchorElement): GlyphName =>
    a.href.startsWith('mailto:')
      ? 'mail'
      : /github/.test(a.href)
        ? 'git'
        : /linkedin/.test(a.href)
          ? 'linkedin'
          : 'resume';

  let level = 0,
    goal = 0,
    raf = 0;
  let from = 0,
    start = 0,
    duration = 0;
  let logo: (Placed & { shownAt: number }) | null = null;
  let wanted: GlyphName | null = null;
  let swapPending = false;

  const rowsOf = (name: GlyphName) => BITMAPS[name].rows;

  const head = (to: number, now: number) => {
    if (to === goal && duration) return;
    from = level;
    goal = to;
    start = now;
    duration = Math.abs(to - from) * (to > from ? RISE_MS : EBB_MS);
  };
  const easeOut = (t: number) => 1 - (1 - t) ** 3;
  const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

  const ceiling = (): number => {
    const field = foot.field();
    const above = document.querySelector('#contact h2')?.getBoundingClientRect().bottom;
    if (above === undefined || !Number.isFinite(above)) return field.rows - 1;
    const gap = foot.rect().bottom - above;
    return Math.max(0, Math.min(field.rows - 1, Math.floor(gap / field.cellSize) - HEAD_CLEAR));
  };
  const skyline = () => Math.round(foot.field().hostRows * 0.92) + SKY_GAP;

  const place = (name: GlyphName): Placed => {
    const field = foot.field();
    const rect = foot.rect();
    const bitmap = rowsOf(name);
    const h = bitmap.length,
      w = bitmap[0].length;
    const buttonsRight = Math.max(...buttons.map((b) => b.getBoundingClientRect().right)) - rect.left;
    const centerPx = Math.min(
      rect.width - 96 - (w * field.cellSize) / 2,
      Math.max(buttonsRight + 200, rect.width * 0.8),
    );
    const left = Math.round(centerPx / field.cellSize - w / 2);
    const bottom = Math.max(
      0,
      Math.min(field.rows - h - OVER_TOP - 1, skyline(), ceiling() - OVER_TOP - CHOP_ROOM - h + 1),
    );
    const cells: Array<[number, number]> = [];
    bitmap.forEach((row, i) =>
      [...row].forEach((c, j) => {
        if (c === '#') cells.push([left + j, bottom + (h - 1 - i)]);
      }),
    );
    return { cells, left, right: left + w - 1, top: bottom + h - 1, bottom };
  };

  const frame = (now: number) => {
    raf = 0;
    const field = foot.field();
    const cells = field.columns * field.rows;
    if (tideSwell.rows.length !== field.columns) {
      tideSwell.rows = new Float32Array(field.columns);
    }
    if (tideSwell.stamp.length !== cells) tideSwell.stamp = new Float32Array(cells);

    const t = duration ? Math.min(1, Math.max(0, (now - start) / duration)) : 1;
    const rising = goal > from;
    level = from + (goal - from) * (rising ? easeOut(t) : easeInOut(t));
    if (t >= 1) duration = 0;
    if (swapPending && level >= goal && goal === 1) {
      logo = wanted ? { ...place(wanted), shownAt: Infinity } : null;
      swapPending = false;
      head(0, now);
    }

    const extent = LOGOS.map(place);
    const left = Math.min(...extent.map((s) => s.left)) - SIDE_MARGIN;
    const right = Math.max(...extent.map((s) => s.right)) + SIDE_MARGIN;
    const crestTop = Math.min(Math.max(...extent.map((s) => s.top)) + OVER_TOP + DOME, ceiling() - CHOP_ROOM);
    const shoulder = (right - left) * 0.35;
    const dip = logo ? Math.min(0, logo.bottom - 2 - (field.horizonRow + field.hostRows * 0.22)) : 0;
    const dipShoulder = logo ? (logo.right - logo.left) * 0.35 : 1;
    for (let x = 0; x < field.columns; x++) {
      const out = x < left ? left - x : x > right ? x - right : 0;
      const falloff = out ? Math.exp(-((out / shoulder) ** 2)) : 1;
      const chop = Math.sin(x * 0.7 + now * 0.012) * 1.2 * level;
      const surface = crestRow(x, left, right, crestTop, DOME);
      const wave = Math.max(0, ((surface - field.horizonRow) * falloff + chop) * level);
      const beside = logo ? (x < logo.left - 1 ? logo.left - 1 - x : x > logo.right + 1 ? x - logo.right - 1 : 0) : 0;
      tideSwell.rows[x] = wave + dip * Math.exp(-((beside / dipShoulder) ** 2)) * (1 - level);
    }

    tideSwell.cap = ceiling();
    tideSwell.stamp.fill(0);
    if (logo) {
      if (level === 0 && logo.shownAt === Infinity) logo.shownAt = now;
      const cool = Math.min(1, Math.max(0, (now - logo.shownAt) / COOL_MS));
      const heat = LOGO_HOT + (LOGO_COOL - LOGO_HOT) * cool * cool * (3 - 2 * cool);
      for (let y = Math.max(0, logo.bottom - 1); y <= Math.min(field.rows - 1, logo.top + 1); y++)
        for (let x = Math.max(0, logo.left - 1); x <= Math.min(field.columns - 1, logo.right + 1); x++)
          tideSwell.stamp[y * field.columns + x] = -1;
      for (const [x, y] of logo.cells)
        if (x >= 0 && x < field.columns && y >= 0 && y < field.rows) tideSwell.stamp[y * field.columns + x] = heat;
    }
    foot.markDirty();
    const settled = level === 0 && goal === 0 && !duration;
    const cooling = !!logo && now - logo.shownAt < COOL_MS;
    if (!settled || cooling) raf = requestAnimationFrame(frame);
  };
  const run = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  let leaveTimer = 0;
  const submerge = (next: GlyphName | null) => {
    clearTimeout(leaveTimer);
    if (prefersReducedMotion()) {
      logo = next ? { ...place(next), shownAt: -Infinity } : null;
      swapPending = false;
      level = goal = from = duration = 0;
      run();
      return;
    }
    wanted = next;
    swapPending = true;
    head(1, performance.now());
    run();
  };
  const events = new AbortController();
  const { signal } = events;
  for (const button of buttons) {
    const name = nameFor(button);
    button.addEventListener('mouseenter', () => submerge(name), { signal });
    button.addEventListener('focus', () => submerge(name), { signal });
    const leave = () => {
      clearTimeout(leaveTimer);
      leaveTimer = window.setTimeout(() => submerge(null), LEAVE_GRACE_MS);
    };
    button.addEventListener('mouseleave', leave, { signal });
    button.addEventListener('blur', leave, { signal });
  }
  return () => {
    events.abort();
    clearTimeout(leaveTimer);
    cancelAnimationFrame(raf);
    tideSwell.rows.fill(0);
    tideSwell.stamp.fill(0);
    tideSwell.cap = 0;
    foot.markDirty();
  };
}
