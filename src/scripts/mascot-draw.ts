import type { Pose } from './mascot-motion';
import type { Drawn } from './mascot-particles';
import type { MascotSprite, Rect } from './mascot-sprites';

export interface View {
  cell: number;
  base: number;
  wade: number;
  height: number;
  pixel?: number;
}

const SEAM_BLEED = 0.6;

const feetPx = (v: View, pose: Pose) => v.base * v.cell + (pose.F * v.cell) / 2;
const lavaPx = (v: View) => (v.base + v.wade + 1) * v.cell;

export function drawMascot(
  ctx: CanvasRenderingContext2D,
  sprite: MascotSprite,
  pose: Pose,
  v: View,
  blink: boolean,
): void {
  const grid = v.cell / 2;
  const unit = v.pixel ?? grid;
  const bottom = v.height - feetPx(v, pose);
  const surface = v.height - lavaPx(v);
  if (surface <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, ctx.canvas.width, surface);
  ctx.clip();
  ctx.translate(pose.P * grid + (sprite.width * grid) / 2, bottom);
  if (pose.tilt) ctx.rotate((pose.tilt * Math.PI) / 180);
  ctx.scale(pose.sx, pose.sy);
  const at = (r: Rect) => [
    r.x * unit - (sprite.width * unit) / 2,
    (r.y - sprite.height) * unit,
    r.w * unit,
    r.h * unit,
  ];
  const fill = (r: Rect) => {
    ctx.fillStyle = r.color;
    ctx.fillRect(...(at(r) as [number, number, number, number]));
  };
  const solid = [...sprite.body, ...(sprite.legs[pose.leg] ?? [])];
  for (const color of new Set(solid.map((r) => r.color))) {
    ctx.beginPath();
    for (const r of solid) if (r.color === color) ctx.rect(...(at(r) as [number, number, number, number]));
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = SEAM_BLEED;
    ctx.fill();
    ctx.stroke();
  }
  if (blink) [...sprite.lids, ...sprite.squint].forEach(fill);
  else sprite.eyes.forEach(fill);
  ctx.restore();
}

export function drawParticle(ctx: CanvasRenderingContext2D, d: Drawn, v: View): void {
  const px = d.size * v.cell;
  ctx.globalAlpha = d.alpha;
  ctx.fillStyle = d.color;
  ctx.fillRect(d.x * v.cell + (v.cell - px) / 2, v.height - (d.y + 1) * v.cell + (v.cell - px) / 2, px, px);
  ctx.globalAlpha = 1;
}

export function hits(sprite: MascotSprite, pose: Pose, v: View, x: number, y: number, slop: number): boolean {
  const grid = v.cell / 2;
  const unit = v.pixel ?? grid;
  const bottom = v.height - feetPx(v, pose);
  const left = pose.P * grid + (sprite.width * (grid - unit)) / 2;
  return (
    x >= left - slop &&
    x <= left + sprite.width * unit + slop &&
    y >= bottom - sprite.height * unit - slop &&
    y <= bottom + slop
  );
}
