import type { Direction } from '../../types/rendering.ts';
import { facingPhrase } from '../facingPhrase.ts';

/**
 * One facing by its name and what it shows, in the words every target that lists views shares.
 *
 * The phrase says which of the subject's own sides leads, because the name of a view alone is what a
 * generator answers with a mirrored copy. From directly overhead a turn hides nothing, so there it says
 * where the front points in the picture.
 */
export function briefView(direction: Direction, planView: boolean): string {
  return `${direction} (${facingPhrase(direction, planView)})`;
}
