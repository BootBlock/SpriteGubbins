import { DEFAULT_OUTPUT_CONFIG } from '../constants/output/index.ts';
import { DEFAULT_PRESET } from '../constants/presets/index.ts';
import { useOutputStore } from './useOutputStore.ts';
import { useSubjectStore } from './useSubjectStore.ts';

/**
 * Put the whole studio back to the one a first visit opens on: category, subject, icon set and output.
 *
 * The way back from a studio that cannot be drawn. The session is restored on every visit, so a state
 * that throws once throws after every reload, and the controls that change one setting of it are inside
 * the view that will not draw. A preset or a history entry also replaces the studio, but a reader has no
 * reason to know that either is a way out.
 *
 * Through `setStudio`, so it is one act: the studio it replaces goes onto the undo stack, and the
 * session subscription writes the new one. It touches nothing else that is stored.
 */
export function resetStudio(): void {
  useSubjectStore.getState().setStudio(DEFAULT_PRESET.category, DEFAULT_PRESET.subject, () => {
    useOutputStore.getState().setOutputConfig(DEFAULT_OUTPUT_CONFIG);
  });
}
