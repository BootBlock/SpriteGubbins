import { fieldLabelFor } from '../constants/categories/index.ts';
import { SUBJECT_FIELD_KEYS } from '../types/subject.ts';
import type { SubjectCategory, SubjectDefinition, SubjectFieldKey } from '../types/subject.ts';
import type { SheetFacts } from './promptFacts.ts';

/** Fields a prompt with no sections states in a place of their own: the exclusions and the component list. */
const STATED_ELSEWHERE: ReadonlySet<SubjectFieldKey> = new Set(['exclusions', 'additional_anatomy']);

/** Fields that describe a surface, which a validation pass is run to withhold. */
const SURFACE: ReadonlySet<SubjectFieldKey> = new Set(['primary_colours', 'accent_colours', 'materials']);

/**
 * The subject in the reader's own words, each value behind the label its field has in the studio, for a
 * brief or a caption to put in one sentence.
 *
 * The labels stay because the values do not explain themselves: “Matte charcoal” is a colour in one
 * field and a material in the next. An empty field is left out, as the specification leaves it out.
 */
export function statedSubjectFields(
  category: SubjectCategory,
  subject: SubjectDefinition,
  { validationPass, clothingDrawnElsewhere }: Pick<SheetFacts, 'validationPass' | 'clothingDrawnElsewhere'>,
): string {
  return SUBJECT_FIELD_KEYS.filter(
    (key) =>
      subject[key].trim() !== '' &&
      !STATED_ELSEWHERE.has(key) &&
      !(validationPass !== null && SURFACE.has(key)) &&
      !(clothingDrawnElsewhere && key === 'clothing'),
  )
    .map((key) => `${fieldLabelFor(category, key)}: ${subject[key].trim()}`)
    .join('; ');
}
