import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { decodePng } from '../src/test/decodePng.ts';

/**
 * The three icon files in `public/` are the Gubbins glass tile, at the sizes the app declares.
 *
 * The artwork is drawn by the icon tool the Gubbins applications share, which is not part of this
 * repository, so there is no source here to re-render the files from. What this holds is what a wrong
 * copy would break: a file at the wrong size, one flattened onto an opaque background, and another
 * application's glyph, which has the same tile and a different accent.
 */
const PUBLIC_DIR = resolve(process.cwd(), 'public');
const read = (name: string): Buffer => readFileSync(resolve(PUBLIC_DIR, name));

/** The bytes of one icon directory entry, and of the header a bitmap frame starts with. */
const DIRECTORY_HEADER = 6;
const DIRECTORY_ENTRY = 16;
const BITMAP_HEADER = 40;

/** One pixel of an RGBA image, as `[r, g, b, a]`. */
function pixelAt(pixels: Uint8ClampedArray, size: number, x: number, y: number): number[] {
  const at = (y * size + x) * 4;
  return [...pixels.subarray(at, at + 4)];
}

/** Whether a pixel is the heart’s magenta, a little soft where a small size blends its squares. */
function isMagenta([r = 0, g = 0, b = 0, a = 0]: number[]): boolean {
  return a > 200 && r > 180 && g < 80 && b > 100 && b < r;
}

describe('the manifest icons', () => {
  it.each([192, 512])('draws the heart on a clear background at %d pixels', async (size) => {
    const { width, height, colorType, pixels } = await decodePng(read(`icon-${size}.png`));
    expect([width, height, colorType]).toEqual([size, size, 6]);

    const last = size - 1;
    const corners = [
      [0, 0],
      [last, 0],
      [0, last],
      [last, last],
    ] as const;
    for (const [x, y] of corners) expect(pixelAt(pixels, size, x, y)[3]).toBe(0);
    // The middle of the heart's square just below the centre: 256, 260 on the 512-pixel master.
    expect(pixelAt(pixels, size, size / 2, Math.round(size * (260 / 512)))).toSatisfy(isMagenta);
  });
});

describe('favicon.ico', () => {
  const ico = read('favicon.ico');
  const frames = Array.from({ length: ico.readUInt16LE(4) }, (_, index) => {
    const entry = DIRECTORY_HEADER + DIRECTORY_ENTRY * index;
    return { size: ico.readUInt8(entry), offset: ico.readUInt32LE(entry + 12) };
  });

  it('holds the three sizes a browser asks for', () => {
    expect(frames.map(({ size }) => size)).toEqual([16, 32, 48]);
  });

  it.each(frames)('draws the heart on a clear background at $size pixels', ({ size, offset }) => {
    expect(ico.readUInt16LE(offset + 14)).toBe(32);
    // A bitmap frame is stored bottom row first, in BGRA order.
    const pixel = (x: number, y: number): number[] => {
      const at = offset + BITMAP_HEADER + ((size - 1 - y) * size + x) * 4;
      const [b = 0, g = 0, r = 0, a = 0] = ico.subarray(at, at + 4);
      return [r, g, b, a];
    };
    expect(pixel(0, 0)[3]).toBe(0);
    expect(pixel(size - 1, size - 1)[3]).toBe(0);
    expect(pixel(size / 2, Math.floor(size * 0.45))).toSatisfy(isMagenta);
  });
});
