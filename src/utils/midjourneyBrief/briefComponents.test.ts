import { describe, expect, it } from 'vitest';
import { briefFor } from '../../test/briefParts.ts';
import { LIBRARY_CONFIGURATIONS } from '../../test/libraryConfigurations.ts';
import { reachableSheets } from '../../test/reachableSheets.ts';
import type { InventoryItem } from '../../types/inventoryItem.ts';
import { inventoryItems } from '../inventoryItems.ts';
import { sheetFacts } from '../promptFacts.ts';
import { briefComponents } from './briefComponents.ts';
import type { ComponentDetail } from './briefDetail.ts';

/** One entry of an inventory, with everything a line is not written from left plain. */
function item(description: string, overrides: Partial<InventoryItem> = {}): InventoryItem {
  return {
    label: description,
    description,
    authored: true,
    ownLook: false,
    parts: [],
    count: 1,
    slots: [],
    slotFacings: [null],
    kind: null,
    group: null,
    facings: 'run',
    ...overrides,
  };
}

const lineOf = (entry: InventoryItem, detail: ComponentDetail): string | undefined =>
  briefComponents([entry], detail)[0];

const DETAILS = ['WHOLE', 'DEPICTION', 'OPENING', 'NAME'] as const satisfies readonly ComponentDetail[];

describe('briefComponents, one line at each length', () => {
  it('cuts a line with a depiction and a note down to its name, one part at a time', () => {
    const bolt = item(
      'Fire bolt — a dart of flame, trailing sparks — a spell icon, its dominant colour ember orange',
    );
    expect(DETAILS.map((detail) => lineOf(bolt, detail))).toEqual([
      'Fire bolt: a dart of flame, trailing sparks, a spell icon, its dominant colour ember orange',
      'Fire bolt: a dart of flame, trailing sparks, ember orange',
      'Fire bolt: a dart of flame',
      'Fire bolt',
    ]);
  });

  it('drops a note that names no colour whole, at the first cut', () => {
    const bolt = item('Fire bolt — a dart of flame — drawn at the scale of the set');
    expect(lineOf(bolt, 'WHOLE')).toBe('Fire bolt: a dart of flame, drawn at the scale of the set');
    expect(lineOf(bolt, 'DEPICTION')).toBe('Fire bolt: a dart of flame');
  });

  it('keeps the variants a line lists after a colon until the list is cut, and its count throughout', () => {
    const legs = item('Upper forelegs: neutral vertical, forward, backward', { count: 3 });
    expect(DETAILS.map((detail) => lineOf(legs, detail))).toEqual([
      'Upper forelegs: neutral vertical, forward, backward (3)',
      'Upper forelegs: neutral vertical, forward, backward (3)',
      'Upper forelegs (3)',
      'Upper forelegs (3)',
    ]);
  });

  it('adds no count to a line that already states one, or that draws one', () => {
    expect(lineOf(item('Sparks ×4 — a burst of four', { count: 4 }), 'WHOLE')).toBe(
      'Sparks ×4: a burst of four',
    );
    expect(lineOf(item('4 sparks in a burst', { count: 4 }), 'WHOLE')).toBe('4 sparks in a burst');
    expect(lineOf(item('Spark ×1 — a single mote'), 'WHOLE')).toBe('Spark: a single mote');
  });

  it('leaves the reader’s own line whole at every length, without a multiplier of one', () => {
    const typed = item('Sensor Vane, long and swept back — brass ×2', { authored: false, count: 2 });
    const single = item('Tail Spike ×1', { authored: false });
    for (const detail of DETAILS) {
      expect(lineOf(typed, detail), detail).toBe('Sensor Vane, long and swept back — brass ×2');
      expect(lineOf(single, detail), detail).toBe('Tail Spike');
    }
  });

  it('states a line drawn at every facing once, with how many are drawn in each view', () => {
    const facings = ['front', 'right side', 'back'] as const;
    const heads = item('Heads: one per direction, at each of the yaws front, right side and back', {
      count: 3,
      facings,
      slotFacings: [...facings],
    });
    const arms = item('Upper arms: neutral, raised', {
      count: 6,
      facings,
      slotFacings: [...facings, ...facings],
    });
    const vane = item('Sensor Vane ×3', { authored: false, count: 3, facings, slotFacings: [...facings] });
    for (const detail of DETAILS) {
      expect(lineOf(heads, detail), detail).toBe('Heads, one in each view');
      expect(lineOf(arms, detail), detail).toBe('Upper arms, 2 in each view');
      expect(lineOf(vane, detail), detail).toBe('Sensor Vane, one in each view');
    }
  });

  it('keeps the next longer form of two lines a shorter form would write alike', () => {
    const items = [
      item('Minor flask — a round flask of red potion, stoppered with cork'),
      item('Minor flask — a tall bottle of blue potion, stoppered with wax'),
      item('Bread ration — a crusty loaf, scored on top'),
    ];
    expect(briefComponents(items, 'NAME')).toEqual([
      'Minor flask: a round flask of red potion',
      'Minor flask: a tall bottle of blue potion',
      'Bread ration',
    ]);
  });

  it.each(DETAILS)('writes no two lines alike at %s, where the entries differ at all', (detail) => {
    // Two entries that share a name and an opening clause, and differ after it. One step longer is
    // not always long enough to tell them apart, and a line written twice is a component drawn twice.
    const items = [
      item('Minor flask — a round flask, red potion — its dominant colour crimson'),
      item('Minor flask — a round flask, blue potion — its dominant colour cobalt'),
    ];
    const lines = briefComponents(items, detail);
    expect(new Set(lines).size, lines.join('\n')).toBe(lines.length);
  });
});

describe('the lines of a sheet drawn at several facings', () => {
  /** Every sheet whose lines the brief writes, with the entries it writes them from. */
  const SHEETS = [
    ...LIBRARY_CONFIGURATIONS.map(({ name, category, subject, output }) => ({
      where: name,
      category,
      subject,
      output: { ...output, targetModel: 'MIDJOURNEY' as const },
    })),
    ...reachableSheets().map(({ where, category, subject, output }) => ({
      where,
      category,
      subject,
      output: { ...output, targetModel: 'MIDJOURNEY' as const },
    })),
  ];

  it('draws a whole number of each entry in every view', () => {
    // The line says how many are drawn in each view, which is the entry's count shared between its
    // facings. A count the facings do not divide would be written as a fraction of a component.
    const fractions: string[] = [];
    let inViews = 0;
    for (const { where, category, subject, output } of SHEETS) {
      for (const entry of inventoryItems(sheetFacts(category, subject, output))) {
        if (entry.facings === 'run' || !entry.slotFacings.some((facing) => facing !== null)) continue;
        inViews += 1;
        if (!Number.isInteger(entry.count / entry.facings.length)) {
          fractions.push(
            `${where}: ${entry.description} (${String(entry.count)} over ${String(entry.facings.length)})`,
          );
        }
      }
    }
    expect(inViews, 'no sheet reached an entry drawn at every facing').toBeGreaterThan(0);
    expect(fractions).toEqual([]);
  });

  it('writes no fraction and no “NaN” into a compiled line', () => {
    for (const { where, category, subject, output } of SHEETS) {
      expect(briefFor(category, subject, output), where).not.toMatch(
        /(?:\d\.\d+|NaN|undefined) in each view/,
      );
    }
  });
});
