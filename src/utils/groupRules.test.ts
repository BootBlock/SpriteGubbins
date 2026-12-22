import { describe, expect, it } from 'vitest';
import { defaultSubjectFor } from '../constants/categories/index.ts';
import { DEFAULT_OUTPUT_CONFIG } from '../constants/output/index.ts';
import { generatePrompt } from './promptCompiler.ts';

/** The brief and the caption are the two prompts that state a group's rule by its opening sentence. */
const SHORT_FORMS = ['MIDJOURNEY', 'IDEOGRAM'] as const;

describe('groupRules', () => {
  it.each(SHORT_FORMS)('keeps a rule whose sentence cites the subject, in the words of %s', (targetModel) => {
    const prompt = generatePrompt('FONT', defaultSubjectFor('FONT'), {
      ...DEFAULT_OUTPUT_CONFIG,
      targetModel,
      directionalMode: 'SINGLE_DIRECTION_POSE_LIBRARY',
    });

    expect(prompt).toMatch(
      /Every glyph on this sheet stands on one baseline, holds the vertical metrics stated in the subject\b/,
    );
    expect(prompt).not.toContain('[SEC:');
  });

  it.each(SHORT_FORMS)('ends a rule before a clause that argues from the contract, for %s', (targetModel) => {
    const prompt = generatePrompt('EFFECT', defaultSubjectFor('EFFECT'), {
      ...DEFAULT_OUTPUT_CONFIG,
      targetModel,
      directionalMode: 'SINGLE_DIRECTION_POSE_LIBRARY',
    });

    expect(prompt).toContain('rather than being dropped.');
    expect(prompt).not.toContain('contracts for is exact');
  });
});
