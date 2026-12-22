import { fieldLabelFor } from '../../constants/categories/index.ts';
import type { SheetIdentity, SubjectScope } from '../../types/components.ts';
import { SUBJECT_FIELD_KEYS } from '../../types/subject.ts';
import type { SubjectCategory, SubjectDefinition, SubjectFieldKey } from '../../types/subject.ts';
import type { SheetFacts } from '../promptFacts.ts';

/** Fields the brief states in a place of their own: the `--no` flag and the component list. */
const STATED_ELSEWHERE: ReadonlySet<SubjectFieldKey> = new Set(['exclusions', 'additional_anatomy']);

/** Fields that describe a surface, which a validation pass is run to withhold. */
const SURFACE: ReadonlySet<SubjectFieldKey> = new Set(['primary_colours', 'accent_colours', 'materials']);

const OPENING: Readonly<Record<SubjectScope, Readonly<Record<SheetIdentity, string>>>> = {
  ONE_DESIGN: {
    ONE_SUBJECT: 'Every component belongs to one subject',
    ONE_SET: 'The components are one set',
  },
  SHARED_BY_SET: {
    ONE_SUBJECT: 'Every component shares one design',
    ONE_SET: 'Every member of the set shares one design',
  },
  LAID_OVER: {
    ONE_SUBJECT: 'The components are laid over finished artwork that is not in the image',
    ONE_SET: 'The components are laid over a finished set that is not in the image',
  },
};

/**
 * The subject in the reader's own words, each value behind the label its field has in the studio.
 *
 * The labels stay because the values do not explain themselves: “Matte charcoal” is a colour in one
 * field and a material in the next. An empty field is left out, as the specification leaves it out.
 */
export function briefSubject(
  category: SubjectCategory,
  subject: SubjectDefinition,
  { plan, validationPass, clothingDrawnElsewhere }: SubjectFacts,
): string {
  const stated = SUBJECT_FIELD_KEYS.filter(
    (key) =>
      subject[key].trim() !== '' &&
      !STATED_ELSEWHERE.has(key) &&
      !(validationPass !== null && SURFACE.has(key)) &&
      !(clothingDrawnElsewhere && key === 'clothing'),
  ).map((key) => `${fieldLabelFor(category, key)}: ${subject[key].trim()}`);
  return stated.length === 0 ? '' : `${OPENING[plan.subjectScope][plan.identity]}. ${stated.join('; ')}.`;
}

type SubjectFacts = Pick<SheetFacts, 'plan' | 'validationPass' | 'clothingDrawnElsewhere'>;
