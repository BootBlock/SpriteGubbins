import { ASPECT_RATIO_TERMS } from '../../constants/aspectRatioTerms.ts';
import { TILE_SHARE } from '../../constants/promptText/tileShare.ts';
import { SHEET_CELL_PITCH } from '../../constants/sheetCanvas.ts';
import type { CaptionBox } from '../../types/ideogramCaption.ts';
import type { TargetSize } from '../../types/output.ts';
import type { SheetFacts } from '../promptFacts.ts';
import { captionGrid } from './captionGrid.ts';
import type { CaptionGrid } from './captionGrid.ts';

/** The far edge of the vendor's coordinate space, on both axes. */
const EXTENT = 1000;

const SQUARE: TargetSize = { width: 1, height: 1 };

/** The grid of a sheet and the box of every component on it, in reading order. */
export interface CaptionLayout {
  readonly grid: CaptionGrid;
  readonly boxes: readonly CaptionBox[];
}

/** The facts a layout is decided by. */
export type LayoutFacts = Pick<SheetFacts, 'plan' | 'componentCount' | 'aspectRatio' | 'rig' | 'sizing'>;

/**
 * Where each component goes, at the scale the full prompt states for the same sheet.
 *
 * - **A component of a stated size** is boxed in that proportion, with `SHEET_CELL_PITCH` between it
 *   and its neighbours: the spacing the native grid's enlargement was derived from. A loaded rig states
 *   a size for each piece, so its boxes differ in size and share one scale.
 * - **Every other component** is boxed at the resolution profile's share of its cell. `TILE_SHARE` is
 *   the exact figure a fixed grid of squares is told, and it is inside the range the other sheets are
 *   told, so the box and the sentence beside it agree on both.
 *
 * Every box is centred in a cell of its own and is smaller than it, so no two boxes meet and none
 * reaches the edge of the sheet.
 */
export function captionLayout({
  plan,
  componentCount,
  aspectRatio,
  rig,
  sizing,
}: LayoutFacts): CaptionLayout {
  const pieces = rig?.slots.map((slot) => slot.piece_size) ?? [];
  const stated =
    pieces.length > 0 ? largestOf(pieces) : plan.cellGrid === undefined ? sizing.component : null;
  const shape = stated ?? SQUARE;
  const grid =
    plan.cellGrid === undefined
      ? captionGrid(componentCount, shape, aspectRatio)
      : { columns: plan.cellGrid, rows: plan.cellGrid };

  const sheet = ASPECT_RATIO_TERMS[aspectRatio];
  const cell = { width: sheet.width / grid.columns, height: sheet.height / grid.rows };
  const scale = Math.min(cell.width / shape.width, cell.height / shape.height) / SHEET_CELL_PITCH;
  const share = TILE_SHARE[sizing.profile] / 100;
  const side = share * Math.min(cell.width, cell.height);

  const sizeOf = (index: number): TargetSize => {
    if (stated !== null) {
      const own = pieces[index] ?? stated;
      return { width: own.width * scale, height: own.height * scale };
    }
    return plan.fit === 'SAME_SQUARE'
      ? { width: side, height: side }
      : { width: cell.width * share, height: cell.height * share };
  };

  const boxes = Array.from({ length: componentCount }, (_, index): CaptionBox => {
    const size = sizeOf(index);
    const [xMin, xMax] = span(index % grid.columns, grid.columns, size.width / sheet.width);
    const [yMin, yMax] = span(Math.floor(index / grid.columns), grid.rows, size.height / sheet.height);
    return [yMin, xMin, yMax, xMax];
  });
  return { grid, boxes };
}

/** The interval `share` of the sheet long, centred in the `index`th of `cells` equal divisions. */
function span(index: number, cells: number, share: number): readonly [number, number] {
  const centre = (index + 0.5) / cells;
  const start = Math.round((centre - share / 2) * EXTENT);
  return [start, Math.max(start + 1, Math.round((centre + share / 2) * EXTENT))];
}

/** The smallest size that holds every one of `sizes`. */
function largestOf(sizes: readonly TargetSize[]): TargetSize {
  return {
    width: Math.max(...sizes.map(({ width }) => width)),
    height: Math.max(...sizes.map(({ height }) => height)),
  };
}
