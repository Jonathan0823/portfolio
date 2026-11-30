// The hero show's sparks: bursts and dust where a mascot lands, glints where a letter is put straight, the ring that
// closes in while a blast charges, and the shockwave that leaves when it is let go. Drawn as square pixels in the lava's colours.

const HOT = ['#FFC43C', '#FF7A28', '#E5484D'];
const PIXEL = 5;
const SPARK_S = 0.5;
const WAVE_S = 0.45;
/** dust slides sideways and fades over this long, and glints fly out and fade over this long (seconds) */
const DUST_S = 0.45;
const GLINT_S = 0.2;
const DUST = ['#CFC6B8', '#B8AFA2', '#D9D0BF'];
/** a glint's four pixels fly out in these directions, this far (px), starting this far above the letter */
const GLINT_DIRECTIONS = [
  [-1, -0.6],
  [1, -0.6],
  [-0.4, -1],
  [0.4, -1],
];
const GLINT_REACH = 18;
const GLINT_LIFT = 4;

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  c: string;
}
interface Dust {
  x: number;
  y: number;
  dir: 1 | -1;
  travel: number;
  born: number;
  c: string;
}
interface Glint {
  x: number;
  y: number;
  dx: number;
  dy: number;
  born: number;
}
interface Wave {
  x: number;
  y: number;
  born: number;
  charge: number;
}

export interface Sparks {
  /** n sparks thrown up from a point */
  burst(x: number, y: number, n: number, now: number): void;
  /** n puffs of dust sliding out sideways, to both sides, from a point */
  dust(x: number, y: number, n: number, now: number): void;
  /** four pixels of light flashing outward from a point, where a letter has been put straight */
  glint(x: number, y: number, now: number): void;
  /** the shockwave and the sparks thrown out in every direction by a blast */
  blast(x: number, y: number, charge: number, now: number): void;
  draw(ctx: CanvasRenderingContext2D, now: number): void;
  /** the ring that closes in on the pointer while charging */
  drawCharge(ctx: CanvasRenderingContext2D, x: number, y: number, charge: number, now: number): void;
  /** anything still to draw, so the show cannot rest */
  busy(): boolean;
}

const rnd = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
const snap = (v: number) => Math.round(v / PIXEL) * PIXEL;

export function createSparks(): Sparks {
  const sparks: Spark[] = [];
  const waves: Wave[] = [];
  const dusts: Dust[] = [];
  const glints: Glint[] = [];
  return {
    dust(x, y, n, now) {
      for (const dir of [-1, 1] as const)
        for (let i = 0; i < n; i++)
          dusts.push({ x, y: y - rnd(0, 6), dir, travel: rnd(30, 90), born: now, c: DUST[i % 3] });
    },
    glint(x, y, now) {
      for (const [dx, dy] of GLINT_DIRECTIONS) glints.push({ x, y, dx, dy, born: now });
    },
    burst(x, y, n, now) {
      for (let i = 0; i < n; i++)
        sparks.push({ x, y, vx: rnd(-130, 130), vy: -rnd(100, 300), born: now, c: HOT[i % 3] });
    },
    blast(x, y, charge, now) {
      waves.push({ x, y, born: now, charge });
      const n = 10 + Math.round(charge * 22);
      const power = 0.4 + 0.6 * charge;
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + rnd(-0.1, 0.1);
        const speed = rnd(200, 520) * (0.6 + power);
        sparks.push({
          x,
          y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 80,
          born: now,
          c: HOT[i % 3],
        });
      }
    },
    drawCharge(ctx, x, y, charge, now) {
      const radius = 64 - 46 * charge;
      ctx.fillStyle = HOT[charge < 0.4 ? 0 : charge < 0.8 ? 1 : 2];
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + now / 300;
        const jitter = charge > 0.9 ? rnd(-2, 2) : 0;
        ctx.fillRect(
          Math.round(x + Math.cos(ang) * radius + jitter - 2),
          Math.round(y + Math.sin(ang) * radius + jitter - 2),
          PIXEL,
          PIXEL,
        );
      }
    },
    draw(ctx, now) {
      for (let i = waves.length - 1; i >= 0; i--) {
        const w = waves[i];
        const age = (now - w.born) / 1000;
        if (age > WAVE_S) {
          waves.splice(i, 1);
          continue;
        }
        const r = age * 820 * (0.6 + 0.4 * w.charge);
        ctx.globalAlpha = 1 - age / WAVE_S;
        ctx.fillStyle = HOT[Math.min(2, Math.floor(age / 0.15))];
        const n = Math.min(70, Math.round(r / 6) + 8);
        for (let k = 0; k < n; k++) {
          const ang = (k / n) * Math.PI * 2;
          ctx.fillRect(snap(w.x + Math.cos(ang) * r), snap(w.y + Math.sin(ang) * r), PIXEL, PIXEL);
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        const age = (now - s.born) / 1000;
        if (age > SPARK_S) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = 1 - age / SPARK_S;
        ctx.fillStyle = s.c;
        ctx.fillRect(snap(s.x + s.vx * age), snap(s.y + s.vy * age + 700 * age * age), PIXEL, PIXEL);
      }
      for (let i = dusts.length - 1; i >= 0; i--) {
        const s = dusts[i];
        const p = (now - s.born) / 1000 / DUST_S;
        if (p > 1) {
          dusts.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = 1 - p;
        ctx.fillStyle = s.c;
        // quick at first, then slowing to a stop
        ctx.fillRect(snap(s.x + s.dir * s.travel * (1 - (1 - p) * (1 - p))), snap(s.y), PIXEL, PIXEL);
      }
      for (let i = glints.length - 1; i >= 0; i--) {
        const gl = glints[i];
        const p = (now - gl.born) / 1000 / GLINT_S;
        if (p > 1) {
          glints.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = 1 - p;
        ctx.fillStyle = HOT[0];
        ctx.fillRect(
          snap(gl.x + gl.dx * GLINT_REACH * p),
          snap(gl.y + gl.dy * GLINT_REACH * p - GLINT_LIFT),
          PIXEL,
          PIXEL,
        );
      }
      ctx.globalAlpha = 1;
    },
    busy: () => sparks.length > 0 || waves.length > 0 || dusts.length > 0 || glints.length > 0,
  };
}
