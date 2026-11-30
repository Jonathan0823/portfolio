import { describe, expect, it } from 'vitest';
import { hasOwnText, lineHeightOf, onGlyph, isSelectable } from './text-hit';

describe('lineHeightOf', () => {
  it('reads a pixel line height and estimates a normal one from the font size', () => {
    expect(lineHeightOf('24px', '16px')).toBe(24);
    expect(lineHeightOf('normal', '10px')).toBe(12);
  });
});

describe('onGlyph', () => {
  const rect = { left: 10, right: 18, top: 100, bottom: 116 };

  it('stretches the character box to the line height, above and below only', () => {
    expect(onGlyph(14, 97, rect, 24)).toBe(true);
    expect(onGlyph(14, 119, rect, 24)).toBe(true);
    expect(onGlyph(14, 95, rect, 24)).toBe(false);
    expect(onGlyph(19, 108, rect, 24)).toBe(false);
  });

  it('never shrinks the box, and ignores a character with no width', () => {
    expect(onGlyph(14, 116, rect, 8)).toBe(true);
    expect(onGlyph(10, 108, { ...rect, right: 10 }, 24)).toBe(false);
  });
});

describe('hasOwnText', () => {
  const node = (nodeType: number, textContent: string) => ({ nodeType, textContent });

  it('counts only non-blank text nodes that are direct children', () => {
    expect(hasOwnText({ childNodes: [node(1, 'inside a child'), node(3, ' word ')] })).toBe(true);
    expect(hasOwnText({ childNodes: [node(1, 'inside a child'), node(3, '\n  ')] })).toBe(false);
  });
});

describe('isSelectable', () => {
  type Node = { value: string; parentElement: Node | null };
  const chain = (...values: string[]): Node =>
    values.reduceRight<Node | null>((parentElement, value) => ({ value, parentElement }), null)!;
  const styleOf = (n: Node) => ({ getPropertyValue: (name: string) => (name === 'user-select' ? n.value : '') });

  it('follows the nearest element that sets a value', () => {
    expect(isSelectable(chain('auto', 'auto'), styleOf)).toBe(true);
    expect(isSelectable(chain('auto', 'none'), styleOf)).toBe(false);
    expect(isSelectable(chain('text', 'none'), styleOf)).toBe(true);
  });

  it('reads the prefixed name where it is the only one', () => {
    const webkit = (n: Node) => ({
      getPropertyValue: (name: string) => (name === '-webkit-user-select' ? n.value : ''),
    });
    expect(isSelectable(chain('auto', 'none'), webkit)).toBe(false);
  });
});
