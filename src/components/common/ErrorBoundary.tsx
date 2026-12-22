import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { ChunkLoadError } from '../../utils/ChunkLoadError.ts';
import { DrawFailureNotice } from './DrawFailureNotice.tsx';
import { LoadFailureNotice } from './LoadFailureNotice.tsx';

interface ErrorBoundaryProps {
  /** What the reader was waiting for, so the notice can say which part of the app failed. */
  readonly what: string;
  /** Whether that part draws from the studio's settings, and so whether resetting them can help. */
  readonly readsStudio: boolean;
  readonly children: ReactNode;
}

interface ErrorBoundaryState {
  /** What was thrown, boxed because a thrown value can itself be `null`. */
  readonly failure: { readonly error: unknown } | null;
}

/**
 * The floor under a view or an overlay that cannot start.
 *
 * With no boundary above it, an error in one view makes React unmount the whole root and leaves a
 * white page. Two failures reach this one, and each needs its own answer:
 *
 * - **The code did not load.** The app is split into a chunk per view and per overlay, so a fetch
 *   happens *while the reader is working* and can fail on its own. `React.lazy` caches the rejection
 *   on its payload, so the chunk is rethrown on every later render of that component and pressing the
 *   tab again does nothing. Fetching the app again is the only thing that clears it. `lazyChunk` marks
 *   these with a {@link ChunkLoadError}.
 * - **The code loaded, and threw while drawing.** Everything else is this. Calling it a failed fetch
 *   would be false, and a reload alone can repeat it, because the app restores the state it drew from.
 *
 * A class, because `componentDidCatch` has no hook equivalent — this is the one place in the app
 * where React still requires one, and the alternative is not catching the error at all.
 *
 * It is deliberately not a silent fallback. A tab that answers a press with nothing, or with an
 * empty panel, is the same white page with a border round it.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { failure: null };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { failure: { error } };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo) {
    // The console as well as the notice: the app has no server to report to, and only this carries
    // the stack.
    const failed = error instanceof ChunkLoadError ? 'load' : 'draw';
    console.error(`spriteGubbins could not ${failed} ${this.props.what}.`, error, info.componentStack);
  }

  override render() {
    const { what, readsStudio, children } = this.props;
    const { failure } = this.state;

    if (failure === null) return children;
    if (failure.error instanceof ChunkLoadError) return <LoadFailureNotice what={what} />;

    return (
      <DrawFailureNotice
        what={what}
        error={failure.error}
        readsStudio={readsStudio}
        onRetry={() => {
          this.setState({ failure: null });
        }}
      />
    );
  }
}
