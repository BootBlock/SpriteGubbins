import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { AppIcon } from './AppIcon.tsx';

describe('AppIcon', () => {
  it('shows the shipped icon, under the site’s base path', () => {
    // `tests/app-icons.test.ts` holds what that file is.
    const { container } = render(<AppIcon className="size-12" />);
    expect(container.querySelector('img')).toHaveAttribute('src', `${import.meta.env.BASE_URL}icon-192.png`);
  });

  it('is decoration, so a screen reader does not read the app’s name twice', () => {
    const { container } = render(<AppIcon className="size-12" />);
    expect(container.querySelector('img')).toHaveAttribute('alt', '');
  });
});
