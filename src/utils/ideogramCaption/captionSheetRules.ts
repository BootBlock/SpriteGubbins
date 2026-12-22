import { isPlanView } from '../../constants/promptText/index.ts';
import type { OutputConfig } from '../../types/output.ts';
import { jointCapRule, ownSideRule, POSED_JOINTS_RULE, TINT_MASK_RULE } from '../componentRules.ts';
import { groupRules } from '../groupRules.ts';
import type { SheetFacts } from '../promptFacts.ts';
import { captionProse } from './captionProse.ts';

/** What holds of every component on the sheet beyond how it is drawn, one sentence to an entry. */
export function captionSheetRules(output: OutputConfig, facts: SheetFacts): readonly string[] {
  const { plan } = facts;
  return [
    plan.extent === 'PIECE'
      ? 'Each component is one separate piece, finished with a clean edge exactly where it would join its neighbour, and the sheet shows the separate pieces only'
      : 'Each component is one complete drawing of its own',
    scaleRule(facts),
    ...groupRules(facts, captionProse),
    plan.tint === 'ENGINE_MASK' ? TINT_MASK_RULE : '',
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

function oneSidedRule({ plan, oneSidedFeatures, cameraElevation }: SheetFacts): string {
  if (plan.orientation !== 'SHEET_YAW' || oneSidedFeatures.length === 0) return '';
  const carried = ownSideRule(oneSidedFeatures);
  return isPlanView(cameraElevation)
    ? carried
    : `${carried}: fully visible when its left side leads, and hidden when its right side faces the camera`;
}

function rigRules(output: OutputConfig, { rigMode }: SheetFacts): readonly string[] {
  if (rigMode === 'POSE_LIBRARY') {
    return [POSED_JOINTS_RULE];
  }
  if (rigMode !== 'CUTOUT_RIG') return [];
  const sockets = output.sockets.trim();
  return [
    'Every piece is straight, unposed and shaded as if it were alone',
    jointCapRule(output),
    sockets === '' ? '' : `Smooth and plain, ready for equipment to be laid over: ${sockets}`,
  ];
}
