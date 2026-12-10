import type { HeroField } from './hero-field';
import type { FieldShape } from './pixel-math';
import { FALL_MS, placeDrop, type LooseDrop, type PlacedDrop } from './loose-drops';
import {
  CALM,
  WAVE_STEP_MS,
  createWave,
  shedColumns,
  stepWave,
  waveMoving,
  waveUnder,
  type SurfaceWave,
  type WaveUnder,
} from './surface-wave';

const SHED_FALL = 10;
const FLOOR_SHARE = 0.84;
const MAX_STEPS = 8;

export interface SurfaceWaves {
  shape(field: HeroField): Pick<FieldShape, 'wave' | 'loose'>;
  under(field: HeroField, from: number, to: number): WaveUnder;
  stop(): void;
}

export interface WaveInput {
  frame?(now: number): void;
  step?(field: HeroField, wave: SurfaceWave): void;
  busy?(now: number): boolean;
  stop(): void;
}

export type MountWaveInput = (wake: () => void) => WaveInput;

export function combineInputs(...mounts: MountWaveInput[]): MountWaveInput {
  return (wake) => {
    const inputs = mounts.map((mount) => mount(wake));
    return {
      frame(now) {
        for (const input of inputs) input.frame?.(now);
      },
      step(field, wave) {
        for (const input of inputs) input.step?.(field, wave);
      },
      busy(now) {
        let busy = false;
        for (const input of inputs) busy = (input.busy?.(now) ?? false) || busy;
        return busy;
      },
      stop() {
        for (const input of inputs) input.stop();
      },
    };
  };
}

export function pointOnField(field: HeroField, x: number, y: number): { column: number; outside: number } {
  const f = field.field();
  const rect = field.rect();
  const column = (x - rect.left) / f.cellSize;
  const row = (field.flipped ? rect.bottom - y : y - rect.top) / f.cellSize;
  const at = Math.max(0, Math.min(f.columns - 1, Math.round(column)));
  return { column, outside: row - f.surface[at] };
}

interface Surface {
  wave: SurfaceWave;
  loose: LooseDrop[];
}

export function mountSurfaceWaves(fields: HeroField[], mountInput: MountWaveInput): SurfaceWaves {
  const surfaces = new Map<HeroField, Surface>(fields.map((f) => [f, { wave: createWave(0), loose: [] }]));
  let raf = 0,
    last = 0,
    carry = 0;

  const fit = (field: HeroField, s: Surface) => {
    const columns = field.field().columns;
    if (s.wave.height.length !== columns) s.wave = createWave(columns);
    return s.wave;
  };

  const shed = (field: HeroField, s: Surface, now: number) => {
    const f = field.field();
    const floor = Math.floor(f.hostRows * FLOOR_SHARE);
    for (const x of shedColumns(s.wave, now)) {
      const from = Math.floor(Math.min(f.surface[x], f.surface[x + 1]));
      const to = Math.min(from + SHED_FALL, floor);
      if (to > from) s.loose.push({ column: x, from, to, born: now });
    }
  };

  const frame = (now: number) => {
    raf = 0;
    input.frame?.(now);
    carry += last ? now - last : WAVE_STEP_MS;
    last = now;
    const steps = Math.min(MAX_STEPS, Math.floor(carry / WAVE_STEP_MS));
    carry = steps === MAX_STEPS ? 0 : carry - steps * WAVE_STEP_MS;
    let busy = input.busy?.(now) ?? false;
    for (const [field, s] of surfaces) {
      const wave = fit(field, s);
      for (let i = 0; i < steps; i++) {
        input.step?.(field, wave);
        stepWave(wave);
      }
      if (!field.flipped) shed(field, s, now);
      s.loose = s.loose.filter((d) => now - d.born < FALL_MS);
      busy ||= waveMoving(wave) || s.loose.length > 0;
    }
    if (busy) raf = requestAnimationFrame(frame);
    else last = carry = 0;
  };
  const wake = () => {
    if (!raf && !document.hidden) raf = requestAnimationFrame(frame);
  };

  const input = mountInput(wake);

  return {
    shape(field) {
      const s = surfaces.get(field);
      if (!s) return {};
      const now = performance.now();
      const loose = s.loose.map((d) => placeDrop(d, now)).filter((d): d is PlacedDrop => d !== null);
      return { wave: fit(field, s).height, loose };
    },
    under(field, from, to) {
      const s = surfaces.get(field);
      return s ? waveUnder(fit(field, s), from, to) : CALM;
    },
    stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      input.stop();
    },
  };
}
