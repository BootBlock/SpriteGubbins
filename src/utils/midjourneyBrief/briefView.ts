import { leadingSide, OBJECT_YAW } from '../../constants/promptText/index.ts';
import type { Direction } from '../../types/rendering.ts';

/**
 * One facing in a few words, from the same yaw and leading side the specification states in a paragraph.
 *
 * It says which of the subject's own sides is nearer, because the name of a view alone is what a
 * generator answers with a mirrored copy. From directly overhead a turn hides nothing, so there it says
 * where the front points in the picture.
 */
export function briefView(direction: Direction, planView: boolean): string {
  return `${direction} (${planView ? seenFromAbove(direction) : seenFromTheSide(direction)})`;
}

/** The turn away from the camera, from 0° to 180°, whichever way round it goes. */
function turnOf(direction: Direction): number {
  const yaw = OBJECT_YAW[direction];
  return yaw > 180 ? 360 - yaw : yaw;
}

function seenFromTheSide(direction: Direction): string {
  const turn = turnOf(direction);
  const side = leadingSide(direction);
  if (side === null) return turn === 0 ? 'facing the camera' : 'facing directly away';
  return turn === 90
    ? `full profile, its own ${side} side to the camera`
    : `turned ${String(turn)}°, its own ${side} side nearer`;
}

function seenFromAbove(direction: Direction): string {
  const turn = turnOf(direction);
  const side = leadingSide(direction);
  const end = turn < 90 ? 'bottom' : 'top';
  // Seen from above, the end that faces the camera points down the image, and the side that would lead
  // is the side of the image the front swings towards.
  const point = side === null ? end : turn === 90 ? side : `${end} ${side}`;
  return `front pointing to the ${point} of the image`;
}
