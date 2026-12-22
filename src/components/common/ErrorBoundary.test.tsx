import { Suspense } from 'react';
import type { FunctionComponent } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEFAULT_PRESET } from '../../constants/presets/index.ts';
import { resetStudio } from '../../stores/resetStudio.ts';
import { useSubjectStore } from '../../stores/useSubjectStore.ts';
import { useUIStore } from '../../stores/useUIStore.ts';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import { lazyChunk } from './lazyChunk.ts';

/** A view that throws for one studio and draws for the one a first visit opens on. */
function DrawsOnlyTheDefaultStudio() {
  const category = useSubjectStore((state) => state.category);
  if (category !== DEFAULT_PRESET.category) throw new TypeError('no plan for this sheet');
  return <p>the view</p>;
}

/**
 * Two failures reach this boundary and each needs its own answer. A chunk that did not load stays
 * failed until the app is fetched again; a view that loaded and then threw can throw again after a
 * reload, because the app restores the studio it drew from.
 */
describe('ErrorBoundary', () => {
  beforeEach(() => {
    // React logs the caught error itself, and the boundary logs its own line. Both are expected
    // here, and neither is what is under test.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    resetStudio();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('says the code did not load when its chunk is refused, and offers only a reload', async () => {
    const Refused = lazyChunk(() =>
      Promise.reject<{ default: FunctionComponent }>(new TypeError('the import was refused')),
    );

    render(
      <ErrorBoundary what="the Studio view" readsStudio>
        <Suspense fallback={null}>
          <Refused />
        </Suspense>
      </ErrorBoundary>,
    );

    expect(await screen.findByRole('heading', { level: 2 })).toHaveTextContent(
      'Could not load the Studio view',
    );
    expect(screen.getByRole('button', { name: 'Reload the app' })).toBeInTheDocument();
    // The studio did not cause this, so clearing it would cost the reader their work for nothing.
    expect(screen.queryByRole('button', { name: 'Reset the studio' })).toBeNull();
    // The console line is the only record of the failure, so it names the kind as the notice does.
    expect(console.error).toHaveBeenCalledWith(
      'spriteGubbins could not load the Studio view.',
      expect.any(Error),
      expect.any(String),
    );
  });

  it('does not blame the load when the view threw while drawing', () => {
    useSubjectStore.getState().setCategory('CREATURE');

    render(
      <ErrorBoundary what="the Studio view" readsStudio>
        <DrawsOnlyTheDefaultStudio />
      </ErrorBoundary>,
    );

    const notice = screen.getByRole('alert');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Could not draw the Studio view');
    expect(notice).not.toHaveTextContent('did not load');
    expect(notice).toHaveTextContent('TypeError: no plan for this sheet');
    expect(console.error).toHaveBeenCalledWith(
      'spriteGubbins could not draw the Studio view.',
      expect.any(TypeError),
      expect.any(String),
    );
  });

  it('draws the view again once the studio is reset, and Undo still has the studio it replaced', async () => {
    useSubjectStore.getState().setCategory('CREATURE');
    render(
      <ErrorBoundary what="the Studio view" readsStudio>
        <DrawsOnlyTheDefaultStudio />
      </ErrorBoundary>,
    );
    // Nothing is reset until the reader asks for it.
    expect(useSubjectStore.getState().category).toBe('CREATURE');

    await userEvent.click(screen.getByRole('button', { name: 'Reset the studio' }));

    expect(await screen.findByText('the view')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    // The notice is gone with the button, so the toast is what tells the reader what the press did.
    expect(useUIStore.getState().toastMessage).toBe('Reset the studio to its opening settings');

    useSubjectStore.getState().undoStudio();
    expect(useSubjectStore.getState().category).toBe('CREATURE');
  });

  it('renders its children untouched while nothing has failed', () => {
    render(
      <ErrorBoundary what="the Studio view" readsStudio>
        <p>the view</p>
      </ErrorBoundary>,
    );

    expect(screen.getByText('the view')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reload the app' })).toBeNull();
  });
});
