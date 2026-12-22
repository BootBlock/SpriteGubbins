import { describe, expect, it } from 'vitest';
import { defaultSubjectFor } from '../../constants/categories/index.ts';
import { DEFAULT_OUTPUT_CONFIG } from '../../constants/output/index.ts';
import { ICON_SET_PRESETS } from '../../constants/presets/iconSets.ts';
import { sheetSeriesFor } from '../../constants/sheetPlans/index.ts';
import { sectionOf } from '../../test/promptSections.ts';
import type { OutputConfig, TargetModelId } from '../../types/output.ts';
import { DIRECTION_SETS } from '../../types/rendering.ts';
import { SUBJECT_CATEGORIES } from '../../types/subject.ts';
import type { SubjectCategory } from '../../types/subject.ts';
import { generatePrompt } from '../promptCompiler.ts';

/**
 * What the Gemini targets are told, compiled as the reader copies it: an order of work on both,
 * and Google's own words for transparency on the one model that returns it.
 */
const GEMINI = ['GEMINI_NANO_BANANA', 'GEMINI_PRO_IMAGE'] as const;
const ISOLATED = 'isolated on a transparent background';
const GAPS = 'the space inside a handle';
const SEE_THROUGH = 'semi-transparent in the alpha channel';

/** The words Google say can paint a background or fringe an edge when transparency is wanted. */
const WORDS_TO_AVOID = /checkerboard|grey\s+squares|matte in place|(?:white|black|solid) background/i;

function compile(category: SubjectCategory, overrides: Partial<OutputConfig>): string {
  return generatePrompt(category, defaultSubjectFor(category), { ...DEFAULT_OUTPUT_CONFIG, ...overrides });
}

/** A Nano Banana 3 prompt on the transparent key. */
function transparent(category: SubjectCategory, overrides: Partial<OutputConfig> = {}): string {
  return compile(category, {
    targetModel: 'GEMINI_NANO_BANANA',
    backgroundKey: 'TRANSPARENT',
    ...overrides,
  });
}

describe('the order of work', () => {
  it.each(GEMINI)('opens the %s prompt and cites headings the prompt carries', (targetModel) => {
    for (const category of SUBJECT_CATEGORIES) {
      const prompt = compile(category, { targetModel });
      const opening = prompt.slice(0, prompt.indexOf('# MODULAR SPRITE-SHEET SPECIFICATION'));
      expect(opening, category).toMatch(/^Generate one image: a sprite sheet for a video game\./);

      const cited = [...opening.matchAll(/section (\d+)/g)].map((match) => match[1]);
      const headings = cited.map(
        (number) => new RegExp(`^## ${String(number)}\\. (.+)$`, 'm').exec(prompt)?.[1],
      );
      expect(headings[0], category).toBe('LAYOUT AND SELF-AUDIT');
      expect(headings[1], category).toMatch(/INVENTORY/);
      expect(headings[2], category).toBe('NON-NEGOTIABLE OUTPUT CONTRACT');
    }
  });
});

