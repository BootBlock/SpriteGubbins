import type { TargetModelId } from '../types/output.ts';

/**
 * Whether a target's prompt is the structured JSON caption instead of the specification.
 *
 * One answer for the three places that depend on it: the compiler, which writes the caption, the
 * download, which names the file for what is in it, and the budget notice, which says what was cut.
 */
export function takesCaption(target: TargetModelId): target is 'IDEOGRAM' {
  return target === 'IDEOGRAM';
}
