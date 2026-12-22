import { ARTWORK_ALPHA_FLOOR, TRACE_ALPHA_CEILING } from '../constants/traceAlpha.ts';
import { alphaAt, CHANNELS_PER_PIXEL, createImage, FULLY_TRANSPARENT } from './imageData.ts';

/**
 * The sheet with its empty areas empty: the haze of near-zero alpha some models leave there, cleared.
 *
 * **Run once, where a file becomes pixels** (`useImageFile`), rather than as a threshold in each pass
 * that asks whether a pixel is there. Every reading of an arriving sheet asks that — the scale
 * readings, the mesh, the budget's palette, the keying offer, the colour count — and a haze misled
 * each of them: its colours are rounding noise at full strength, so on `test_sprites/armour.png`, keyed
 * to transparent and hazed, the pixel scale found no answer and a budget of 16 colours drew two.
 * `tests/trace-alpha.test.ts` pins that. After this, an alpha of zero is the one spelling of empty,
 * which is what `FULLY_TRANSPARENT` means to all of them.
 *
 * **A soft edge keeps its faint end.** A pixel under {@link ARTWORK_ALPHA_FLOOR} stays where a run of
 * pixels above {@link TRACE_ALPHA_CEILING} joins it to artwork, eight ways as `spriteSegments` joins
 * them, so a glow still fades out rather than stopping at a step. The same alpha standing alone in an
 * empty area is haze.
 *
 * A cleared pixel is written `{0, 0, 0, 0}`, the value `keyBackground` gives a keyed one. The argument
 * comes back by reference where there is nothing to clear, which is every opaque sheet.
 *
 * Pure: one `ImageData` in, one out.
 */
export function clearTraceAlpha(image: ImageData): ImageData {
  const { width, height, data } = image;
  let faint = 0;
  let trace = 0;
  for (let offset = 0; offset < data.length; offset += CHANNELS_PER_PIXEL) {
    const alpha = alphaAt(data, offset);
    if (isFaint(alpha)) faint += 1;
    else if (alpha !== FULLY_TRANSPARENT && alpha <= TRACE_ALPHA_CEILING) trace += 1;
  }
  if (faint + trace === 0) return image;

  const edge = softEdge(image, faint);
  if (trace === 0 && edge.count === faint) return image;

  const output = createImage(width, height);
  output.data.set(data);
  for (let index = 0; index < width * height; index += 1) {
    const offset = index * CHANNELS_PER_PIXEL;
    if (alphaAt(data, offset) >= ARTWORK_ALPHA_FLOOR || edge.kept[index] === 1) continue;
    // A pixel that arrived clear keeps the colour it came with, as `hardenSilhouette` leaves it.
    if (alphaAt(data, offset) !== FULLY_TRANSPARENT) {
      output.data.fill(0, offset, offset + CHANNELS_PER_PIXEL);
    }
  }
  return output;
}

/** Whether an alpha is above trace and under artwork, so that what it touches decides. */
function isFaint(alpha: number): boolean {
  return alpha > TRACE_ALPHA_CEILING && alpha < ARTWORK_ALPHA_FLOOR;
}

/**
 * Which faint pixels a run of faint pixels joins to artwork, and how many there are.
 *
 * A flood outward from the faint pixels that touch artwork. Each is queued once at most, so a queue of
 * `faint` entries cannot overflow.
 */
function softEdge(image: ImageData, faint: number): { readonly kept: Uint8Array; readonly count: number } {
  const { width, height, data } = image;
  const kept = new Uint8Array(faint === 0 ? 0 : width * height);
  const queue = new Int32Array(faint);
  let count = 0;

  const alphaOf = (index: number): number => alphaAt(data, index * CHANNELS_PER_PIXEL);
  const keep = (index: number): void => {
    if (kept[index] === 1 || !isFaint(alphaOf(index))) return;
    kept[index] = 1;
    queue[count] = index;
    count += 1;
  };
  /** Whether `visit` answers true for any of the eight neighbours; it stops at the first. */
  const someNeighbour = (index: number, visit: (neighbour: number) => boolean): boolean => {
    const x = index % width;
    const y = (index - x) / width;
    for (let row = Math.max(0, y - 1); row <= Math.min(height - 1, y + 1); row += 1) {
      for (let column = Math.max(0, x - 1); column <= Math.min(width - 1, x + 1); column += 1) {
        const neighbour = row * width + column;
        if (neighbour !== index && visit(neighbour)) return true;
      }
    }
    return false;
  };
  const isArtwork = (index: number): boolean => alphaOf(index) >= ARTWORK_ALPHA_FLOOR;
  const spread = (index: number): boolean => {
    keep(index);
    return false;
  };

  if (faint === 0) return { kept, count };
  for (let index = 0; index < width * height; index += 1) {
    if (isFaint(alphaOf(index)) && someNeighbour(index, isArtwork)) keep(index);
  }
  for (let next = 0; next < count; next += 1) someNeighbour(queue[next] ?? 0, spread);
  return { kept, count };
}
