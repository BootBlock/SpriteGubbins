import { JOINT_CAP_TEXT, OVERLAP_MARGIN_TEXT } from '../constants/promptText/index.ts';
import type { OutputConfig } from '../types/output.ts';
import type { SheetFacts } from './promptFacts.ts';
import { spokenList } from './spokenList.ts';

/** The sentences a brief and a caption state alike. Each adds what only its own target needs. */

/**
 * What decides every component's colour, where something overrides the colours its entry names: a
 * validation pass, which withholds the surface, or a tint mask, which the engine colours at run time.
 */
export function colourRule({ plan, validationPass }: Pick<SheetFacts, 'plan' | 'validationPass'>): string {
  const tinted = plan.tint === 'ENGINE_MASK';
  if (validationPass !== null) {
    return `Every component is ${tinted ? 'a tint mask in one neutral grey' : 'in one plain colour'} throughout, whatever colour, material or finish the list names`;
  }
  return tinted
    ? 'Every component is a tint mask in neutral greys alone, each named colour drawn as its own lightness in grey'
    : '';
}

/** The jointed parts of a pose library, which are drawn posed. */
export const POSED_JOINTS_RULE =
  'Every jointed part is a straight, rigid segment, with matching ends where two parts meet';

/** The joint ends of a cut-out rig. */
export function jointCapRule({
  jointCapStyle,
  overlapMargin,
}: Pick<OutputConfig, 'jointCapStyle' | 'overlapMargin'>): string {
  return `Each joint ends in a ${JOINT_CAP_TEXT[jointCapStyle]} cap that matches the cap it meets, reaching ${OVERLAP_MARGIN_TEXT[overlapMargin]} past the pivot`;
}

/** Which side of the subject its one-sided features are on. */
export function ownSideRule(features: readonly string[]): string {
  return `The ${spokenList(features)} ${features.length === 1 ? 'is' : 'are'} on the subject’s own left side alone, in every view`;
}
