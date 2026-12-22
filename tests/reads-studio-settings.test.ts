import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { READS_STUDIO_SETTINGS } from '../src/constants/readsStudioSettings.ts';
import { sourceText } from '../scripts/sourceFiles.ts';
import { importGraph } from './importGraph.ts';

/**
 * Which parts of the app a studio reset can bring back, held to what each part imports.
 *
 * A failed view offers a studio reset only where it draws from the studio's settings. An answer that
 * went stale would either hide the only way back from a view that needs it, or offer to clear the
 * reader's studio over a fault the studio has nothing to do with, and neither looks wrong on screen.
 *
 * **Components and hooks only.** A store that writes the studio, as `usePresetStore` does on a load, is
 * reachable from views that never draw from it, so what counts is a component or a hook that reads one
 * of the two studio stores itself.
 */
function drawsFromTheStudio(entry: string): boolean {
  return [...importGraph(entry).keys()].some(
    (file) =>
      /^src\/(?:components|hooks)\//.test(file) &&
      /from '[^']*\/use(?:Subject|Output)Store\.ts'/.test(sourceText(file)),
  );
}

/** Every overlay `AppOverlays` opens, with the answer it gives, read from its own markup. */
const OVERLAYS = [
  ...readFileSync('src/components/layout/AppOverlays.tsx', 'utf8').matchAll(
    /readsStudio=\{(true|false)\}\s*>\s*<(\w+Contents) \/>/g,
  ),
].map(([, answer, contents]) => ({ contents: contents ?? '', reads: answer === 'true' }));

describe('the parts that draw from the studio', () => {
  it.each(Object.entries(READS_STUDIO_SETTINGS))('answers for the %s view', (tab, reads) => {
    const entry = `src/components/tabs/${tab.charAt(0).toUpperCase()}${tab.slice(1)}Tab.tsx`;
    expect(drawsFromTheStudio(entry)).toBe(reads);
  });

  it('found every overlay the shell opens', () => {
    expect(OVERLAYS).toHaveLength(5);
  });

  it.each(OVERLAYS)('answers for $contents', ({ contents, reads }) => {
    expect(drawsFromTheStudio(`src/components/modals/${contents}.tsx`)).toBe(reads);
  });
});
