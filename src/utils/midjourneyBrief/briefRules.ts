import { backdropDescription, LETTERING_IS_A_COMPONENT } from '../../constants/promptText/index.ts';
import type { OutputConfig } from '../../types/output.ts';
import type { SubjectCategory } from '../../types/subject.ts';
import { colourRule, jointCapRule, POSED_JOINTS_RULE } from '../componentRules.ts';
import { groupRules } from '../groupRules.ts';
import type { SheetFacts } from '../promptFacts.ts';
import { briefProse } from './briefProse.ts';

/** What holds of every component on the sheet beyond how it is drawn, one sentence to an entry. */
export function briefRules(
  category: SubjectCategory,
  output: OutputConfig,
  facts: SheetFacts,
  lean: boolean,
): readonly string[] {
  const { plan, styleSettings, validationPass } = facts;
  return [
    plan.extent === 'PIECE'
      ? 'Each component is one separate piece, with a clean edge where it would meet its neighbour'
      : 'Each component is one complete drawing',
    ...(plan.backdrop === 'OWN_SQUARE'
      ? [
          // A validation pass draws the backdrop as one flat field, which a shadow would break.
          `Each component is a full-bleed square, painted to its edges, its subject over a simple backdrop of its own${validationPass === null ? ' and casting its contact shadow there' : ''}`,
          lean ? '' : briefProse(backdropDescription(output.renderStyle, styleSettings.outline)),
        ]
      : []),
    plan.placement === undefined ? '' : 'Each piece stands in its cell where it would sit over an icon',
    colourRule(facts),
    plan.opacity === 'ENGINE_APPLIED'
      ? 'Every component is solid and fully opaque, any glow drawn as hard-edged bands'
      : '',
    LETTERING_IS_A_COMPONENT[category] ? 'The listed characters are the only lettering in the image' : '',
    ...(lean ? [] : groupRules(facts, briefProse)),
    ...rigRules(output, facts, lean),
  ];
}

function rigRules(output: OutputConfig, { rigMode, rig }: SheetFacts, lean: boolean): readonly string[] {
  if (rigMode === 'POSE_LIBRARY') {
    return [POSED_JOINTS_RULE];
  }
  if (rigMode !== 'CUTOUT_RIG') return [];
  const sockets = output.sockets.trim();
  return [
    'Every piece is straight and unposed',
    jointCapRule(output),
    sockets === '' ? '' : `Smooth and plain where equipment is laid over: ${sockets}`,
    rig === null
      ? ''
      : `Piece sizes in px: ${rig.slots
          .map(
            ({ pack_piece_name: name, piece_size: { width, height }, joint_edge: edge }) =>
              `${name} ${String(width)} × ${String(height)}${lean ? '' : `, joint at its ${edge}`}`,
          )
          .join('; ')}`,
  ];
}
