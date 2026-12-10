const OVERLAP = 0.5;

export function paintCell(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, alpha = 1): void {
  ctx.globalAlpha = alpha;
  const size = alpha < 1 ? cell : cell + OVERLAP;
  ctx.fillRect(x, y, size, size);
}
