import { signedObjectYaw } from '../../constants/promptText/index.ts';
import type { Direction } from '../../types/rendering.ts';

/**
 * How a component lies at each eighth of a turn, by the camera that sees it, from facing the camera
 * round through the subject's left side leading. Each states which side leads and what the turn
 * hides, because the name of a view alone is what a generator answers with a mirrored copy.
 */
const SEEN_FROM_THE_SIDE = [
  'facing the camera squarely, front in full view',
  'front turned three-quarters towards screen-left, its own left side leading',
  'full profile facing screen-left, its own left side to the camera',
  'rear turned three-quarters to the camera, its own left side leading, front turned away',
  'facing directly away, rear in full view',
  'rear turned three-quarters to the camera, its own right side leading, front turned away',
  'full profile facing screen-right, its own right side to the camera',
  'front turned three-quarters towards screen-right, its own right side leading',
] as const;

const SEEN_FROM_ABOVE = [
  'front pointing to the bottom of the image',
  'front pointing to the bottom-left of the image',
  'front pointing to the left of the image',
  'front pointing to the top-left of the image',
  'front pointing to the top of the image',
  'front pointing to the top-right of the image',
  'front pointing to the right of the image',
  'front pointing to the bottom-right of the image',
] as const;

/** One facing in a few words: the quantity `facingText` states in a paragraph, from the same yaw. */
export function facingPhrase(direction: Direction, planView: boolean): string {
  const turn = (((signedObjectYaw(direction) % 360) + 360) % 360) / 45;
  const phrase = (planView ? SEEN_FROM_ABOVE : SEEN_FROM_THE_SIDE)[turn];
  if (phrase === undefined) throw new Error(`${direction} is not a whole number of eighth turns.`);
  return phrase;
}
