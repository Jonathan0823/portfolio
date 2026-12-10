import type { Letter } from './hero-headline';
import { deformMatrix, isDeformed } from './letter-spring';

const CENTRE = 0.3;

export function drawLetter(ctx: CanvasRenderingContext2D, l: Letter): void {
  const cx = l.x + l.w / 2;
  const cy = l.baseline - l.fs * CENTRE;
  ctx.save();
  ctx.translate(cx, cy + l.dy);
  ctx.rotate(l.rot);
  ctx.font = l.font;
  ctx.fillStyle = l.color;
  if (isDeformed(l)) {
    ctx.translate(0, l.fs * CENTRE);
    ctx.transform(...deformMatrix(l), 0, 0);
    ctx.fillText(l.ch, l.x - cx, 0);
  } else ctx.fillText(l.ch, l.x - cx, l.baseline - cy);
  ctx.restore();
}

export function drawLetters(ctx: CanvasRenderingContext2D, letters: Letter[]): void {
  for (const l of letters) drawLetter(ctx, l);
}
