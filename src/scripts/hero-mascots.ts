// The hero's mascot intro. Once the hero has settled, Clawd slides out of the lava, hangs from it a moment and lets go,
// landing on the headline with a thud that knocks "Hi, I'm" crooked. He sees stars and panics, then hops letter to letter
// shoving each one straight, and Pi drops from the lava onto his head. Clawd catches him, Pi hops down onto the name and
// both stay there, idling. A click makes one jump; holding the pointer charges a blast that throws them off the name and
// back.
// The headline is drawn letter by letter on a canvas while the letters are crooked (each where the browser put it),
// and the real text comes back for good once they are straight: after that it is never touched.
// This file only orchestrates: it wires the show to the page (the canvas, the loop, the pointer) and hands each frame to
// the stepper of the mode an actor is in. What each beat does lives in hero-fall, hero-fix, hero-hop and hero-blast; the
// weight of a landing in hero-impact and hero-landing; what it all looks like in the drawing modules.
import type { HeroField } from './hero-field';
import type { View } from './mascot-draw';
import { CLAWD, PI } from './mascot-sprites';
import { REDUCE_QUERY, prefersReducedMotion } from './motion';
import { measureHeadline, type Letter } from './hero-headline';
import { isMoving, stepSpring } from './letter-spring';
import { drawLetters } from './letter-draw';
import { chargeOf, floorUnder, stepFly, stepStunned } from './hero-blast';
import { createSparks } from './hero-sparks';
import {
  PI_GENTLENESS,
  beginOoze,
  stepCaught,
  stepDizzy,
  stepDrop,
  stepHang,
  stepLand,
  stepOoze,
  type FallCtx,
} from './hero-fall';
import { stepDwell, stepPanic, stepProud, stepPush, type FixCtx } from './hero-fix';
import { createHitStop, createSchedule, createShake } from './hero-impact';
import { createPairIdle } from './hero-idle-pair';
import { reactToLanding } from './hero-landing';
import { drawActor } from './hero-lava-draw';
import { stepHop } from './hero-hop';
import { mountHeroPointer } from './hero-pointer';
import { pokeHandlers } from './hero-poke';
import { makeActor, stepIdle, type Actor, type IdleCtx } from './hero-actor';
import { newLook, type Look } from './hero-look';
import { middleLetter, perches, pickHomes } from './hero-perch';

/** the show starts this long after the hero has settled */
const START_DELAY_MS = 500;
/** an idle show redraws this often: it has nothing fast to show */
const IDLE_FRAME_MS = 32;
/** a sprite pixel on a phone, px (half a lava cell would be 4) */
const PHONE_UNIT = 3;

/** Plays the intro once the hero has settled; the returned function ends it at once, leaving the real headline. */
export function mountHeroMascots(hero: HeroField | null, settled: Promise<void>): () => void {
  let stop = () => {};
  let cancelled = false;
  void settled.then(() => {
    if (cancelled) return;
    const wait = window.setTimeout(() => {
      if (!cancelled) stop = play(hero);
    }, START_DELAY_MS);
    stop = () => clearTimeout(wait);
  });
  return () => {
    cancelled = true;
    stop();
  };
}

