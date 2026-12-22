import { describe, expect, it } from 'vitest';
import { ASPECT_RATIOS } from '../../types/output.ts';
import type { AspectRatio, TargetSize } from '../../types/output.ts';
import type { CaptionBox } from '../../types/ideogramCaption.ts';
import { UNSUNG_SAVIOUR_HUMANOID_RIG } from '../../constants/presets/unsungSaviourRig.ts';
import { LIBRARY_CONFIGURATIONS } from '../../test/libraryConfigurations.ts';
import { sheetFacts } from '../promptFacts.ts';
import type { SheetFacts } from '../promptFacts.ts';
import { captionGrid } from './captionGrid.ts';
import { captionLayout } from './captionLayout.ts';

const [first] = LIBRARY_CONFIGURATIONS;
if (first === undefined) throw new Error('The library has no configuration.');
const BASE = sheetFacts(first.category, first.subject, { ...first.output, targetModel: 'GPT_IMAGE' });

function facts(count: number, aspectRatio: AspectRatio, over: Partial<SheetFacts> = {}): SheetFacts {
  return { ...BASE, componentCount: count, aspectRatio, rig: null, ...over };
}

function sized(component: TargetSize | null): SheetFacts['sizing'] {
  return { ...BASE.sizing, profile: 'CUSTOM', component };
}

const width = ([, xMin, , xMax]: CaptionBox) => xMax - xMin;
const height = ([yMin, , yMax]: CaptionBox) => yMax - yMin;

/** Whether a clear strip runs between two boxes on at least one axis. */
function apart(a: CaptionBox, b: CaptionBox): boolean {
  return a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1];
}

describe('captionLayout', () => {
  it.each(ASPECT_RATIOS)('keeps every box of a %s sheet inside it and apart from the others', (ratio) => {
    for (const count of [1, 2, 5, 13, 15, 23, 40, 43, 97]) {
      for (const component of [null, { width: 16, height: 32 }, { width: 512, height: 96 }]) {
        const { boxes } = captionLayout(facts(count, ratio, { sizing: sized(component) }));
        expect(boxes).toHaveLength(count);
        for (const [index, box] of boxes.entries()) {
          expect(box.every((edge) => Number.isInteger(edge) && edge > 0 && edge < 1000)).toBe(true);
          expect(box[0]).toBeLessThan(box[2]);
          expect(box[1]).toBeLessThan(box[3]);
          expect(boxes.slice(index + 1).every((other) => apart(box, other))).toBe(true);
        }
      }
    }
  });

  it('lays the components out from left to right and then from top to bottom', () => {
    const { grid, boxes } = captionLayout(facts(15, 'WIDE_16_9'));
    expect(grid).toEqual({ columns: 5, rows: 3 });
    const order = boxes.map(([yMin, xMin]) => yMin * 1000 + xMin);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('boxes a component of no stated size at the share of its cell the profile states', () => {
    const sizing = { ...BASE.sizing, component: null };
    const [high] = captionLayout(
      facts(4, 'SQUARE_1_1', { sizing: { ...sizing, profile: 'HIGH_RESOLUTION' } }),
    ).boxes;
    const [mid] = captionLayout(
      facts(4, 'SQUARE_1_1', { sizing: { ...sizing, profile: 'MID_RESOLUTION' } }),
    ).boxes;
    expect(high).toEqual([100, 100, 400, 400]);
    expect(mid && height(mid) / 500).toBeCloseTo(0.45, 2);
  });

  it('seats a fixed grid of squares in its own cells, whatever the component count', () => {
    const plan = { ...BASE.plan, facings: 'run' as const, fit: 'SAME_SQUARE' as const, cellGrid: 4 };
    const { grid, boxes } = captionLayout(
      facts(9, 'SQUARE_1_1', { plan, sizing: sized({ width: 64, height: 32 }) }),
    );
    expect(grid).toEqual({ columns: 4, rows: 4 });
    expect(boxes[0]).toEqual([50, 50, 200, 200]);
    expect(boxes[8]).toEqual([550, 50, 700, 200]);
  });

  it('gives a component of a stated size that proportion on the sheet’s own canvas', () => {
    const [box] = captionLayout(facts(12, 'WIDE_16_9', { sizing: sized({ width: 16, height: 32 }) })).boxes;
    if (box === undefined) throw new Error('No box.');
    expect((width(box) * 16) / (height(box) * 9)).toBeCloseTo(0.5, 1);
  });

  it('boxes the pieces of a rig at one scale, each in its own proportion', () => {
    const { slots } = UNSUNG_SAVIOUR_HUMANOID_RIG;
    const { boxes } = captionLayout(facts(slots.length, 'SQUARE_1_1', { rig: UNSUNG_SAVIOUR_HUMANOID_RIG }));
    const tallest = Math.max(...slots.map(({ piece_size }) => piece_size.height));
    const scale = Math.max(...boxes.map(height)) / tallest;
    for (const [index, { piece_size: size }] of slots.entries()) {
      const box = boxes[index];
      if (box === undefined) throw new Error('No box.');
      // Each edge is rounded to the schema's whole numbers, so a length is within one of exact.
      expect(Math.abs(height(box) - size.height * scale)).toBeLessThanOrEqual(2);
      expect(Math.abs(width(box) - size.width * scale)).toBeLessThanOrEqual(2);
    }
  });
});

describe('captionGrid', () => {
  it('follows the shape of the sheet and of the component', () => {
    const square = { width: 1, height: 1 };
    expect(captionGrid(8, square, 'TALL_9_16')).toEqual({ columns: 2, rows: 4 });
    expect(captionGrid(3, square, 'ULTRAWIDE_21_9')).toEqual({ columns: 3, rows: 1 });
    expect(captionGrid(4, { width: 8, height: 1 }, 'SQUARE_1_1')).toEqual({ columns: 1, rows: 4 });
  });
});
