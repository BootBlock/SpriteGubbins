import { describe, expect, it } from 'vitest';
import { imageFrom } from '../test/images.ts';
import type { Rgba } from '../types/quantiser.ts';
import { clearTraceAlpha } from './clearTraceAlpha.ts';
import { pixelOffset, readPixel } from './imageData.ts';

const ART = { r: 40, g: 90, b: 60 };
const CLEARED: Rgba = { r: 0, g: 0, b: 0, a: 0 };

/** One row of pixels of one colour at these alphas. */
const row = (...alphas: readonly number[]): ImageData =>
  imageFrom(alphas.length, 1, (x) => ({ ...ART, a: alphas[x] ?? 0 }));

const alphasOf = (image: ImageData): number[] =>
  Array.from({ length: image.width }, (_, x) => readPixel(image.data, pixelOffset(image.width, x, 0)).a);

describe('clearTraceAlpha', () => {
  it('clears a haze to the one value the rest of the pipeline reads as empty', () => {
    const cleaned = clearTraceAlpha(row(0, 1, 5, 0, 255));

    expect(alphasOf(cleaned)).toEqual([0, 0, 0, 0, 255]);
    expect(readPixel(cleaned.data, pixelOffset(5, 1, 0))).toEqual(CLEARED);
  });

  it('clears trace that touches a sprite, which would widen its box', () => {
    expect(alphasOf(clearTraceAlpha(row(3, 3, 255, 4, 0)))).toEqual([0, 0, 255, 0, 0]);
  });

  it('keeps the whole faint end of a soft edge, and the pixels above it as they were', () => {
    const soft = row(0, 6, 9, 15, 16, 128, 255, 40, 12, 0);

    // Nothing to clear, so nothing is copied either.
    expect(clearTraceAlpha(soft)).toBe(soft);
  });

  it('clears the same faint alpha where nothing joins it to artwork', () => {
    expect(alphasOf(clearTraceAlpha(row(12, 9, 0, 10, 255)))).toEqual([0, 0, 0, 10, 255]);
  });

  it('does not let trace carry a faint pixel to artwork', () => {
    expect(alphasOf(clearTraceAlpha(row(12, 5, 255)))).toEqual([0, 0, 255]);
  });

  it('follows a soft edge diagonally and round a bend, and never across the side of the sheet', () => {
    // Artwork at the top left, a faint path down the diagonal and back up, and a faint pixel at the
    // right end of the row above the path's own, which only a wrapped neighbour would reach.
    const alphas = [
      [255, 0, 0, 0, 0],
      [0, 10, 0, 10, 0],
      [0, 0, 10, 0, 0],
      [0, 0, 0, 0, 0],
      [0, 0, 0, 0, 10],
      [255, 0, 0, 0, 0],
    ];
    const image = imageFrom(5, 6, (x, y) => ({ ...ART, a: alphas[y]?.[x] ?? 0 }));
    const cleaned = clearTraceAlpha(image);
    const alphaAt = (x: number, y: number) => readPixel(cleaned.data, pixelOffset(5, x, y)).a;

    expect([alphaAt(1, 1), alphaAt(2, 2), alphaAt(3, 1)]).toEqual([10, 10, 10]);
    expect(alphaAt(4, 4)).toBe(0);
  });

  it('hands back an opaque sheet, and leaves the one it is given alone', () => {
    const opaque = row(255, 255);
    expect(clearTraceAlpha(opaque)).toBe(opaque);

    const hazed = row(3, 255);
    clearTraceAlpha(hazed);
    expect(alphasOf(hazed)).toEqual([3, 255]);
  });
});
