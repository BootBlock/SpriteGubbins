import { beforeAll, describe, expect, it } from 'vitest';
import { loadCorpusSheet } from './sheetCorpus.ts';
import { calibrationSettings } from './calibrationSettings.ts';
import { DEFAULT_KEY_TOLERANCE } from '../src/constants/quantiser.ts';
import { ARTWORK_ALPHA_FLOOR, TRACE_ALPHA_CEILING } from '../src/constants/traceAlpha.ts';
import { borderKeyShare } from '../src/utils/borderKeyShare.ts';
import { clearTraceAlpha } from '../src/utils/clearTraceAlpha.ts';
import { CHANNELS_PER_PIXEL, createImage } from '../src/utils/imageData.ts';
import { keyBackground } from '../src/utils/keyBackground.ts';
import { measureSheetScale } from '../src/utils/pixelGrid.ts';
import { quantiseImage } from '../src/utils/quantiseImage.ts';

/**
 * What a haze of trace alpha does to the readings of a real sheet, and that `clearTraceAlpha` undoes
 * it.
 *
 * `glyph_sprite_sheet.png` arrived with one: 148,610 of its pixels stand at an alpha of 1 to 5. It has
 * no clean version to compare with, so the second suite makes a haze of its own: the reference sheet
 * keyed to transparent, with alpha 1 to 5 put into its empty areas and each channel rounded as a
 * browser rounds it on the way through a premultiplied canvas. The damaged readings are pinned beside the repaired
 * ones because they are why the pass exists; one that stops being damaged is a reading that learnt to
 * ignore the haze by itself.
 */
const MAGENTA = { r: 255, g: 0, b: 255, a: 255 } as const;

/** The empty area filled with trace alpha: of one `tint`, or of any colour at all where there is none. */
function hazed(clean: ImageData, tint: readonly [number, number, number] | null): ImageData {
  const image = createImage(clean.width, clean.height);
  image.data.set(clean.data);
  let seed = 7;
  const random = (): number => {
    seed = (seed * 1_103_515_245 + 12_345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let at = 0; at < image.data.length; at += CHANNELS_PER_PIXEL) {
    if (image.data[at + 3] !== 0) continue;
    const alpha = 1 + Math.floor(random() * TRACE_ALPHA_CEILING);
    for (let channel = 0; channel < 3; channel += 1) {
      const premultiplied = Math.round(((tint?.[channel] ?? random() * 255) * alpha) / 255);
      image.data[at + channel] = Math.round((premultiplied * 255) / alpha);
    }
    image.data[at + 3] = alpha;
  }
  return image;
}

/** The settings the colour budget is read at: few enough colours for a haze to crowd the artwork out. */
const budgetAt = (grid: number) =>
  calibrationSettings({ grid, reduction: { kind: 'MAX_COLORS', maxColors: 16 } });

describe('the haze a generated sheet arrived with', () => {
  let arrived: ImageData;
  let cleaned: ImageData;

  beforeAll(async () => {
    arrived = await loadCorpusSheet('glyph_sprite_sheet.png');
    cleaned = clearTraceAlpha(arrived);
  }, 120_000);

  /** How many pixels stand at an alpha from `low` to `high`. */
  const countAlpha = (image: ImageData, low: number, high: number): number => {
    let count = 0;
    for (let at = 3; at < image.data.length; at += CHANNELS_PER_PIXEL) {
      const alpha = image.data[at] ?? 0;
      if (alpha >= low && alpha <= high) count += 1;
    }
    return count;
  };

  it('goes, and leaves the soft glow of the artwork', () => {
    expect(countAlpha(arrived, 1, TRACE_ALPHA_CEILING)).toBe(148_610);
    expect(countAlpha(cleaned, 1, TRACE_ALPHA_CEILING)).toBe(0);
    // Of the faint pixels between, the 1,305 that no run joins to a glyph go with it.
    expect(countAlpha(arrived, TRACE_ALPHA_CEILING + 1, ARTWORK_ALPHA_FLOOR - 1)).toBe(22_236);
    expect(countAlpha(cleaned, TRACE_ALPHA_CEILING + 1, ARTWORK_ALPHA_FLOOR - 1)).toBe(20_931);
    expect(countAlpha(cleaned, ARTWORK_ALPHA_FLOOR, 255)).toBe(countAlpha(arrived, ARTWORK_ALPHA_FLOOR, 255));
  });

  it('hides the pixel scale, and takes colours from the budget, until it goes', () => {
    expect(measureSheetScale(arrived)).toBeNull();
    expect(measureSheetScale(cleaned)).toEqual({ grid: 6, measurement: 'REPEAT_DISTANCE' });

    expect(quantiseImage(arrived, budgetAt(4)).colors).toBe(6);
    expect(quantiseImage(cleaned, budgetAt(4)).colors).toBe(10);
  }, 120_000);
});

describe('a haze of trace alpha on the reference sheet', () => {
  let clean: ImageData;
  let noisy: ImageData;

  beforeAll(async () => {
    const sheet = await loadCorpusSheet('armour.png');
    clean = keyBackground(sheet, { color: MAGENTA, tolerance: DEFAULT_KEY_TOLERANCE }).image;
    noisy = hazed(clean, null);
  }, 120_000);

  it('is taken out whole, and nothing else is', () => {
    expect(clearTraceAlpha(noisy).data).toEqual(clean.data);
  });

  it('hides the pixel scale of the sheet until it is taken out', () => {
    expect(measureSheetScale(noisy)).toBeNull();
    expect(measureSheetScale(clearTraceAlpha(noisy))).toEqual({ grid: 3, measurement: 'REPEAT_DISTANCE' });
  }, 120_000);

  it('takes the colour budget from the artwork until it is taken out', () => {
    expect(quantiseImage(noisy, budgetAt(3)).colors).toBe(2);
    expect(quantiseImage(clearTraceAlpha(noisy), budgetAt(3)).colors).toBe(16);
  }, 120_000);

  it('makes a transparent border read as the key colour until it is taken out', () => {
    const tinted = hazed(clean, [255, 0, 255]);

    expect(borderKeyShare(tinted, MAGENTA, DEFAULT_KEY_TOLERANCE)).toBe(1);
    expect(borderKeyShare(clearTraceAlpha(tinted), MAGENTA, DEFAULT_KEY_TOLERANCE)).toBe(0);
  });
});
