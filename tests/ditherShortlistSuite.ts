import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadCorpusSheet } from './sheetCorpus.ts';
import { calibrationSettings } from './calibrationSettings.ts';
import { toConeField, type ConeField } from './cellDistance.ts';
import { ditherFigureRow } from './ditherFigureRow.ts';
import { machineReduction } from './machineReductions.ts';
import { BLUE_NOISE_LEVELS } from '../src/constants/quantiser.ts';
import { countColors } from '../src/utils/imageData.ts';
import { buildPalette } from '../src/utils/wuQuantiser.ts';
import { flatPlanCount, type PlanSearch } from './flatPlanCount.ts';
import { quantiseImage } from '../src/utils/quantiseImage.ts';
import type { ColorReduction } from '../src/types/quantiser.ts';

/**
 * The table `DITHER_SHORTLIST` states, re-derived from the reference sheet against the sheet with no
 * palette step, one column per shortlist size. See `calibrationSettings.ts` for why the
 * docblock-figure suites exist.
 *
 * **Each column overrides the constant and re-imports the pipeline**, because the constant also
 * sizes `mixingPlan`'s scratch arrays when the module loads, so there is no argument to pass a
 * different size through. The unrestricted column is the constant at 128, the longest list palette
 * the tab admits, which leaves every entry of every palette here a candidate.
 *
 * For the shipped 2 and for 3 it also counts, per row, the colours the plan search finds no mixture
 * for and draws flat, which is the structural cost the constant's docblock weighs 2 against 3 by.
 *
 * The Game Boy's four greens make every column from 4 up one search, so the table leaves its 6 and
 * 8 cells blank and this does not measure them; its 4 and unrestricted cells are both pinned, which
 * is what holds them equal.
 *
 * Run as two files, `quantiser-figures-dither-shortlist.test.ts` over the five shortlists and
 * `-unrestricted.test.ts` over the unrestricted column alone, because that column's search over
 * every pair of the palette costs more than the other five columns together.
 */

/** Each row is a reading of the whole pipeline, and the unrestricted plan search scans every pair. */
vi.setConfig({ testTimeout: 300_000, hookTimeout: 300_000 });

/** The shortlist sizes the table has columns for, 128 standing for unrestricted. */
export type ShortlistColumn = 2 | 3 | 4 | 6 | 8 | 128;

interface TableRow {
  readonly name: string;
  readonly reduction: ColorReduction;
}

const ROWS: readonly TableRow[] = [64, 16, 8].map((maxColors) => ({
  name: `budget ${String(maxColors)}`,
  reduction: { kind: 'MAX_COLORS', maxColors },
}));

const GAME_BOY_ROW: TableRow = { name: 'Game Boy', reduction: machineReduction('GAME_BOY_DMG') };

/** The table's rows, budget 64, 16 and 8 and then the Game Boy where the column measures it. */
const TABLE: Readonly<Record<ShortlistColumn, readonly (readonly number[])[]>> = {
  2: [
    [1.658, 0.58, 0.328],
    [3.329, 1.247, 0.778],
    [4.95, 1.908, 1.185],
    [92.003, 85.15, 87.897],
  ],
  3: [
    [2.115, 0.634, 0.353],
    [4.319, 1.414, 0.816],
    [6.68, 2.254, 1.283],
    [93.917, 84.924, 87.504],
  ],
  4: [
    [2.634, 0.69, 0.366],
    [5.094, 1.54, 0.874],
    [7.669, 2.455, 1.355],
    [94.332, 84.983, 87.523],
  ],
  6: [
    [3.228, 0.846, 0.447],
    [6.413, 1.882, 1.027],
    [8.978, 2.709, 1.468],
  ],
  8: [
    [3.765, 0.979, 0.528],
    [7.356, 2.142, 1.121],
    [10.847, 2.958, 1.65],
  ],
  128: [
    [7.498, 1.957, 1.027],
    [9.179, 2.589, 1.349],
    [10.847, 2.958, 1.65],
    [94.332, 84.983, 87.523],
  ],
};

/**
 * Of the resolved sheet's colours each row's palette does not hold, how many the plan search draws
 * flat — the structural cost of a short list, stated for the shipped 2 against 3. The rows are the
 * table's, the palette the one `ditherImage` builds, and 64 the blue-noise tile's levels.
 */
const FLAT_PLANS: Readonly<Partial<Record<ShortlistColumn, readonly (readonly number[])[]>>> = {
  2: [
    [9_911, 1_526],
    [9_959, 1_857],
    [9_967, 2_076],
    [9_975, 5_010],
  ],
  3: [
    [9_911, 599],
    [9_959, 1_104],
    [9_967, 744],
    [9_975, 2_738],
  ],
};

export function ditherShortlistSuite(columns: readonly ShortlistColumn[]): void {
  describe('the DITHER_SHORTLIST table', () => {
    let sheet: ImageData;
    let resolved: ImageData;
    let reference: ConeField;
    let width: number;
    let height: number;

    beforeAll(async () => {
      sheet = await loadCorpusSheet('armour.png');
      resolved = quantiseImage(sheet, calibrationSettings({ reduction: null })).image;
      reference = toConeField(resolved);
      ({ width, height } = resolved);
    });

    it('measures against the resolved sheet the docblock names', () => {
      expect(width * height).toBe(43_681);
      expect(countColors(resolved)).toBe(9_975);
      expect(countColors(sheet)).toBe(218_978);
    });

    describe.each(columns)('the column for a shortlist of %i', (size) => {
      let pipeline: typeof import('../src/utils/quantiseImage.ts');
      let search: PlanSearch;

      beforeAll(async () => {
        vi.resetModules();
        vi.doMock('../src/constants/quantiser.ts', async (original) => ({
          ...(await original<object>()),
          DITHER_SHORTLIST: size,
        }));
        pipeline = await import('../src/utils/quantiseImage.ts');
        search = await import('../src/utils/mixingPlan.ts');
      });

      afterAll(() => {
        vi.doUnmock('../src/constants/quantiser.ts');
        vi.resetModules();
      });

      const rows = size <= 4 || size === 128 ? [...ROWS, GAME_BOY_ROW] : ROWS;
      it.each(rows.map((row, index) => ({ ...row, index })))('$name', ({ reduction, index }) => {
        const image = pipeline.quantiseImage(
          sheet,
          calibrationSettings({ dither: 'BLUE_NOISE', reduction }),
        ).image;
        expect(ditherFigureRow(reference, image, width, height)).toEqual(TABLE[size][index]);
      });

      const flatPlans = FLAT_PLANS[size];
      if (flatPlans !== undefined) {
        it('draws flat the colours it finds no pair for', () => {
          const counts = [...ROWS, GAME_BOY_ROW].map(({ reduction }) => {
            const palette =
              reduction.kind === 'MAX_COLORS'
                ? buildPalette(resolved, reduction.maxColors)
                : reduction.kind === 'PALETTE'
                  ? reduction.entries
                  : [];
            const { missing, flat } = flatPlanCount(resolved, palette, search, BLUE_NOISE_LEVELS);
            return [missing, flat];
          });
          expect(counts).toEqual(flatPlans);
        });
      }
    });
  });
}