function play(hero: HeroField | null): () => void {
  const section = document.getElementById('top');
  const h1 = section?.querySelector<HTMLElement>('h1');
  if (!hero || !section || !h1 || prefersReducedMotion()) return () => {};
  const field = hero.field();
  const cs = field.cellSize;
  // a sprite pixel is half a lava cell, except on phones, where the headline is less than half as big and the
  // mascots would crowd it: there it is a quarter smaller
  const unit = matchMedia('(min-width: 768px)').matches ? cs / 2 : PHONE_UNIT;
  const dpr = Math.min(2, devicePixelRatio || 1);
  const box = section.getBoundingClientRect();
  const W = Math.round(box.width);
  const H = Math.round(box.height);
  const { letters, lines } = measureHeadline(h1, box, dpr);
  if (lines.length < 2) return () => {};

  const hostTop = hero.rect().top - box.top;
  const lavaAt = (x: number) =>
    hostTop + field.surface[Math.min(field.columns - 1, Math.max(0, Math.floor(x / cs)))] * cs;
  const make = (name: Actor['name'], line: number, landing: Letter, home: Letter) =>
    makeActor(name, name === 'pi' ? PI : CLAWD, lines[line], landing, home, lavaAt(landing.x + landing.w / 2), unit);
  // Clawd lands mid-line so the knock spreads both ways; both settle where the second line has room above it
  const drop = middleLetter(lines[0]);
  const bodyW = Math.max(CLAWD.width, PI.width) * unit;
  const bodyH = CLAWD.height * unit;
  const spots = perches(lines[1], lines[0], bodyW, bodyH, drop.x + drop.w / 2);
  const homes = pickHomes(spots, CLAWD.width * unit, PI.width * unit);
  const clawd = make('clawd', 0, drop, homes.clawd);
  const pi = make('pi', 1, homes.clawd, homes.pi);
  const actors = [clawd, pi];
  const sizeOf = (a: Actor) => ({ w: a.sprite.width * unit, h: a.sprite.height * unit });
  /** Pi falls onto Clawd's head: where its feet land */
  const landY = (a: Actor) => (a === pi ? clawd.y - sizeOf(clawd).h - clawd.lift : a.landing.top);
  /** Pi waits until Clawd has straightened everything and is heading home */
  const startWhen = (a: Actor) =>
    a === clawd || (clawd.queue.length > 0 && clawd.next >= clawd.queue.length && clawd.then === 'home');
  const pair = createPairIdle(clawd, pi, spots, unit);
  const lastLine = lines[lines.length - 1];
  const lastLineTop = (x: number) =>
    lastLine.reduce((b, l) => (Math.abs(l.x + l.w / 2 - x) < Math.abs(b.x + b.w / 2 - x) ? l : b)).top;

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.setAttribute('data-hero-mascots', '');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:20;pointer-events:none';
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  section.appendChild(canvas);
  const ctx = canvas.getContext('2d')!;
  const view: View = { cell: cs, base: 0, wade: -1, height: H };
  const effects = createSparks();
  const hitStop = createHitStop();
  const schedule = createSchedule();

  let last = 0;
  let lastDrawn = 0;
  let raf = 0;
  let lettersLive = false;
  let over = false;
  let introDone = false;
  let done = false;
  const shake = createShake(h1, canvas);

  /** the headline is drawn here while the letters are crooked; the real text is hidden meanwhile */
  const showLetters = (on: boolean) => {
    lettersLive = on;
    if (on) h1.style.setProperty('-webkit-text-fill-color', 'transparent');
    else h1.style.removeProperty('-webkit-text-fill-color');
  };

  const pointer = mountHeroPointer(canvas, pokeHandlers({ actors, sizeOf, effects, introDone: () => introDone }));

  const cleanup = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    shake.clear();
    io?.disconnect();
    showLetters(false);
    canvas.remove();
    pointer.stop();
    removeEventListener('resize', cleanup);
    reduce.removeEventListener('change', onReduce);
  };
  // the loop only runs while the hero is on screen: an idle page should not be asked for a frame sixty times a second
  let onScreen = true;
  const io =
    'IntersectionObserver' in window
      ? new IntersectionObserver((entries) => {
          onScreen = entries[entries.length - 1].isIntersecting;
          if (onScreen && !raf && !done) {
            last = 0;
            raf = requestAnimationFrame(frame);
          }
        })
      : null;
  io?.observe(canvas);
  const reduce = window.matchMedia(REDUCE_QUERY);
  const onReduce = () => reduce.matches && cleanup();
  reduce.addEventListener('change', onReduce);
  addEventListener('resize', cleanup);

  const widthOf = (a: Actor) => a.sprite.width * unit;
  const landing = { clawd, pi, widthOf, effects, hitStop, schedule, shake, rand: Math.random };

  // the contexts the steppers read are built once and updated each frame, so stepping allocates nothing
  let frameNow = 0;
  const fall: FallCtx = {
    dt: 0,
    gentle: 1,
    w: 0,
    h: 0,
    cell: cs,
    landY: 0,
    landed: (who) => reactToLanding(landing, who, frameNow),
  };
  const fix: FixCtx = { dt: 0, w: 0, glint: (x, y) => effects.glint(x, y, frameNow) };
  const fly = {
    dt: 0,
    w: 0,
    stageW: W,
    floorAt: (x: number, y: number) => floorUnder(letters, x, y, lastLineTop(x)),
    burst: (x: number, y: number) => effects.burst(x, y, 5, frameNow),
  };
  const idle: IdleCtx = {
    dt: 0,
    now: 0,
    unit,
    ptr: pointer.ptr,
    charge: 0,
    canWander: true,
    wander: pair.wander,
    rand: Math.random,
  };
  const isResting = (a: Actor) => a.mode === 'idle' || a.mode === 'wait';

  /** moves an actor through one frame of whatever mode it is in, and says how its body looks */
  const step = (a: Actor, now: number, dt: number, charge: number, w: number, h: number): Look => {
    frameNow = now;
    switch (a.mode) {
      case 'ooze':
      case 'hang':
      case 'fall':
      case 'land':
      case 'caught':
        fall.dt = dt;
        fall.gentle = a === pi ? PI_GENTLENESS : 1;
        fall.w = w;
        fall.h = h;
        fall.landY = landY(a);
        return a.mode === 'ooze'
          ? stepOoze(a, fall)
          : a.mode === 'hang'
            ? stepHang(a, fall)
            : a.mode === 'fall'
              ? stepDrop(a, fall)
              : a.mode === 'land'
                ? stepLand(a, fall)
                : stepCaught(a, fall);
      case 'dizzy':
        return stepDizzy(a);
      case 'panic':
      case 'push':
      case 'dwell':
      case 'proud':
        fix.dt = dt;
        fix.w = w;
        return a.mode === 'panic'
          ? stepPanic(a, fix)
          : a.mode === 'push'
            ? stepPush(a, fix)
            : a.mode === 'dwell'
              ? stepDwell(a, fix)
              : stepProud(a, fix);
      case 'hop':
        return stepHop(a, Math.random);
      case 'fly':
        fly.dt = dt;
        fly.w = w;
        return stepFly(a, fly);
      case 'stunned':
        return stepStunned(a, w);
      case 'idle':
        idle.dt = dt;
        idle.now = now;
        idle.charge = charge;
        // either may wander while the other stands still
        idle.canWander = a === pi ? clawd.mode === 'idle' : pi.mode === 'idle';
        const look = stepIdle(a, idle);
        pair.layer(a, look, now);
        return look;
      default:
        return newLook();
    }
  };

  // the sprites are drawn at their own pixel size (unit), not the lava's cell: the drawer reads a pixel as half a cell
  const spriteView: View = { ...view, cell: unit * 2 };
  const stageGeometry = { w: 0, h: 0, unit, cell: cs, stageW: W, stageH: H, view: spriteView, dizzy: false };

  /** one mascot: step it, then draw the lava, the mascot and its marks */
  const stage = (a: Actor, now: number, dt: number, charge: number) => {
    const w = widthOf(a);
    const h = a.sprite.height * unit;
    if (a.mode === 'wait') {
      if (!startWhen(a)) return;
      beginOoze(a);
    }
    a.t += dt;
    // the stars are kept through the frame that ends the dizziness
    const wasDizzy = a.mode === 'dizzy';
    const look = step(a, now, dt, charge, w, h);
    // Clawd winces as Pi lands on him and keeps his eyes shut, content, while he holds him; a straightening shoves with a squint
    if (a === clawd && (pi.mode === 'land' || pi.mode === 'caught')) look.blink = true;
    a.squint = Math.max(0, a.squint - dt);
    if (a.squint > 0) look.blink = true;
    a.lift = look.lift;
    const k = Math.min(1, dt * 22);
    a.sx += (look.tsx - a.sx) * k;
    a.sy += (look.tsy - a.sy) * k;
    if (look.pin) ({ sx: a.sx, sy: a.sy } = look.pin);
    stageGeometry.w = w;
    stageGeometry.h = h;
    stageGeometry.dizzy = wasDizzy || a.mode === 'dizzy';
    drawActor(ctx, a, look, stageGeometry);
  };

  const frame = (now: number) => {
    if (done) return;
    if (!onScreen) {
      shake.clear();
      raf = 0;
      return;
    }
    raf = requestAnimationFrame(frame);
    if (pi.mode === 'idle') introDone = true;
    const held = pointer.heldMs(now);
    const charging = introDone && held !== null && held > 200;
    const charge = charging ? chargeOf(held) : 0;
    const resting = isResting(clawd) && isResting(pi);
    if (!lettersLive && resting && !charging && !effects.busy() && now - lastDrawn < IDLE_FRAME_MS) return;
    // a skipped frame leaves `last` alone, so the next update gets all the time that has passed
    const rawDt = Math.min(50, last ? now - last : 16) / 1000;
    // a landing freezes the show for a beat; the ripple and everything else wait with it
    const dt = hitStop.step(now, rawDt);
    last = now;
    schedule.advance(dt);
    shake.update(now);
    lastDrawn = now;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!lettersLive && !over && letters.some(isMoving)) showLetters(true);

    let still = true;
    for (const l of letters) {
      stepSpring(l, dt);
      if (isMoving(l)) still = false;
    }
    if (lettersLive) drawLetters(ctx, letters);

    for (const a of actors) stage(a, now, dt, charge);

    // once every letter has been straightened the real text comes back, and stays
    if (lettersLive && still && clawd.queue.length > 0 && clawd.next >= clawd.queue.length) {
      showLetters(false);
      over = true;
    }
    if (charging) effects.drawCharge(ctx, pointer.ptr.x, pointer.ptr.y, charge, now);
    effects.draw(ctx, now);
  };
  raf = requestAnimationFrame(frame);
  return cleanup;
}
