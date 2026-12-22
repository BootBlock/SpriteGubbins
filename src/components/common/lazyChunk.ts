import { lazy } from 'react';
import type { FunctionComponent, LazyExoticComponent } from 'react';
import { ChunkLoadError } from '../../utils/ChunkLoadError.ts';

/**
 * `React.lazy` for a view or an overlay in a chunk of its own, with a failed load marked as one.
 *
 * `ErrorBoundary` catches everything thrown below it, and a chunk that did not load needs a different
 * answer from a view that loaded and then threw: a reload clears the first and can repeat the second.
 * Wrapping the rejection here is what lets the boundary tell them apart without reading an engine's
 * wording — see {@link ChunkLoadError}.
 *
 * The caller still writes the `import()` out with its own literal path, because that is the seam the
 * bundler splits on.
 */
export function lazyChunk(
  load: () => Promise<{ readonly default: FunctionComponent }>,
): LazyExoticComponent<FunctionComponent> {
  return lazy(async () => {
    try {
      return await load();
    } catch (cause) {
      throw new ChunkLoadError(cause);
    }
  });
}
