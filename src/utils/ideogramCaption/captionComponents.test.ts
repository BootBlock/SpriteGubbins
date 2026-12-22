import { describe, expect, it } from 'vitest';
import type { InventoryItem } from '../../types/inventoryItem.ts';
import { captionComponents } from './captionComponents.ts';
import { glyphOf } from './glyphOf.ts';
import { shortenedTo } from './shortenedTo.ts';

function item(over: Partial<InventoryItem>): InventoryItem {
  const count = over.count ?? 1;
  const slots = Array.from({ length: count }, (_, index) => `slot-${String(index + 1)}`);
  return {
    label: 'slot',
    description: 'Slot',
    parts: [],
    count,
    slots,
    slotFacings: slots.map(() => null),
    kind: 'structure',
    authored: true,
    ownLook: false,
    group: null,
    facings: 'run',
    ...over,
  };
}

const named = (over: Partial<InventoryItem>, planView = false) =>
  captionComponents([item(over)], planView).map(({ name, detail }) =>
    detail === '' ? name : `${name} — ${detail}`,
  );

describe('captionComponents', () => {
  it('names one drawing of a line drawn at several facings, and says how it is turned', () => {
    const heads = {
      description: 'Heads: front, right side',
      count: 2,
      slotFacings: ['front', 'right side'] as const,
      facings: ['front', 'right side'] as const,
    };
    expect(named(heads)).toEqual([
      'One of the heads, facing the camera squarely, front in full view',
      'One of the heads, full profile facing screen-right, its own right side to the camera',
    ]);
    expect(named(heads, true)[1]).toBe('One of the heads, front pointing to the right of the image');
  });

  it('drops the section a line cites for its yaws', () => {
    const [unit] = named({
      description: 'Drive unit, at each of the yaws section [SEC:CAMERA] lists',
      slotFacings: ['back'],
      facings: ['back'],
    });
    expect(unit).toBe('Drive unit, facing directly away, rear in full view');
  });

  it('gives each part of a line its own item of the list, and nothing the name already says', () => {
    expect(
      named({
        label: 'brows',
        description: 'Brows ×2: level, pinched upward at the inner ends',
        count: 2,
        parts: ['brows-level', 'brows-pinched'],
        slots: ['brows-level', 'brows-pinched'],
      }),
    ).toEqual(['Brows level', 'Brows pinched — pinched upward at the inner ends']);
  });

  it('counts a multiplied item as that many of the line’s components', () => {
    const slots = ['lamp', 'hard-point-1', 'hard-point-2'];
    const components = named({
      label: 'fittings',
      description: 'Fittings: lamp ×1, tow or hard point ×2',
      count: 3,
      parts: slots,
      slots,
    });
    expect(components[2]).toBe('Hard point 2 — tow or hard point');
  });

  it('gives every component the whole list where the line does not itemise them', () => {
    expect(
      named({ label: 'floor', description: 'Floor ×2: one base tile and low variants', count: 2 })[1],
    ).toBe('Floor, 2 of 2 — one base tile and low variants');
  });

  it('leaves the reader’s own words alone', () => {
    const own = { authored: false, label: 'x' };
    expect(named({ ...own, description: '**3 tails** [SEC:CAMERA] ×1' })).toEqual([
      '**3 tails** [SEC:CAMERA]',
    ]);
    expect(named({ ...own, description: 'horn ×2', count: 2 })[1]).toBe('Horn, 2 of 2');
    expect(named({ ...own, description: 'semi-rigid fin ×1' })).toEqual(['Semi-rigid fin']);
  });

  it('numbers the copies of a reader’s piece drawn at every facing', () => {
    const facings = ['front', 'back'] as const;
    const wings = named({
      authored: false,
      description: 'wing ×2: front, back',
      count: 4,
      slotFacings: ['front', 'front', 'back', 'back'],
      facings,
    });
    expect(wings[3]).toBe('Wing, 2 of 2, facing directly away, rear in full view');
  });
});

describe('glyphOf', () => {
  it('reads the character a font line names, and none from anything else', () => {
    expect(glyphOf(item({ description: 'Capital A' }))).toBe('A');
    expect(glyphOf(item({ description: 'Lower-case z' }))).toBe('z');
    expect(glyphOf(item({ description: 'Quotation mark — U+0022' }))).toBe('"');
    expect(glyphOf(item({ description: 'Capital A', authored: false }))).toBeNull();
    expect(glyphOf(item({ description: 'Capital plinth' }))).toBeNull();
  });
});

describe('shortenedTo', () => {
  it('cuts between words and leaves no trailing punctuation', () => {
    expect(shortenedTo('a red flask, corked', 100)).toBe('a red flask, corked');
    expect(shortenedTo('a red flask, corked', 14)).toBe('a red flask');
    expect(shortenedTo('unbroken', 3)).toBe('');
  });
});
