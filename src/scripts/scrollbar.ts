const OVERLAY_REACH = 16;

export function onScrollbar(
  e: { target: EventTarget | null; clientX: number; clientY: number },
  root: Element = document.documentElement,
): boolean {
  if (e.clientX >= root.clientWidth || e.clientY >= root.clientHeight) return true;
  if (e.target === root)
    return e.clientX >= root.clientWidth - OVERLAY_REACH || e.clientY >= root.clientHeight - OVERLAY_REACH;
  const el = e.target as Element | null;
  return !!el?.matches?.('[data-scroller]') && el.scrollWidth > el.clientWidth;
}
