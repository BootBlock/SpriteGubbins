import type { ComponentEntry, SheetFacings } from '../types/components.ts';
import { entryDrawings } from './entryDrawings.ts';

/**
 * One entry's names alone — see {@link entryDrawings} for how each is chosen.
 *
 * Exported for `iconOverlaySheets`, which names a reader's overlay piece clear of every drawing the
 * library already names, across all the overlay sheets rather than one.
 */
export function entrySlots(entry: ComponentEntry, facings: SheetFacings): readonly string[] {
  return entryDrawings(entry, facings).map(({ name }) => name);
}
