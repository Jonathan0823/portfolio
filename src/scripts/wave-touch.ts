import { sloshWave, tapWave } from './surface-wave';
import { pointOnField, type MountWaveInput } from './surface-waves';
import type { HeroField } from './hero-field';

const SPEED_EASE = 0.5;
const SLOSH_MIN = 0.15;
const SLOSH_GAIN = 0.12;
const SETTLE_MS = 200;

export const touchInput: MountWaveInput = (wake) => {
  let taps: Array<{ x: number; y: number }> = [];
  let lastY = window.scrollY,
    lastTime = 0,
    speed = 0,
    scrolledAt = -Infinity;
  let jolt = 0,
    phase = 0,
    frameTaps: Array<{ x: number; y: number }> = [],
    frameId = 0;
  const given = new Map<HeroField, number>();

  const onDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    taps.push({ x: e.clientX, y: e.clientY });
    wake();
  };
  const onScroll = () => {
    scrolledAt = performance.now();
    wake();
  };
  window.addEventListener('pointerdown', onDown, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });

  return {
    frame(now) {
      const elapsed = lastTime ? now - lastTime : 16;
      lastTime = now;
      const raw = (window.scrollY - lastY) / Math.max(1, elapsed);
      lastY = window.scrollY;
      const eased = speed + (raw - speed) * SPEED_EASE;
      const change = eased - speed;
      speed = eased;
      jolt = Math.abs(change) > SLOSH_MIN ? change : 0;
      phase = now / 300;
      frameTaps = taps;
      taps = [];
      frameId++;
    },
    step(field, wave) {
      if ((!jolt && !frameTaps.length) || given.get(field) === frameId) return;
      given.set(field, frameId);
      const rect = field.rect();
      if (jolt && rect.bottom > 0 && rect.top < window.innerHeight)
        sloshWave(wave, (field.flipped ? -1 : 1) * jolt * SLOSH_GAIN, phase);
      for (const tap of frameTaps) {
        const { column, outside } = pointOnField(field, tap.x, tap.y);
        tapWave(wave, column, outside);
      }
    },
    busy(now) {
      if (now - scrolledAt < SETTLE_MS || Math.abs(speed) > 0.05) return true;
      lastTime = 0;
      speed = 0;
      return false;
    },
    stop() {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('scroll', onScroll);
    },
  };
};
