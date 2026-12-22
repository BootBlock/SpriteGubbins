import type { AnatomyComponent } from '../types/anatomy.ts';
import type { SheetFacings } from '../types/components.ts';
import { formatAnatomyComponent } from './additionalAnatomy.ts';

/**
 * One piece of the subject's own anatomy as an inventory line words it: `Tail ×1` on a run sheet, and
 * `Tail ×1: south, west` in the shape of the plan's own `viewsOf` entries on a sheet of views.
 */
export function anatomyEntryText(component: AnatomyComponent, facings: SheetFacings): string {
  const piece = formatAnatomyComponent(component);
  return facings === 'run' ? piece : `${piece}: ${facings.join(', ')}`;
}
