import type { Direction } from './rendering.ts';

/** One component of an inventory line: what it is called, and the facing it is drawn at. */
export interface ComponentDrawing {
  /** Empty where the reader’s own words make no identifier; `uniqueSlotNames` then names its position. */
  readonly name: string;
  /**
   * The facing this one drawing is turned to, or `null` where the line does not give it one of its own:
   * every component of a `'run'` sheet, a named part, and an ordinal copy.
   */
  readonly facing: Direction | null;
}
