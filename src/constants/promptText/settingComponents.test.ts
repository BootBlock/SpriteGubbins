import { describe, expect, it } from 'vitest';
import { everySheetOf } from '../../test/categoryProse.ts';
import { SUBJECT_CATEGORIES } from '../../types/subject.ts';
import { CATEGORY_EXCLUSION_TEXT } from './exclusions.ts';
import { SETTING_COMPONENTS } from './settingComponents.ts';

describe('SETTING_COMPONENTS', () => {
  it.each(SUBJECT_CATEGORIES)(
    'lets the wrappers negate ground on %s exactly where section 8 bans it',
    (category) => {
      for (const plan of everySheetOf(category)) {
        const banned = /\bground planes?\b/i.test(CATEGORY_EXCLUSION_TEXT[category](plan));
        expect(SETTING_COMPONENTS[category].ground, plan.name).toBe(!banned);
      }
    },
  );
});
