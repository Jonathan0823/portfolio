// The lava a mascot drags with it in the hero show, drawn as square cells in the lava's colours: the neck it hangs from
// as it slides out, the trail behind it as it falls, and the bead that pinches off when it lets go; and drawActor, which
// draws one whole mascot with that lava and its marks.
import { DROPLET_S, type Droplet } from './hero-fall';
import type { Actor } from './hero-actor';
import type { Look } from './hero-look';
import { drawDizzyStars, drawPanicMark } from './hero-marks';
import { drawMascot, type View } from './mascot-draw';
import type { Pose } from './mascot-motion';

const HOT = ['#FFC43C', '#FF7A28', '#E5484D'];

/** a neck of lava from the surface (lavaY) down to the top of a body (topY), in the column of x, the body's middle */
export function drawNeck(ctx: CanvasRenderingContext2D, x: number, lavaY: number, topY: number, cell: number): void {
  const gx = Math.round((x - cell / 2) / cell) * cell;
  ctx.fillStyle = HOT[2];
  ctx.fillRect(gx - cell, lavaY - cell, cell * 3, cell);
  for (let y = lavaY, j = 0; y < topY + cell; y += cell, j++) {
    ctx.globalAlpha = Math.max(0.2, 1 - (topY - lavaY) / (cell * 9));
    ctx.fillStyle = HOT[2 - Math.min(2, j)];
    ctx.fillRect(gx, y, cell, cell);
  }
  ctx.globalAlpha = 1;
}

/** three fading cells of lava streaming up from the head of a falling body */
export function drawTrail(ctx: CanvasRenderingContext2D, x: number, topY: number, cell: number): void {
  const gx = Math.round((x - cell / 2) / cell) * cell;
  for (let i = 1; i <= 3; i++) {
    ctx.globalAlpha = 1 - i * 0.28;
    ctx.fillStyle = HOT[i - 1];
    ctx.fillRect(gx, topY - i * cell, cell, cell);
  }
  ctx.globalAlpha = 1;
}

/** the pinched-off bead, two cells that fade as it falls */
export function drawDroplet(ctx: CanvasRenderingContext2D, x: number, d: Droplet, cell: number): void {
  const gx = Math.round((x - cell / 2) / cell) * cell;
  for (let i = 0; i < 2; i++) {
    ctx.globalAlpha = (1 - d.age / DROPLET_S) * (1 - i * 0.3);
    ctx.fillStyle = HOT[i === 0 ? 1 : 2];
    ctx.fillRect(gx, d.y + (1 - i) * cell, cell, cell);
  }
  ctx.globalAlpha = 1;
}

export interface ActorStage {
  /** the mascot's size, px, and the size of a half cell */
  w: number;
  h: number;
  unit: number;
  cell: number;
  /** the size of the stage, px */
  stageW: number;
  stageH: number;
  view: View;
  /** it is dizzy now or was a moment ago, so its stars are still drawn on the frame the mode changes */
  dizzy: boolean;
}

/** one pose, reused so that drawing allocates nothing */
const pose: Pose = { P: 0, F: 0, sx: 1, sy: 1, tilt: 0, leg: 0 };

/** a mascot with the lava it drags along and the marks over its head; coming out of the lava only what is below it shows */
export function drawActor(ctx: CanvasRenderingContext2D, a: Actor, look: Look, s: ActorStage): void {
  const cx = a.x + s.w / 2;
  if (look.neck) drawNeck(ctx, cx, a.lavaY, a.y - s.h, s.cell);
  if (look.droplet) drawDroplet(ctx, cx, look.droplet, s.cell);
  if (look.trail !== null) drawTrail(ctx, cx, look.trail - s.h, s.cell);
  const oozing = a.mode === 'ooze';
  if (oozing) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, a.lavaY, s.stageW, s.stageH);
    ctx.clip();
  }
  pose.P = (a.x + look.jx) / s.unit;
  pose.F = ((s.stageH - (a.y - look.lift)) * 2) / s.cell;
  pose.sx = a.sx;
  pose.sy = a.sy;
  pose.tilt = look.tilt;
  pose.leg = a.leg;
  drawMascot(ctx, a.sprite, pose, s.view, look.blink);
  if (oozing) ctx.restore();
  if (s.dizzy) drawDizzyStars(ctx, cx, a.y - look.lift - s.h, a.t);
  if (look.panic) drawPanicMark(ctx, cx, a.y - look.lift - s.h, a.t);
}
