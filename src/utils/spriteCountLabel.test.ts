import { expect, it } from 'vitest';
import { spriteCountLabel } from './spriteCountLabel.ts';

it('states the pieces only where they differ from the sprites', () => {
  expect(spriteCountLabel(1, 1)).toBe('1 sprite');
  expect(spriteCountLabel(12, 12)).toBe('12 sprites');
  expect(spriteCountLabel(18, 14)).toBe('18 sprites in 14 pieces');
  expect(spriteCountLabel(2, 1)).toBe('2 sprites in 1 piece');
  expect(spriteCountLabel(1, 0)).toBe('1 sprite in 0 pieces');
});
