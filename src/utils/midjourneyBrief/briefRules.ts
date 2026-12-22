import {
  backdropDescription,
  JOINT_CAP_TEXT,
  LETTERING_IS_A_COMPONENT,
  OVERLAP_MARGIN_TEXT,
} from '../../constants/promptText/index.ts';
import type { OutputConfig } from '../../types/output.ts';
import type { SubjectCategory } from '../../types/subject.ts';
import type { SheetFacts } from '../promptFacts.ts';
import { briefProse } from './briefProse.ts';

/** What holds of every component on the sheet beyond how it is drawn, one sentence to an entry. */
export function briefRules(
  category: SubjectCategory,
  output: OutputConfig,
  facts: SheetFacts,
  lean: boolean,
): readonly string[] {
  const { plan, styleSettings } = facts;
  return [
    plan.extent === 'PIECE'
      ? 'Each component is one separate piece, with a clean edge where it would meet its neighbour'
      : 'Each component is one complete drawing',
    ...(plan.backdrop === 'OWN_SQUARE'
      ? [
          'Each component is a full-bleed square, painted to its edges, its subject over a simple backdrop of its own and casting its contact shadow there',
          lean ? '' : briefProse(backdropDescription(output.renderStyle, styleSettings.outline)),
        ]
      : []),
    plan.placement === undefined ? '' : 'Each piece stands in its cell where it would sit over an icon',
    plan.tint === 'ENGINE_MASK'
      ? 'Every component is a tint mask in neutral greys alone, each named colour drawn as its own lightness in grey'
      : '',
    plan.opacity === 'ENGINE_APPLIED'
      ? 'Every component is solid and fully opaque, any glow drawn as hard-edged bands'
      : '',
    LETTERING_IS_A_COMPONENT[category] ? 'The listed characters are the only lettering in the image' : '',
    ...(lean ? [] : groupRules(facts)),
    ...rigRules(output, facts, lean),
  ];
}

/**
 * The opening sentence of what each inventory group asks of its components together: that tiles are
 * seamless, that every state is one widget. The sentences after it argue the case to a reader, and one
 * that cites a section argues from a specification the brief has not got.
 */
function groupRules({ plan }: SheetFacts): readonly string[] {
  if (plan.posing === 'AT_REST') return [];
  return plan.groups
    .map(({ outro = '' }) => outro.split(/(?<=\.)\s/)[0] ?? '')
    .filter((sentence) => !sentence.includes('[SEC:'))
    .map(briefProse);
}

function rigRules(
  { jointCapStyle, overlapMargin, sockets }: OutputConfig,
  { rigMode, rig }: SheetFacts,
  lean: boolean,
): readonly string[] {
  if (rigMode === 'POSE_LIBRARY') {
    return ['Every jointed part is a straight, rigid segment, with matching ends where two parts meet'];
  }
  if (rigMode !== 'CUTOUT_RIG') return [];
  return [
    'Every piece is straight and unposed',
    `Each joint ends in a ${JOINT_CAP_TEXT[jointCapStyle]} cap that matches the cap it meets, reaching ${OVERLAP_MARGIN_TEXT[overlapMargin]} past the pivot`,
    sockets.trim() === '' ? '' : `Smooth and plain where equipment is laid over: ${sockets.trim()}`,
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
