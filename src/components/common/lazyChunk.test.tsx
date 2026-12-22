import { Component, Suspense } from 'react';
import type { FunctionComponent, ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { ChunkLoadError } from '../../utils/ChunkLoadError.ts';
import { lazyChunk } from './lazyChunk.ts';

/** Hands whatever is thrown below it to the test. */
class Catcher extends Component<{
  readonly onCatch: (error: unknown) => void;
  readonly children: ReactNode;
}> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    this.props.onCatch(error);
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

describe('lazyChunk', () => {
  it('renders the component its import brings', async () => {
    const View = lazyChunk(() => Promise.resolve({ default: () => <p>the view</p> }));

    render(
      <Suspense fallback={null}>
        <View />
      </Suspense>,
    );

    expect(await screen.findByText('the view')).toBeInTheDocument();
  });

  it('marks a refused import as a chunk that did not load, and keeps the reason', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const refusal = new TypeError('the import was refused');
    const View = lazyChunk(() => Promise.reject<{ default: FunctionComponent }>(refusal));
    const onCatch = vi.fn<(error: unknown) => void>();

    render(
      <Catcher onCatch={onCatch}>
        <Suspense fallback={null}>
          <View />
        </Suspense>
      </Catcher>,
    );

    await waitFor(() => {
      expect(onCatch).toHaveBeenCalledOnce();
    });
    const caught = onCatch.mock.calls[0]?.[0];
    expect(caught).toBeInstanceOf(ChunkLoadError);
    expect(caught).toHaveProperty('cause', refusal);

    consoleError.mockRestore();
  });
});
