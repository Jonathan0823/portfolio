// Draws the headline letter by letter on the hero show's canvas, each where the browser put it, turned, lifted, and
// squashed or bent about its base when it has been stood on or shoved.
import type { Letter } from './hero-headline';
import { deformMatrix, isDeformed } from './letter-spring';

/** the ink of a letter sits this far (in font sizes) above its baseline centre; the letter turns about that point */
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
    // down to the baseline, so a squashed or bent letter keeps its base planted
    ctx.translate(0, l.fs * CENTRE);
    ctx.transform(...deformMatrix(l), 0, 0);
    ctx.fillText(l.ch, l.x - cx, 0);
  } else ctx.fillText(l.ch, l.x - cx, l.baseline - cy);
  ctx.restore();
}

export function drawLetters(ctx: CanvasRenderingContext2D, letters: Letter[]): void {
  for (const l of letters) drawLetter(ctx, l);
}
