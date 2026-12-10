export const WAVE_STEP_MS = 7;
export const MAX_ROWS = 6;
const REACH_OUT = 5;
const REACH_IN = 3;
const PRESS_SPAN = 3;
const PRESS_REST = 0.035;
const PRESS_SPEED = 0.16;
const MAX_SPEED = 1.5;
const TENSION = 0.22;
const SPRING = 0.012;
const DAMPING = 0.982;
const SPLASH_SPEED = 0.55;
const SHED_HEIGHT = 1.5;
const SHED_SPEED = 0.6;
const SHED_SPAN = 6;
const SHED_REST_MS = 1500;
const TAP_OUT = 8;
const TAP_IN = 4;
const TAP_PUSH = 0.9;
const TAP_SPAN = 3;
const MAX_SLOSH = 0.8;
const SLOSH_VARY = 0.4;
const TILT_PER_ROW = 6;
const MAX_TILT = 14;

export interface SurfaceWave {
  height: Float32Array;
  velocity: Float32Array;
  restUntil: Float32Array;
}

export function createWave(columns: number): SurfaceWave {
  return {
    height: new Float32Array(columns),
    velocity: new Float32Array(columns),
    restUntil: new Float32Array(columns),
  };
}

export function pressWave(wave: SurfaceWave, column: number, outside: number, speed: number): void {
  if (outside <= -REACH_IN || outside >= REACH_OUT) return;
  const close = 1 - Math.abs(outside - 1) / REACH_OUT;
  const push = (PRESS_REST + Math.min(MAX_SPEED, speed) * PRESS_SPEED) * close;
  const centre = Math.round(column);
  for (let dx = -PRESS_SPAN; dx <= PRESS_SPAN; dx++) {
    const x = centre + dx;
    if (x < 0 || x >= wave.height.length) continue;
    wave.velocity[x] -= push * (1 - Math.abs(dx) / (PRESS_SPAN + 1));
  }
}

export function tapWave(wave: SurfaceWave, column: number, outside: number): boolean {
  if (outside <= -TAP_IN || outside >= TAP_OUT) return false;
  const centre = Math.round(column);
  let landed = false;
  for (let dx = -TAP_SPAN; dx <= TAP_SPAN; dx++) {
    const x = centre + dx;
    if (x < 0 || x >= wave.height.length) continue;
    wave.velocity[x] -= TAP_PUSH * (1 - Math.abs(dx) / (TAP_SPAN + 1));
    landed = true;
  }
  return landed;
}

export function sloshWave(wave: SurfaceWave, push: number, phase: number): void {
  const p = Math.max(-MAX_SLOSH, Math.min(MAX_SLOSH, push));
  for (let x = 0; x < wave.height.length; x++)
    wave.velocity[x] += p * (1 - SLOSH_VARY + SLOSH_VARY * Math.sin(x * 0.13 + phase));
}

export function hitWave(wave: SurfaceWave, column: number, push: number): void {
  if (column >= 0 && column < wave.height.length) wave.velocity[column] -= push;
}

export function stepWave(wave: SurfaceWave): void {
  const { height, velocity } = wave;
  const n = height.length;
  for (let x = 0; x < n; x++) {
    const left = x > 0 ? height[x - 1] : height[x],
      right = x < n - 1 ? height[x + 1] : height[x];
    velocity[x] = (velocity[x] + TENSION * (left + right - 2 * height[x]) - SPRING * height[x]) * DAMPING;
  }
  for (let x = 0; x < n; x++) height[x] = Math.max(-MAX_ROWS, Math.min(MAX_ROWS, height[x] + velocity[x]));
}

export function waveMoving(wave: SurfaceWave): boolean {
  for (let x = 0; x < wave.height.length; x++)
    if (Math.abs(wave.height[x]) > 0.02 || Math.abs(wave.velocity[x]) > 0.02) return true;
  return false;
}

export function shedColumns(wave: SurfaceWave, now: number): number[] {
  const { height, velocity, restUntil } = wave;
  const shed: number[] = [];
  for (let x = 1; x < height.length - 1; x++) {
    if (now < restUntil[x] || height[x] < SHED_HEIGHT || velocity[x] < SHED_SPEED) continue;
    if (velocity[x] < velocity[x - 1] || velocity[x] < velocity[x + 1]) continue;
    for (let k = Math.max(0, x - SHED_SPAN); k <= Math.min(height.length - 1, x + SHED_SPAN); k++)
      restUntil[k] = now + SHED_REST_MS;
    shed.push(x);
  }
  return shed;
}

export interface WaveUnder {
  lift: number;
  tilt: number;
  splash: boolean;
}

export const CALM: WaveUnder = { lift: 0, tilt: 0, splash: false };

export function waveUnder(wave: SurfaceWave, from: number, to: number): WaveUnder {
  const n = wave.height.length;
  const a = Math.max(0, Math.floor(from)),
    b = Math.min(n - 1, Math.ceil(to));
  if (b <= a) return CALM;
  let top = 0,
    splash = false;
  for (let x = a; x <= b; x++) {
    top = Math.max(top, wave.height[x]);
    if (wave.velocity[x] > SPLASH_SPEED) splash = true;
  }
  const slope = wave.height[b] - wave.height[a];
  return {
    lift: Math.floor(top * 2) / 2,
    tilt: Math.round(Math.max(-MAX_TILT, Math.min(MAX_TILT, slope * TILT_PER_ROW))),
    splash,
  };
}
