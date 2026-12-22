import { JOINT_CAP_TEXT, OVERLAP_MARGIN_TEXT, isPlanView } from '../../constants/promptText/index.ts';
import type { OutputConfig } from '../../types/output.ts';
import type { SheetFacts } from '../promptFacts.ts';
import { spokenList } from '../spokenList.ts';
import { captionProse } from './captionProse.ts';

/** What holds of every component on the sheet beyond how it is drawn, one sentence to an entry. */
export function captionSheetRules(output: OutputConfig, facts: SheetFacts): readonly string[] {
  const { plan } = facts;
  return [
    plan.extent === 'PIECE'
      ? 'Each component is one separate piece, finished with a clean edge exactly where it would join its neighbour, and the sheet shows the separate pieces only'
      : 'Each component is one complete drawing of its own',
    scaleRule(facts),
    ...groupRules(facts),
    plan.tint === 'ENGINE_MASK'
      ? 'Every component is a tint mask in neutral greys alone, each named colour drawn as its own lightness in grey'
      : '',
    plan.opacity === 'ENGINE_APPLIED'
      ? 'Every component is solid and fully opaque, a glow or a halo drawn as two or three hard-edged bands'
      : '',
    oneSidedRule(facts),
    ...rigRules(output, facts),
  ];
}

/** The box of a component of unknown size is the room it has, so the caption says how it fills it. */
function scaleRule({ plan, rig }: SheetFacts): string {
  if (plan.fit === 'SAME_SQUARE') {
    return 'Every component fills its box, centred, at the same size as all the others';
  }
  if (rig !== null) return 'Every component fills its box, and one scale runs across the sheet';
  return `One scale runs across the sheet: ${captionProse(plan.scaleExample)}. The largest component fills its box, and a smaller one keeps that scale, centred in its own box`;
}

/**
 * The opening sentence of what each inventory group asks of its components together: that tiles are
 * seamless, that every state is the same widget. The sentences after it argue the case to a reader, as
 * does a clause that cites the contract, which a caption has not got. A
 * rig sheet's are left out, since they tell the reader how to run the sheet or restate the joints.
 */
function groupRules({ plan }: SheetFacts): readonly string[] {
  if (plan.posing === 'AT_REST') return [];
  return plan.groups.map(({ outro = '' }) =>
    captionProse((outro.split(/(?<=\.)\s/)[0] ?? '').replace(/: [^:]*\[SEC:CONTRACT\][\s\S]*$/, '')),
  );
}

function oneSidedRule({ plan, oneSidedFeatures, cameraElevation }: SheetFacts): string {
  if (plan.orientation !== 'SHEET_YAW' || oneSidedFeatures.length === 0) return '';
  const carried = `The ${spokenList(oneSidedFeatures)} ${oneSidedFeatures.length === 1 ? 'is' : 'are'} on the subject’s own left side only, in every view`;
  return isPlanView(cameraElevation)
    ? carried
    : `${carried}: fully visible when its left side leads, and hidden when its right side faces the camera`;
}

function rigRules(
  { jointCapStyle, overlapMargin, sockets }: OutputConfig,
  facts: SheetFacts,
): readonly string[] {
  if (facts.rigMode === 'POSE_LIBRARY') {
    return ['Every jointed part is a straight, rigid segment, with matching joint ends where two parts meet'];
  }
  if (facts.rigMode !== 'CUTOUT_RIG') return [];
  return [
    'Every piece is straight, unposed and shaded as if it were alone',
    `Each joint ends in a ${JOINT_CAP_TEXT[jointCapStyle]} cap that matches the cap it meets, reaching ${OVERLAP_MARGIN_TEXT[overlapMargin]} past the pivot`,
    sockets.trim() === '' ? '' : `Smooth and plain, ready for equipment to be laid over: ${sockets.trim()}`,
  ];
}
