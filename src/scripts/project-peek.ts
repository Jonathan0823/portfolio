import { createAssembler, NONE } from './pixel-assemble';
import { mountPeekFrame } from './peek-frame';
import { canRunCursor } from './motion';
import { SCROLL_HIT_MS, easeFactor, frameScale, throttle } from './timing';

const BUILD_MS = 560;
const SWITCH_MS = 420;
const SCATTER_MS = 300;
const LINGER_MS = 120;
const GAP = 28;

const peek = document.querySelector<HTMLElement>('[data-peek]');
const list = document.getElementById('projects');

if (peek && list && canRunCursor()) {
  const items = [...peek.querySelectorAll<HTMLElement>('[data-peek-item]')];
  const assembler = createAssembler(items, peek.querySelector<HTMLCanvasElement>('[data-peek-px]')!);
  items.forEach((el) => (el.hidden = false));
  // the card sits in a hidden box, so a lazy image would only start loading at the first hover, in the middle of the build; fetch and decode them once the page is idle
  const preload = () =>
    items.forEach((el) => {
      const img = el.querySelector('img');
      if (!img) return;
      img.loading = 'eager';
      img.decode().catch(() => {});
    });
  if ('requestIdleCallback' in window) requestIdleCallback(preload, { timeout: 3000 });
  else setTimeout(preload, 1500);
  const framer = mountPeekFrame(peek.querySelector<HTMLCanvasElement>('[data-peek-frame]')!, false);
  let current: string | null = null;
  let x = 0,
    y = 0,
    targetX = 0,
    targetY = 0,
    lastY = 0;
  let raf = 0,
    last = 0;

  const frame = (now: number) => {
    raf = 0;
    const scale = last ? frameScale(now - last) : 1;
    last = now;
    const follow = easeFactor(0.2, scale);
    x += (targetX - x) * follow;
    y += (targetY - y) * follow;
    const width = peek.offsetWidth;
    const left = x + GAP + width > window.innerWidth - 16 ? x - GAP - width : x + GAP;
    peek.style.transform = `translate(${left}px, ${y - peek.offsetHeight / 2}px)`;
    if (current !== null && Math.abs(targetX - x) + Math.abs(targetY - y) > 0.3) raf = requestAnimationFrame(frame);
  };
  const wake = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  let linger = 0;
  const show = (id: string, fromAbove: boolean) => {
    clearTimeout(linger);
    linger = 0;
    if (id === current) return;
    const wasHidden = peek.classList.contains('hidden');
    current = id;
    if (wasHidden) {
      x = targetX;
      y = targetY;
      assembler.reset();
    }
    peek.classList.remove('hidden');
    const layer = items.findIndex((el) => el.dataset.peekItem === id);
    const side = fromAbove ? 'top' : 'bottom';
    // the frame builds with the card, and on a switch stays and flicks its colour the new way
    if (framer.active()) framer.shift(side);
    else framer.build(side, wasHidden ? BUILD_MS : SWITCH_MS);
    assembler.show(layer, side, wasHidden ? BUILD_MS : SWITCH_MS);
    wake();
  };
  const hide = () => {
    if (current === null || linger) return;
    linger = window.setTimeout(() => {
      linger = 0;
      current = null;
      framer.scatter(SCATTER_MS);
      assembler.show(NONE, 'left', SCATTER_MS, () => peek.classList.add('hidden'));
    }, LINGER_MS);
  };

  let pointerIn = false;
  const evaluate = (target: Element | null, clientY: number) => {
    const row = target?.closest<HTMLElement>('[data-project]');
    const onSummary = row && target?.closest('[data-cursor="eye"]');
    // a project without an image has no item, so no peek
    const hasImage = items.some((el) => el.dataset.peekItem === row?.dataset.project);
    if (row && onSummary && hasImage && !row.querySelector('[data-detail]:not([data-collapsed])'))
      show(row.dataset.project!, clientY >= lastY);
    else hide();
    lastY = clientY;
    wake();
  };
  list.addEventListener('pointermove', (e) => {
    pointerIn = true;
    targetX = e.clientX;
    targetY = e.clientY;
    evaluate(e.target as Element, e.clientY);
  });
  list.addEventListener('click', (e) => evaluate(e.target as Element, e.clientY));
  list.addEventListener('pointerleave', () => {
    pointerIn = false;
    hide();
  });
  const onScroll = throttle(() => {
    if (pointerIn) evaluate(document.elementFromPoint(targetX, targetY), targetY);
  }, SCROLL_HIT_MS);
  window.addEventListener('scroll', onScroll, { passive: true });
}
