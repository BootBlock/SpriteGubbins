import { ASPECT_RATIO_TERMS } from '../../constants/aspectRatioTerms.ts';
import type { AspectRatio, TargetSize } from '../../types/output.ts';

/** The rows and columns the sheet is divided into, every cell the same size. */
export interface CaptionGrid {
  readonly columns: number;
  readonly rows: number;
}

/**
 * The grid that seats `components` cells of `shape` at the largest scale the sheet's shape allows.
 *
 * The full prompt leaves the grid to the generator on every sheet but a fixed one, and a caption that
 * boxes each component has to settle it. It is settled by the question `componentGridScale` asks for
 * the native grid's enlargement, so the boxes never seat a component at less than the scale the
 * caption states: how large can the cells be while all of them still fit. A tie goes to the grid with
 * the fewest empty cells, and then to the one with the fewest columns.
 */
export function captionGrid(components: number, shape: TargetSize, aspectRatio: AspectRatio): CaptionGrid {
  const sheet = ASPECT_RATIO_TERMS[aspectRatio];
  let best = { columns: 1, rows: Math.max(components, 1) };
  let bestScale = 0;
  for (let columns = 1; columns <= components; columns += 1) {
    const rows = Math.ceil(components / columns);
    const scale = Math.min(sheet.width / (columns * shape.width), sheet.height / (rows * shape.height));
    const level = Math.abs(scale - bestScale) < 1e-9;
    if (level ? columns * rows < best.columns * best.rows : scale > bestScale) {
      best = { columns, rows };
      bestScale = scale;
    }
  }
  return best;
}
