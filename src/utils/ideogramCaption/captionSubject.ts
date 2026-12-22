import { fieldLabelFor } from '../../constants/categories/index.ts';
import type { SheetIdentity, SubjectScope } from '../../types/components.ts';
import { SUBJECT_FIELD_KEYS } from '../../types/subject.ts';
import type { SubjectCategory, SubjectDefinition, SubjectFieldKey } from '../../types/subject.ts';
import type { SheetFacts } from '../promptFacts.ts';

/** Fields a caption states somewhere other than the description of the subject. */
const STATED_ELSEWHERE: ReadonlySet<SubjectFieldKey> = new Set(['exclusions', 'additional_anatomy']);

/** Fields that describe a surface, which a validation pass is run to withhold. */
const SURFACE: ReadonlySet<SubjectFieldKey> = new Set(['primary_colours', 'accent_colours', 'materials']);

const OPENING: Readonly<Record<SubjectScope, Readonly<Record<SheetIdentity, string>>>> = {
  ONE_DESIGN: { ONE_SUBJECT: 'Every component belongs to this one subject', ONE_SET: 'The whole set is' },
  SHARED_BY_SET: {
    ONE_SUBJECT: 'Every component shares this design',
    ONE_SET: 'Every member of the set shares this design',
  },
  LAID_OVER: {
    ONE_SUBJECT: 'The components are laid over finished artwork that is not drawn here, which is',
    ONE_SET: 'The components are laid over a finished set that is not drawn here, which is',
  },
};

/**
 * The subject as one sentence of the reader's own words, each behind the label its field carries.
 *
 * The label is kept because the values do not explain themselves: “Matte charcoal” is a colour in one
 * field and a material in the next. A field left empty is left out, as in the full prompt.
 */
export function captionSubject(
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
  return stated.length === 0 ? '' : `${OPENING[plan.subjectScope][plan.identity]} — ${stated.join('; ')}`;
}

type SubjectFacts = Pick<SheetFacts, 'plan' | 'validationPass' | 'clothingDrawnElsewhere'>;
