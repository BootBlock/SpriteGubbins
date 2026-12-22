import { TARGET_MODEL_IDS } from '../types/output.ts';
import type { WrappedTargetId } from '../utils/modelWrappers.ts';

/**
 * The targets that are handed the full specification: every target but Midjourney.
 *
 * Midjourney reads 4,096 characters, so `generatePrompt` writes it a brief from the same resolved
 * facts and no template (`midjourneyBrief.ts`). A brief has no section headings, no section numbers,
 * no template sentences and no wrapper, so a test that asserts any of those loops over this list. A
 * test of something every prompt must hold, such as the reader's own words arriving whole or no
 * template marker surviving, loops over `TARGET_MODEL_IDS` and so still covers the brief.
 */
export const SPECIFICATION_TARGET_IDS: readonly WrappedTargetId[] = TARGET_MODEL_IDS.filter(
  (target): target is WrappedTargetId => target !== 'MIDJOURNEY',
);
