// How the show reacts to a landing: the sparks and dust, the freeze, then the knock and shake when Clawd lands, or his squash
// under the weight when Pi lands on his head.
import { bob, type Actor } from './hero-actor';
import { HIT_STOP_CLAWD_MS, HIT_STOP_PI_MS, knockLine, type HitStop, type Schedule, type Shake } from './hero-impact';
import type { Sparks } from './hero-sparks';

/** the dust a landing kicks up to each side */
const DUST_CLAWD = 6;
const DUST_PI = 3;
/** Clawd takes Pi's weight, squashing this much, then bounces him */
export const CLAWD_TAKES_PI = { sx: 1.22, sy: 0.74 };

export interface LandingStage {
  clawd: Actor;
  pi: Actor;
  /** an actor's width, px */
  widthOf(a: Actor): number;
  effects: Pick<Sparks, 'burst' | 'dust'>;
  hitStop: HitStop;
  schedule: Schedule;
  shake: Shake;
  rand(): number;
}

/** a mascot has just hit the headline at time now */
export function reactToLanding(s: LandingStage, a: Actor, now: number): void {
  const isPi = a === s.pi;
  const w = s.widthOf(a);
  s.effects.burst(a.x + w / 2, a.y, isPi ? 4 : 6, now);
  s.effects.dust(a.x + w / 2, a.y, isPi ? DUST_PI : DUST_CLAWD, now);
  const stopMs = isPi ? HIT_STOP_PI_MS : HIT_STOP_CLAWD_MS;
  s.hitStop.freeze(now, stopMs);
  if (a === s.clawd) {
    knockLine(a, s.schedule, s.rand);
    s.shake.start(now + stopMs);
  } else if (isPi) {
    s.clawd.sx = CLAWD_TAKES_PI.sx;
    s.clawd.sy = CLAWD_TAKES_PI.sy;
    bob(s.clawd, 1, 9);
  }
}