describe('a transparent sheet for Nano Banana 3', () => {
  it.each(SUBJECT_CATEGORIES)(
    'uses Google’s phrase and none of the words it warns about on %s',
    (category) => {
      for (const directions of DIRECTION_SETS) {
        const prompt = transparent(category, { directions });
        expect(prompt).toContain(ISOLATED);
        expect(prompt).not.toMatch(WORDS_TO_AVOID);
      }
    },
  );

  it('still asks for the alpha channel in the contract and in the self-audit', () => {
    const prompt = transparent('CHARACTER');
    expect(sectionOf(prompt, 'NON-NEGOTIABLE OUTPUT CONTRACT')).toContain('the file’s alpha channel');
    expect(sectionOf(prompt, 'LAYOUT AND SELF-AUDIT')).toContain('the file’s alpha channel');
  });

  it('keeps a gap inside a component empty, except on a square painted edge to edge', () => {
    expect(transparent('ITEM')).toContain(GAPS);
    expect(transparent('ICON')).toContain('painted edge to edge');
    expect(transparent('ICON')).not.toContain(GAPS);
  });

  it('asks for see-through materials only where the specification allows partial alpha', () => {
    expect(transparent('ITEM', { renderStyle: 'PAINTED_2D' })).toContain(SEE_THROUGH);
    for (const renderStyle of ['PIXEL_ART', 'RETRO_PIXEL_ART'] as const) {
      expect(transparent('ITEM', { renderStyle }), renderStyle).not.toContain(SEE_THROUGH);
    }
    expect(transparent('ITEM', { renderStyle: 'PAINTED_2D', palette: 'MEGA_DRIVE' })).not.toContain(
      SEE_THROUGH,
    );
  });

  it('asks for no partial alpha on a square painted edge to edge', () => {
    const prompt = transparent('ICON', { renderStyle: 'PAINTED_2D' });
    expect(prompt).toContain('painted edge to edge');
    expect(prompt).not.toContain(SEE_THROUGH);
  });

  it.each(['CLAY_RENDER', 'SILHOUETTE_ONLY'] as const)('leaves the one fill of %s alone', (renderStyle) => {
    expect(transparent('VEHICLE', { renderStyle })).not.toContain(SEE_THROUGH);
  });

  it('obeys a style reference that draws a pixel or does not', () => {
    const painted = { renderStyle: 'PAINTED_2D' } as const;
    expect(transparent('ITEM', { ...painted, styleReference: 'DIABLO_II' })).toContain(SEE_THROUGH);
    for (const styleReference of ['AGE_OF_EMPIRES_II', 'CAVE_STORY', 'BLASPHEMOUS'] as const) {
      expect(transparent('ITEM', { ...painted, styleReference }), styleReference).not.toContain(SEE_THROUGH);
    }
  });

  it('asks for no partial alpha on an overlay sheet, whose engine applies the opacity', () => {
    const preset = ICON_SET_PRESETS.find((candidate) => candidate.id === 'cyberpunk-action-bar-consumables');
    if (preset === undefined) throw new Error('No cyberpunk action bar preset.');
    const mode = 'SINGLE_DIRECTION_POSE_LIBRARY';
    const prompt = generatePrompt('ICON', preset.subject, {
      ...DEFAULT_OUTPUT_CONFIG,
      ...preset.output,
      targetModel: 'GEMINI_NANO_BANANA',
      backgroundKey: 'TRANSPARENT',
      renderStyle: 'PAINTED_2D',
      palette: 'FREE',
      styleReference: 'NONE',
      // The overlay sheet closes the series.
      sheetIndex: sheetSeriesFor('ICON', preset.subject, mode, 'SINGLE_FRONT').length - 1,
    });
    expect(prompt).toContain('no partial alpha anywhere');
    expect(prompt).toContain(GAPS);
    expect(prompt).not.toContain(SEE_THROUGH);
  });
});

describe('every other sheet', () => {
  it.each(GEMINI)('says nothing of alpha to %s on a colour key', (targetModel) => {
    const prompt = compile('ITEM', {
      targetModel,
      backgroundKey: 'MAGENTA_FF00FF',
      renderStyle: 'PAINTED_2D',
    });
    expect(prompt).not.toContain(ISOLATED);
    expect(prompt).not.toContain(SEE_THROUGH);
  });

  it.each(['GENERIC', 'CHATGPT', 'GPT_IMAGE'] satisfies TargetModelId[])(
    'keeps the checkerboard rule OpenAI ask for on %s',
    (targetModel) => {
      const prompt = compile('CHARACTER', { targetModel, backgroundKey: 'TRANSPARENT' });
      expect(prompt).toContain('A drawn checkerboard');
      expect(prompt).not.toContain(ISOLATED);
    },
  );
});
