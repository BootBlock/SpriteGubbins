import type { AppTab } from '../types/ui.ts';

/**
 * Which views draw from the studio's settings, and so which a studio reset can bring back.
 *
 * The studio is restored on every visit, so a setting that stops one of these views from drawing
 * stops it again after a reload. The other views never read those settings, and offering a reset
 * there would clear the reader's work for nothing. `tests/reads-studio-settings.test.ts` holds each
 * answer, and the one each overlay gives in `AppOverlays`, to what the components import.
 */
export const READS_STUDIO_SETTINGS = {
  studio: true,
  quantise: true,
  presets: false,
  projects: false,
  spec: false,
} as const satisfies Record<AppTab, boolean>;
