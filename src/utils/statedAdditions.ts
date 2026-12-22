import { fieldLabelFor } from '../constants/categories/index.ts';
import type { AnatomyComponent } from '../types/anatomy.ts';
import type { SheetFacings, SheetPlan } from '../types/components.ts';
import type { SubjectCategory } from '../types/subject.ts';
import { anatomyLineFor } from './anatomyLineFor.ts';

/** What this sheet states of the pieces the subject itself named. */
export interface StatedAdditions {
  /** The anatomy rendered from the parse, or empty on a sheet that does not carry it. */
  readonly additionalAnatomyLine: string;
  /**
   * The heading those pieces arrive under in section 4, or `null` on exactly the sheets that list none.
   *
   * Section 4's guard, section 9's category check and Flux's wrapper each say what every component is,
   * and each has to except these pieces from it (`guardExemption`).
   */
  readonly listedAdditions: string | null;
}

/**
 * The line and the heading together, because one decides the other: a sheet with no line lists no
 * pieces. That is a subject that named nothing, or a sheet of a series other than the one that draws
 * them, where `anatomyFacingsFor` answers `null`. ICON's overlay sheets list the pieces in a group of
 * their own (`ComponentGroup.additional`), headed with the same label, so they have both.
 */
export function statedAdditions(
  category: SubjectCategory,
  plan: SheetPlan,
  anatomy: readonly AnatomyComponent[],
  facings: SheetFacings | null,
): StatedAdditions {
  const additionalAnatomyLine = anatomyLineFor(plan, anatomy, facings);
  return {
    additionalAnatomyLine,
    listedAdditions: additionalAnatomyLine === '' ? null : fieldLabelFor(category, 'additional_anatomy'),
  };
}
