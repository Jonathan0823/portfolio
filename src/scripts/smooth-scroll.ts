import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { canRunCursor } from './motion';

if (canRunCursor()) {
  const lenis = new Lenis({
    autoRaf: false,
    lerp: 0.08,
    anchors: true,
  });
  let raf = 0;
  const tick = (time: number) => {
    lenis.raf(time);
    raf = lenis.isScrolling || lenis.isStopped ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => {
    if (raf) return;
    lenis.time = 0;
    raf = requestAnimationFrame(tick);
  };
  for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown', 'scroll', 'hashchange'])
    addEventListener(type, wake, { passive: true });
  lenis.on('scroll', wake);
  wake();
}
