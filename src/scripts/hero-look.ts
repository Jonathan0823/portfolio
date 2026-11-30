// What a mode asks of a mascot's body this frame, as every stepper returns it: lifted and turned, the squash it is easing
// toward, and the few marks the loop should draw for it (lava, the dizzy stars, the panic "!"). Steppers never touch the canvas.
import type { Droplet } from './hero-fall';

export interface Look {
  lift: number;
  tilt: number;
  tsx: number;
  tsy: number;
  blink: boolean;
  /** sideways shaking of the body, px */
  jx: number;
  /** a red "!" flashes over its head */
  panic: boolean;
  /** the neck of lava it hangs from or slides out of */
  neck: boolean;
  /** the trail of lava behind a fall: the y of its soles, before this frame's landing */
  trail: number | null;
  /** the pinched-off bead of lava, while it is still alive */
  droplet: Droplet | null;
  /** a squash to draw this frame whatever it was easing toward */
  pin: { sx: number; sy: number } | null;
}

/** a body at rest: nothing lifted, turned or squashed, unless the part says so */
export const newLook = (part: Partial<Look> = {}): Look => ({
  lift: 0,
  tilt: 0,
  tsx: 1,
  tsy: 1,
  blink: false,
  jx: 0,
  panic: false,
  neck: false,
  trail: null,
  droplet: null,
  pin: null,
  ...part,
});
