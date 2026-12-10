const NORMAL_LINE = 1.2;

export function lineHeightOf(lineHeight: string, fontSize: string): number {
  return parseFloat(lineHeight) || parseFloat(fontSize) * NORMAL_LINE;
}

export function onGlyph(
  x: number,
  y: number,
  rect: { left: number; right: number; top: number; bottom: number },
  lineHeight: number,
): boolean {
  const slack = Math.max(0, lineHeight - (rect.bottom - rect.top)) / 2;
  return (
    rect.right > rect.left && x >= rect.left && x <= rect.right && y >= rect.top - slack && y <= rect.bottom + slack
  );
}

export function hasOwnText(el: { childNodes: ArrayLike<{ nodeType: number; textContent: string | null }> }): boolean {
  return Array.from(el.childNodes).some((n) => n.nodeType === 3 && !!n.textContent?.trim());
}

type SelectStyle = { getPropertyValue(name: string): string };

export function isSelectable<T extends { parentElement: T | null }>(el: T, styleOf: (el: T) => SelectStyle): boolean {
  for (let node: T | null = el; node; node = node.parentElement) {
    const style = styleOf(node);
    const value = style.getPropertyValue('user-select') || style.getPropertyValue('-webkit-user-select');
    if (value && value !== 'auto') return value !== 'none';
  }
  return true;
}

function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  if (document.caretPositionFromPoint) {
    const pos = document.caretPositionFromPoint(x, y);
    return pos && { node: pos.offsetNode, offset: pos.offset };
  }
  const legacy = document as unknown as { caretRangeFromPoint?(x: number, y: number): Range | null };
  const range = legacy.caretRangeFromPoint?.(x, y);
  return range ? { node: range.startContainer, offset: range.startOffset } : null;
}

export function isOverText(x: number, y: number, target: Element): boolean {
  if (!hasOwnText(target)) return false;
  const caret = caretAt(x, y);
  if (!caret || !(caret.node instanceof Text)) return false;
  const { node, offset } = caret;
  const el = node.parentElement;
  if (!el || !target.contains(el) || el.closest('.sr-only,svg,canvas')) return false;
  const style = getComputedStyle(el);
  if (style.visibility !== 'visible' || !isSelectable(el, getComputedStyle)) return false;
  const lineHeight = lineHeightOf(style.lineHeight, style.fontSize);
  const range = document.createRange();
  for (const i of [offset - 1, offset]) {
    if (i < 0 || i >= node.length) continue;
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    for (const rect of range.getClientRects()) if (onGlyph(x, y, rect, lineHeight)) return true;
  }
  return false;
}
