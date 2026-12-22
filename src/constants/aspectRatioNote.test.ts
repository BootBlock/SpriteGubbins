import { describe, expect, it } from 'vitest';
import { ASPECT_RATIOS } from '../types/output.ts';
import { aspectRatioNote } from './aspectRatioNote.ts';
import { TARGET_MODELS } from './models.ts';

/**
 * That the Aspect Ratio control names the size, or the ratio and size tier, to request on a target
 * whose request decides the canvas, and says nothing on a target whose prompt does.
 */
const GEMINI = ['GEMINI_NANO_BANANA', 'GEMINI_PRO_IMAGE'] as const;

/** The ratios as Google's size tables spell them. */
const SPELLED = { WIDE_16_9: '16:9', SQUARE_1_1: '1:1', TALL_9_16: '9:16', ULTRAWIDE_21_9: '21:9' } as const;

describe('aspectRatioNote', () => {
  it('declares a request ratio on the Gemini image models and hosted Flux alone', () => {
    expect(
      TARGET_MODELS.filter((model) => model.capabilities.canvas.kind === 'REQUEST_RATIO').map(
        (model) => model.id,
      ),
    ).toEqual([...GEMINI, 'FLUX_API']);
  });

  it('declares a request size on Ideogram and GPT Image alone', () => {
    expect(
      TARGET_MODELS.filter((model) => model.capabilities.canvas.kind === 'REQUEST_SIZE').map(
        (model) => model.id,
      ),
    ).toEqual(['IDEOGRAM', 'GPT_IMAGE']);
  });

  it('tells a GPT Image reader the size for the chosen canvas', () => {
    expect(aspectRatioNote('GPT_IMAGE', 'WIDE_16_9')).toContain('Set size to “3840x2160”');
    expect(aspectRatioNote('GPT_IMAGE', 'ULTRAWIDE_21_9')).toContain('Set size to “3808x1632”');
  });

  it('tells an Ideogram reader the size for the chosen canvas', () => {
    expect(aspectRatioNote('IDEOGRAM', 'WIDE_16_9')).toContain('Set size to “5120x2880”');
    expect(aspectRatioNote('IDEOGRAM', 'SQUARE_1_1')).toContain('Set size to “4096x4096”');
    expect(aspectRatioNote('IDEOGRAM', 'ULTRAWIDE_21_9')).toContain('Set size to “6048x2592”');
  });

  it.each(GEMINI)('tells a %s reader the ratio and the size tier for every canvas', (target) => {
    for (const aspectRatio of ASPECT_RATIOS) {
      const note = aspectRatioNote(target, aspectRatio);
      expect(note).toContain(`Set response_format.aspect_ratio to “${SPELLED[aspectRatio]}”`);
      expect(note).toContain('response_format.image_size to “2K”');
      expect(note).toContain('more pixels than the API’s 1K default');
    }
  });

  it('tells a hosted Flux reader the ratio and the resolution for every canvas', () => {
    for (const aspectRatio of ASPECT_RATIOS) {
      const note = aspectRatioNote('FLUX_API', aspectRatio);
      expect(note).toContain(`Set aspect_ratio to “${SPELLED[aspectRatio]}”`);
      expect(note).toContain('resolution to “2k”');
      // Its request has no 1K default: an unset resolution is chosen from the prompt.
      expect(note).toContain('where the model otherwise chooses a size');
      expect(note).not.toContain('1K default');
    }
  });

  it.each(
    TARGET_MODELS.filter((model) => model.capabilities.canvas.kind === 'PROMPT').map((model) => model.id),
  )('says nothing on %s', (target) => {
    expect(aspectRatioNote(target, 'WIDE_16_9')).toBe('');
  });
});
