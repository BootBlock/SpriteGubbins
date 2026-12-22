import { describe, expect, it } from 'vitest';
import { ASPECT_RATIOS } from '../types/output.ts';
import { aspectRatioNote } from './aspectRatioNote.ts';
import { ASPECT_RATIO_TERMS } from './aspectRatioTerms.ts';
import { TARGET_MODELS } from './models.ts';

/**
 * That the Aspect Ratio control names the size, or the ratio and size tier, to request on a target
 * whose request decides the canvas, and says nothing on a target whose prompt does.
 */
const GEMINI = ['GEMINI_NANO_BANANA', 'GEMINI_PRO_IMAGE'] as const;

describe('aspectRatioNote', () => {
  it('declares a request ratio on the Gemini image models alone', () => {
    expect(
      TARGET_MODELS.filter((model) => model.capabilities.canvas.kind === 'REQUEST_RATIO').map(
        (model) => model.id,
      ),
    ).toEqual(GEMINI);
  });

  it('declares a request size on GPT Image alone', () => {
    expect(
      TARGET_MODELS.filter((model) => model.capabilities.canvas.kind === 'REQUEST_SIZE').map(
        (model) => model.id,
      ),
    ).toEqual(['GPT_IMAGE']);
  });

  it('tells a GPT Image reader the size for the chosen canvas', () => {
    expect(aspectRatioNote('GPT_IMAGE', 'WIDE_16_9')).toContain('Set size to “2560x1440”');
    expect(aspectRatioNote('GPT_IMAGE', 'ULTRAWIDE_21_9')).toContain('Set size to “2464x1056”');
  });

  it.each(GEMINI)('tells a %s reader the ratio and the size tier for every canvas', (target) => {
    for (const aspectRatio of ASPECT_RATIOS) {
      const { width, height } = ASPECT_RATIO_TERMS[aspectRatio];
      const note = aspectRatioNote(target, aspectRatio);
      expect(note).toContain(`Set response_format.aspect_ratio to “${String(width)}:${String(height)}”`);
      expect(note).toContain('response_format.image_size to “2K”');
    }
  });

  it.each(
    TARGET_MODELS.filter((model) => model.capabilities.canvas.kind === 'PROMPT').map((model) => model.id),
  )('says nothing on %s', (target) => {
    expect(aspectRatioNote(target, 'WIDE_16_9')).toBe('');
  });
});
