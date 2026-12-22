import { TARGET_MODEL_IDS } from '../types/output.ts';
import type { TargetModelId } from '../types/output.ts';

/**
 * The targets whose prompt is the specification: every one but Ideogram, whose prompt is a JSON caption.
 *
 * For the suites that read the template's own sections, headings and lists. A rule about any prompt at
 * all, such as that no marker reaches it, walks `TARGET_MODEL_IDS` instead, and what the caption itself
 * says is tested in `utils/ideogramCaption/`.
 */
export const SPECIFICATION_TARGET_IDS: readonly Exclude<TargetModelId, 'IDEOGRAM'>[] =
  TARGET_MODEL_IDS.filter((id) => id !== 'IDEOGRAM');
