import type { ComponentKind, SheetFacings } from './components.ts';
import type { Direction } from './rendering.ts';

/**
 * One line of a sheet's inventory, resolved for a target that lists the components in its own form
 * rather than reading section 4's prose.
 */
export interface InventoryItem {
  /**
   * What the line is called outside the prompt. It is never empty. A piece the reader typed can share
   * its label with an entry of the plan, so {@link InventoryItem.slots} is the list that is unique.
   */
  readonly label: string;
  /**
   * The line as section 4 words it, with no trailing stop. **Not cited**: an authored line can hold a
   * `[SEC:…]` marker, which the consumer resolves or removes. Where {@link InventoryItem.kind} is
   * `null` the words are the reader's own, and a marker in them is text.
   */
  readonly description: string;
  /** The line's own names for its components, or empty where it states none. */
  readonly parts: readonly string[];
  readonly count: number;
  /** One name per component, unique across the sheet and in reading order. `count` long. */
  readonly slots: readonly string[];
  /** The facing of each slot, parallel to {@link InventoryItem.slots}, or `null` where it has none of its own. */
  readonly slotFacings: readonly (Direction | null)[];
  /** `null` for a piece of additional anatomy, which the reader names and no plan classifies. */
  readonly kind: ComponentKind | null;
  /** The heading section 4 lists the line under, or `null` for an unheaded group and for the anatomy. */
  readonly group: string | null;
  /** The facings the sheet draws the line at. */
  readonly facings: SheetFacings;
}
