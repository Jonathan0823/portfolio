// Whether selectable text is drawn under the pointer, which turns it into an I-beam.

/** how tall a `line-height: normal` line is, as a share of the font size */
const NORMAL_LINE = 1.2;

export function lineHeightOf(lineHeight: string, fontSize: string): number {
  return parseFloat(lineHeight) || parseFloat(fontSize) * NORMAL_LINE;
}

/** Whether the point is on a character's box, stretched to the line height so it holds between a paragraph's lines. */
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

/** An element with no text of its own cannot have text on top at any point: it is ruled out without touching layout. */
export function hasOwnText(el: { childNodes: ArrayLike<{ nodeType: number; textContent: string | null }> }): boolean {
  return Array.from(el.childNodes).some((n) => n.nodeType === 3 && !!n.textContent?.trim());
}

function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  if (document.caretPositionFromPoint) {
    const pos = document.caretPositionFromPoint(x, y);
    return pos && { node: pos.offsetNode, offset: pos.offset };
  }
  // older WebKit has only the non-standard call, typed here so its deprecation does not follow
  const legacy = document as unknown as { caretRangeFromPoint?(x: number, y: number): Range | null };
  const range = legacy.caretRangeFromPoint?.(x, y);
  return range ? { node: range.startContainer, offset: range.startOffset } : null;
}

/** `target` is the element on top at (x, y). */
export function isOverText(x: number, y: number, target: Element): boolean {
  if (!hasOwnText(target)) return false;
  const caret = caretAt(x, y);
  if (!caret || !(caret.node instanceof Text)) return false;
  const { node, offset } = caret;
  const el = node.parentElement;
  // the text must belong to what is on top at this point, not to something covered or merely nearby
  if (!el || !target.contains(el) || el.closest('.sr-only,svg,canvas')) return false;
  const style = getComputedStyle(el);
  if (style.userSelect === 'none' || style.visibility !== 'visible') return false;
  const lineHeight = lineHeightOf(style.lineHeight, style.fontSize);
  // the caret snaps to the nearest character even from empty space, so check the point is really on one
  const range = document.createRange();
  for (const i of [offset - 1, offset]) {
    if (i < 0 || i >= node.length) continue;
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    for (const rect of range.getClientRects()) if (onGlyph(x, y, rect, lineHeight)) return true;
  }
  return false;
}
