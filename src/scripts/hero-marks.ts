// The little marks drawn over a mascot's head in the hero show: the red "!" of a panic and the stars a hard landing leaves.
const RED = '#E5484D';
const GOLD = '#FFC43C';
const STARS = 3;
const STAR_ORBIT_PX = 24;
const STAR_SQUASH = 6;
const STAR_RAD_PER_S = 9;
const PANIC_FLASH_S = 0.14;

/** three stars circling above a head centred at cx, whose top is at y, t seconds into being dizzy */
export function drawDizzyStars(ctx: CanvasRenderingContext2D, cx: number, y: number, t: number): void {
  ctx.fillStyle = GOLD;
  for (let i = 0; i < STARS; i++) {
    const ang = t * STAR_RAD_PER_S + (i * Math.PI * 2) / STARS;
    const sx = Math.round(cx + Math.cos(ang) * STAR_ORBIT_PX);
    const sy = Math.round(y - 6 + Math.sin(ang) * STAR_SQUASH);
    ctx.fillRect(sx - 1, sy - 4, 3, 9);
    ctx.fillRect(sx - 4, sy - 1, 9, 3);
  }
}

/** a flashing red "!" above a head centred at cx, whose top is at y, t seconds into the panic */
export function drawPanicMark(ctx: CanvasRenderingContext2D, cx: number, y: number, t: number): void {
  if (Math.floor(t / PANIC_FLASH_S) % 2 !== 0) return;
  const bx = Math.round(cx - 3);
  const by = y - 28;
  ctx.fillStyle = RED;
  ctx.fillRect(bx, by, 6, 14);
  ctx.fillRect(bx, by + 19, 6, 6);
}
