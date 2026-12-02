import type { HeroField } from './hero-field';
import { TAP_MS } from './cursor-math';
import { SCROLL_HIT_MS, throttle } from './timing';
import { isShapeName } from './cursor-shapes';
import { startCharge, type Charger } from './charger';
import { mountHoldHint } from './hold-hint';
import { pointInField } from './hero-stamp';
import { mountMagnetRing } from './magnet-ring';
import { mountNavMagnet } from './nav-magnet';
import { pageImpact } from './page-impact';
import { createPixelPointer } from './pixel-pointer';
import { pointerStateFor } from './pointer-sprite';
import { onScrollbar } from './scrollbar';
import { spawnShockwave } from './shockwave';
import { isOverText } from './text-hit';

/** on <html> while the pixel pointer is drawn; global.css hides the native cursor under it, except over text fields */
const DRAWN_CLASS = 'has-pixel-pointer';
const CLICKABLE = 'a,button,summary,[data-cursor]';
/** things that get the full-strength shockwave; a click on empty page gets ~60% */
const STRONG = 'a,button,summary,[data-cursor],[data-cursor-magnet],[data-pixel-btn]';
/** clicks here are not ours: the graph ripples on its own, and text fields need their caret and selection */
const OWN_CLICK = '[data-cursor-own-click],input,textarea,select,[contenteditable]';
const TEXT_FIELD = 'input,textarea,select,[contenteditable]';

/**
 * The site's only cursor, for a hovering mouse without reduced motion: a small pixel arrow locked 1:1 to the pointer
 * that becomes the hot arrow or a named shape over clickable things, an I-beam over selectable text, a ring around logos, a shockwave on click,
 * and a hold-to-charge that can hit the whole page. It leaves no mark inside the fields: their surfaces answer the same
 * pointer, and a charged blast, as a Wave (surface-waves.ts).
 */
export function mountCursor(fields: HeroField[]): () => void {
  const pointer = createPixelPointer();
  const magnets = mountMagnetRing();
  const navMagnet = mountNavMagnet();
  const hint = mountHoldHint();

  let inside = false,
    x = 0,
    y = 0;
  let overTextField = false,
    overShape = false;
  let charger: Charger | null = null,
    chargeStrong = false,
    pressedClickable = false;

  const syncVisible = () => pointer.setVisible(inside && !overTextField);
  const syncMagnets = () => magnets.update(x, y, inside && !overShape);

  const evaluate = (target: Element | null) => {
    overTextField = !!target?.closest(TEXT_FIELD);
    const named = target?.closest<HTMLElement>('[data-cursor]')?.dataset.cursor;
    overShape = isShapeName(named);
    const clickable = !!target?.closest(CLICKABLE);
    // the text hit test is the costly one, so it only runs where an I-beam could show
    const overText =
      !!target &&
      !overTextField &&
      !overShape &&
      !clickable &&
      !target.closest('[data-nav-magnet]') &&
      isOverText(x, y, target);
    pointer.setState(pointerStateFor(named, clickable, overText));
    // the in-field look is the same for the arrow and the hot arrow, so over a nav item keep the hot one's colours
    pointer.setInField(pointInField(fields, x, y) && !target?.closest('[data-nav-magnet]'));
    syncVisible();
    // the hint steps aside over text too, so it never covers what is being read
    hint.move(x, y, overText || !!target?.closest(`${CLICKABLE},${OWN_CLICK}`));
  };

  const onMove = (e: MouseEvent) => {
    x = e.clientX;
    y = e.clientY;
    // hide the native cursor only once ours is about to draw, so it is never missing
    document.documentElement.classList.add(DRAWN_CLASS);
    pointer.move(x, y);
    inside = true;
    evaluate(e.target instanceof Element ? e.target : null);
    navMagnet.update(x, y, true);
    syncMagnets();
  };
  // scrolling moves content under a still pointer, so what it is over changes without a mouse move.
  // Throttled: the hit test and the rects behind it are too costly for every scrolled frame
  const onScroll = throttle(() => {
    if (!inside) return;
    evaluate(document.elementFromPoint(x, y));
    navMagnet.update(x, y, true);
    syncMagnets();
  }, SCROLL_HIT_MS);
  const onLeave = () => {
    inside = false;
    pointer.setInField(false);
    // leaving the window cancels a charge: the release would land somewhere we cannot see
    charger?.cancel();
    hint.leave();
    navMagnet.update(x, y, false);
    syncVisible();
    syncMagnets();
  };
  const onOut = (e: MouseEvent) => {
    if (!e.relatedTarget) onLeave();
  };
  const onVisibility = () => {
    if (!document.hidden) return;
    charger?.dispose();
    charger = null;
    onLeave();
  };

  const onDown = (e: MouseEvent) => {
    if (e.button !== 0) return;
    if (onScrollbar(e)) return;
    charger?.dispose();
    charger = null;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest(OWN_CLICK)) return;
    pointer.press(true);
    hint.press();
    pressedClickable = !!target?.closest(CLICKABLE);
    chargeStrong = !!target?.closest(STRONG);
    // the charge reads the live pointer each frame, so moving while holding drags it along
    charger = startCharge(pointer, () => ({ x, y }));
  };
  const onUp = (e: MouseEvent) => {
    if (e.button !== 0) return;
    pointer.press(false);
    hint.up();
    if (!charger) return;
    const result = charger.release();
    charger = null;
    if (result.cancelled) return;
    // the explosion fires where the button was released, not where it was pressed
    const at = { x: e.clientX, y: e.clientY };
    const charge = result.held < TAP_MS ? 0 : result.charge;
    spawnShockwave(at.x, at.y, chargeStrong, charge);
    pageImpact(at.x, at.y, charge);
    hint.release({ charge, clickable: pressedClickable });
  };
  // a drag that starts selecting text is a selection, not a charge
  const onSelection = () => {
    if (charger && !window.getSelection()?.isCollapsed) charger.cancel();
  };

  document.addEventListener('mousemove', onMove);
  document.addEventListener('mousedown', onDown);
  window.addEventListener('mouseup', onUp);
  document.addEventListener('selectionchange', onSelection);
  window.addEventListener('scroll', onScroll, { passive: true });
  document.documentElement.addEventListener('mouseleave', onLeave);
  document.addEventListener('mouseout', onOut);
  window.addEventListener('blur', onLeave);
  document.addEventListener('visibilitychange', onVisibility);

  return () => {
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mousedown', onDown);
    window.removeEventListener('mouseup', onUp);
    document.removeEventListener('selectionchange', onSelection);
    window.removeEventListener('scroll', onScroll);
    onScroll.cancel();
    document.documentElement.removeEventListener('mouseleave', onLeave);
    document.removeEventListener('mouseout', onOut);
    window.removeEventListener('blur', onLeave);
    document.removeEventListener('visibilitychange', onVisibility);
    charger?.dispose();
    hint.destroy();
    document.documentElement.classList.remove(DRAWN_CLASS);
    pointer.destroy();
    magnets.destroy();
    navMagnet.destroy();
  };
}
