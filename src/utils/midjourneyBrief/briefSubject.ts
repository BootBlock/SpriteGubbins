import type { SheetIdentity, SubjectScope } from '../../types/components.ts';
import type { SubjectCategory, SubjectDefinition } from '../../types/subject.ts';
import type { SheetFacts } from '../promptFacts.ts';
import { statedSubjectFields } from '../statedSubjectFields.ts';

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

/** What the components belong to, and then the subject in the reader's own words. */
export function briefSubject(
  category: SubjectCategory,
  subject: SubjectDefinition,
  facts: Pick<SheetFacts, 'plan' | 'validationPass' | 'clothingDrawnElsewhere'>,
): string {
  const { subjectScope, identity } = facts.plan;
  const stated = statedSubjectFields(category, subject, facts);
  return stated === '' ? '' : `${OPENING[subjectScope][identity]}. ${stated}.`;
}
