import { TARGET_MODEL_IDS } from '../types/output.ts';
import type { WrappedTargetId } from '../utils/modelWrappers.ts';
import { takesBrief } from '../utils/takesBrief.ts';
import { takesCaption } from '../utils/takesCaption.ts';

/**
 * The targets whose prompt is the specification: every one but Midjourney, which is written a brief of
 * 4,096 characters (`midjourneyBrief`), and Ideogram, whose prompt is a JSON caption (`ideogramCaption`).
 *
 * For the suites that read the template's own sections, headings, lists and wrappers. A rule about any
 * prompt at all, such as that no marker reaches it or that the reader's own words arrive whole, walks
 * `TARGET_MODEL_IDS` instead. What the brief and the caption say is tested beside each.
 */
export const SPECIFICATION_TARGET_IDS: readonly WrappedTargetId[] = TARGET_MODEL_IDS.filter(
  (target): target is WrappedTargetId => !takesBrief(target) && !takesCaption(target),
);
