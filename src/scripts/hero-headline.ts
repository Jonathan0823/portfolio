import { newSpring, type Spring } from './letter-spring';

export interface Glyph {
  ch: string;
  x: number;
  w: number;
  baseline: number;
  fs: number;
  font: string;
  color: string;
  line: number;
  top: number;
  bottom: number;
}
export type Letter = Glyph & Spring;

export interface Headline {
  letters: Letter[];
  lines: Letter[][];
}

const INK = 100;

export function inkTop(rgba: Uint8ClampedArray, w: number, y0: number, dpr: number): number | null {
  for (let py = 0; py < rgba.length / 4 / w; py++)
    for (let px = 0; px < w; px++) if (rgba[(py * w + px) * 4 + 3] > INK) return y0 + py / dpr;
  return null;
}

export function groupLines(letters: Letter[]): Letter[][] {
  const sorted = [...letters].sort((a, b) => a.baseline - b.baseline);
  let line = -1;
  let prev = -Infinity;
  for (const l of sorted) {
    if (l.baseline - prev > 8) line++;
    l.line = line;
    prev = l.baseline;
  }
  return Array.from({ length: line + 1 }, (_, i) => letters.filter((l) => l.line === i).sort((a, b) => a.x - b.x));
}

export function inkBottom(rgba: Uint8ClampedArray, w: number, y0: number, dpr: number): number | null {
  for (let py = rgba.length / 4 / w - 1; py >= 0; py--)
    for (let px = 0; px < w; px++) if (rgba[(py * w + px) * 4 + 3] > INK) return y0 + (py + 1) / dpr;
  return null;
}

export function measureHeadline(h1: HTMLElement, origin: DOMRect, dpr: number): Headline {
  const raster = document.createElement('canvas');
  raster.width = Math.round(origin.width * dpr);
  raster.height = Math.round(origin.height * dpr);
  const ctx = raster.getContext('2d', { willReadFrequently: true })!;
  ctx.scale(dpr, dpr);
  const letters: Letter[] = [];
  const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = (n as Text).parentElement!;
    if (el.closest('.sr-only')) continue;
    const st = getComputedStyle(el);
    const font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
    ctx.font = font;
    const text = (n as Text).data;
    for (let i = 0; i < text.length; i++) {
      if (!text[i].trim()) continue;
      const range = document.createRange();
      range.setStart(n, i);
      range.setEnd(n, i + 1);
      const rect = range.getClientRects()[0];
      if (!rect) continue;
      const baseline = rect.top - origin.top + ctx.measureText(text[i]).fontBoundingBoxAscent;
      letters.push({
        ch: text[i],
        x: rect.left - origin.left,
        w: rect.width,
        baseline,
        fs: parseFloat(st.fontSize),
        font,
        color: st.color,
        line: 0,
        top: baseline,
        bottom: baseline,
        ...newSpring(),
      });
    }
  }
  const lines = groupLines(letters);
  for (const l of letters) {
    ctx.clearRect(0, 0, origin.width, origin.height);
    ctx.font = l.font;
    ctx.fillStyle = '#000';
    ctx.fillText(l.ch, l.x, l.baseline);
    const y0 = Math.max(0, Math.floor((l.baseline - l.fs) * dpr));
    const x0 = Math.max(0, Math.floor(l.x * dpr));
    const w = Math.max(1, Math.min(raster.width - x0, Math.ceil(l.w * dpr)));
    const ink = ctx.getImageData(x0, y0, w, Math.ceil(l.fs * 1.4 * dpr)).data;
    const top = inkTop(ink, w, y0 / dpr, dpr);
    if (top !== null) l.top = top;
    const bottom = inkBottom(ink, w, y0 / dpr, dpr);
    if (bottom !== null) l.bottom = bottom;
  }
  return { letters, lines };
}
