import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ISSUES_URL } from '../../constants/about.ts';
import { DrawFailureNotice } from './DrawFailureNotice.tsx';

describe('DrawFailureNotice', () => {
  it('names everything a studio reset changes, beside the button that does it', () => {
    render(
      <DrawFailureNotice
        what="the Studio view"
        error={new Error('no plan for this sheet')}
        readsStudio
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'A reset changes the category, the subject answers, the icon set and the output configuration, and nothing else.',
    );
    expect(screen.getByRole('button', { name: 'Reset the studio' })).toBeInTheDocument();
  });

  it('offers no studio reset to a part that does not read the studio', () => {
    render(
      <DrawFailureNotice
        what="the Presets view"
        error={new Error('x')}
        readsStudio={false}
        onRetry={vi.fn()}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Reset the studio' })).toBeNull();
    expect(screen.getByRole('alert')).not.toHaveTextContent('reset the studio');
    expect(screen.getByRole('button', { name: 'Reload the app' })).toBeInTheDocument();
  });

  it('shows what was thrown, even where that is not an error, and where to report it', () => {
    render(
      <DrawFailureNotice what="Settings" error="a thrown string" readsStudio={false} onRetry={vi.fn()} />,
    );

    expect(screen.getByText('a thrown string')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /report it/ })).toHaveAttribute('href', ISSUES_URL);
  });
});
