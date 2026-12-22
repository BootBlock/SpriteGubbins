import type { AnatomyComponent } from '../types/anatomy.ts';
import type { ComponentDrawing } from '../types/componentDrawing.ts';
import type { SheetFacings } from '../types/components.ts';
import { slugify } from './slugify.ts';

/**
 * One piece of the subject's own anatomy, once per facing where the sheet turns it.
 *
 * The same product `anatomyCountAt` sums — every copy at every facing — laid out in the order the
 * inventory's intro states: the facing is the outer axis, with a piece's ×N copies together at each.
 *
 * **A name that slugs to nothing is left empty for every copy and facing.** A suffix on an empty name
 * is `-south`, which is no identifier either, and it hides the gap from `uniqueSlotNames`, which gives
 * an empty name its position.
 */
export function anatomyDrawings(
  component: AnatomyComponent,
  facings: SheetFacings,
): readonly ComponentDrawing[] {
  const label = slugify(component.name);
  const named = (suffix: string): string => (label === '' ? '' : `${label}${suffix}`);
  const copies = Array.from({ length: component.count }, (_, index) =>
    component.count === 1 ? '' : `-${String(index + 1)}`,
  );
  if (facings === 'run') return copies.map((copy) => ({ name: named(copy), facing: null }));
  return facings.flatMap((facing) =>
    copies.map((copy) => ({ name: named(`${copy}-${slugify(facing)}`), facing })),
  );
}
