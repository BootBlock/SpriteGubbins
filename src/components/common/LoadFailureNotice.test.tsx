import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LoadFailureNotice } from './LoadFailureNotice.tsx';

describe('LoadFailureNotice', () => {
  it('announces what did not load and offers the reload that clears it', () => {
    render(<LoadFailureNotice what="Settings" />);

    expect(screen.getByRole('alert')).toHaveTextContent('it did not load');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Could not load Settings');
    expect(screen.getByRole('button', { name: 'Reload the app' })).toBeInTheDocument();
  });
});
