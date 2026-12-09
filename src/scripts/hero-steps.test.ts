import { describe, expect, it } from 'vitest';
import { makeActor, type Actor } from './hero-actor';
import { CLAWD } from './mascot-sprites';
import type { Letter } from './hero-headline';
import { DIZZY_S, LAND_S, PI_GENTLENESS, hangSeconds, stepDizzy, stepHang, stepLand, type FallCtx } from './hero-fall';
import { PANIC_S, stepPanic, stepPush, stepDwell, type FixCtx } from './hero-fix';
import { isMoving } from './letter-spring';

const letter = (x: number): Letter => ({ ch: 'a', x, w: 10, top: 100 }) as Letter;
const line = [letter(0), letter(20), letter(40)];
const actor = (): Actor => {
  const a = makeActor('clawd', CLAWD, line, line[1], line[2], 0, 4);
  a.queue = [line[1]];
  return a;
};
const fall: FallCtx = { dt: 1 / 60, gentle: 1, w: 20, h: 20, cell: 8, landY: 100, landed: () => {} };
const fix: FixCtx = { dt: 1 / 60, w: 20, glint: () => {} };

describe('fall steppers', () => {
  it('hang lets go into a fall once the hang time has passed', () => {
    const a = actor();
    a.mode = 'hang';
    a.t = hangSeconds(1) - 0.01;
    stepHang(a, fall);
    expect(a.mode).toBe('hang');
    a.t = hangSeconds(PI_GENTLENESS) + hangSeconds(1);
    expect(stepHang(a, fall).neck).toBe(true);
    expect(a.mode).toBe('fall');
    expect(a.fall.droplet).not.toBeNull();
  });

  it('Clawd hops straight home after landing', () => {
    const a = actor();
    a.mode = 'land';
    a.t = LAND_S + 0.01;
    stepLand(a, fall);
    expect(a.mode).toBe('hop');
    expect(a.then).toBe('home');
    expect(a.at).toBe(a.home);
  });

  it('dizzy still hands over to panic', () => {
    const a = actor();
    a.t = DIZZY_S + 0.01;
    stepDizzy(a);
    expect(a.mode).toBe('panic');
  });
});

describe('fix steppers', () => {
  it('panic flags the "!" and carries on after its time', () => {
    const a = actor();
    a.mode = 'panic';
    a.t = 0.1;
    expect(stepPanic(a, fix).panic).toBe(true);
    a.t = PANIC_S + 0.1;
    stepPanic(a, fix);
    expect(a.mode).toBe('hop');
  });

  it('a finished push straightens the letter, glints and moves to dwell', () => {
    const a = actor();
    const glints: number[] = [];
    a.mode = 'push';
    a.t = 5;
    stepPush(a, { ...fix, glint: (x) => glints.push(x) });
    expect(a.mode).toBe('dwell');
    expect(a.next).toBe(1);
    expect(glints).toHaveLength(1);
    expect(isMoving(line[1])).toBe(true);
  });

  it('dwell goes proud once every letter is done', () => {
    const a = actor();
    a.mode = 'dwell';
    a.next = 1;
    a.t = 5;
    stepDwell(a, fix);
    expect(a.mode).toBe('proud');
  });
});
