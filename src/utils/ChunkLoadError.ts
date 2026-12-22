/**
 * The error a view or an overlay fails with when its own code did not load.
 *
 * A rejected `import()` carries nothing that identifies it: the browser throws a plain `TypeError`
 * whose message each engine words differently, and the bundler's preload helper throws a plain
 * `Error` for a stylesheet. An error thrown while drawing can be a `TypeError` too, so the two can
 * only be told apart where the import is made. `lazyChunk` is that place.
 *
 * The original rejection is the `cause`, so the console still shows which file was refused.
 */
export class ChunkLoadError extends Error {
  override readonly name = 'ChunkLoadError';

  constructor(cause: unknown) {
    super('A part of the app did not load.', { cause });
  }
}
