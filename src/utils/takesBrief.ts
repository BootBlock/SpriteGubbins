import type { TargetModelId } from '../types/output.ts';

/**
 * Whether a target's prompt is a brief of its own (`midjourneyBrief`) instead of the specification.
 *
 * One answer for the compiler, which writes the brief, and for the budget notice, whose advice differs: a
 * brief that is over is already at its shortest form, and only the reader's own fields can shorten it.
 */
export function takesBrief(target: TargetModelId): target is 'MIDJOURNEY' {
  return target === 'MIDJOURNEY';
}
