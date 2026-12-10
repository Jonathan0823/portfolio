import { HEAT_PALETTE, hash } from './pixel-math';
import { FEEDBACK_CELL, chargeAt, clampLevel, moteRadius } from './cursor-math';
import { createOverlay } from './pixel-overlay';
import type { PixelPointer } from './pixel-pointer';

const REACH_CELLS = 18;
const MOTES = 10;
const DEFLATE_MS = 150;

export interface ChargeResult {
  held: number;
  charge: number;
  cancelled: boolean;
}

export interface Charger {
  release(): ChargeResult;
  cancel(): void;
  dispose(): void;
}

interface Mote {
  angle: number;
  progress: number;
  speed: number;
  seen: boolean;
  ox: number;
  oy: number;
}

export function startCharge(pointer: PixelPointer, at: () => { x: number; y: number }): Charger {
  const start = performance.now();
  const size = REACH_CELLS * 2 * FEEDBACK_CELL;
  const first = at();
  const overlay = createOverlay(first.x, first.y, size);
  const { ctx, plot } = overlay;
  let serial = 0;
  const motes: Mote[] = Array.from({ length: MOTES }, (_, i) => ({
    angle: hash(i, 1, 11) * Math.PI * 2,
    progress: hash(i, 2, 11),
    speed: 0.7 + hash(i, 3, 11) * 0.6,
    seen: false,
    ox: 0,
    oy: 0,
  }));
  let raf = 0,
    last = start,
    charge = 0,
    state: 'live' | 'deflate' | 'dead' = 'live',
    cancelAt = 0,
    cancelFrom = 0,
    jitterAt = 0,
    jitterX = 0,
    jitterY = 0;

  const end = () => {
    state = 'dead';
    cancelAnimationFrame(raf);
    overlay.remove();
    pointer.setCharge(0);
  };

  const step = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const p = at();
    overlay.place(p.x, p.y);
    const { cx, cy } = overlay;
    ctx.clearRect(0, 0, size, size);
    if (state === 'live') {
      charge = chargeAt(now - start);
      if (charge >= 1 && now - jitterAt > 45) {
        jitterAt = now;
        jitterX = Math.round(hash(now, 1, 21) * 2 - 1);
        jitterY = Math.round(hash(now, 2, 21) * 2 - 1);
      }
      pointer.setCharge(charge, charge >= 1 ? jitterX : 0, charge >= 1 ? jitterY : 0);
      if (charge > 0) {
        const active = 6 + Math.round(4 * charge);
        for (let i = 0; i < active; i++) {
          const m = motes[i];
          m.progress += dt * m.speed * (0.6 + 2.4 * charge);
          if (m.progress >= 1) {
            m.progress -= 1;
            m.angle = hash(i, ++serial, 12) * Math.PI * 2;
          }
          const r = moteRadius(m.progress);
          m.ox = Math.cos(m.angle) * r;
          m.oy = Math.sin(m.angle) * r;
          m.seen = true;
          plot(
            cx + Math.round(m.ox),
            cy + Math.round(m.oy),
            HEAT_PALETTE[clampLevel(1 + charge * 3 + m.progress * 1.5)],
          );
        }
        if (charge >= 1) {
          const centre = pointer.haloOffset();
          const pulse = Math.sin((now - start) / 90) * 0.5 + 0.5;
          const radius = 6 + Math.round(pulse);
          for (let gy = -radius - 1; gy <= radius + 1; gy++) {
            for (let gx = -radius - 1; gx <= radius + 1; gx++) {
              if (Math.abs(Math.hypot(gx, gy) - radius) > 0.5 || (gx + gy) % 2 !== 0) continue;
              plot(cx + centre.x + gx, cy + centre.y + gy, HEAT_PALETTE[pulse > 0.5 ? 5 : 4]);
            }
          }
        }
      }
    } else if (state === 'deflate') {
      const u = Math.min(1, (now - cancelAt) / DEFLATE_MS);
      pointer.setCharge(cancelFrom * (1 - u));
      ctx.globalAlpha = 1 - u;
      for (const m of motes) {
        if (!m.seen) continue;
        const k = 1 + u * 2.5;
        plot(
          cx + Math.round(m.ox * k + Math.cos(m.angle) * u * 6),
          cy + Math.round(m.oy * k + Math.sin(m.angle) * u * 6),
          HEAT_PALETTE[2],
        );
      }
      ctx.globalAlpha = 1;
      if (u >= 1) return end();
    }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);

  return {
    release() {
      const now = performance.now();
      const held = now - start;
      const cancelled = state !== 'live';
      const result: ChargeResult = { held, charge: cancelled ? 0 : chargeAt(held), cancelled };
      if (!cancelled && result.charge > 0) pointer.pop();
      end();
      return result;
    },
    cancel() {
      if (state !== 'live') return;
      state = 'deflate';
      cancelAt = performance.now();
      cancelFrom = charge;
    },
    dispose: end,
  };
}
