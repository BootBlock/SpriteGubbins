import { describe, expect, it } from 'vitest';
import { DEFAULT_OUTPUT_CONFIG } from '../../constants/output/index.ts';
import { PRESETS } from '../../constants/presets/index.ts';
import { briefFor, briefParts } from '../../test/briefParts.ts';
import { LIBRARY_CONFIGURATIONS } from '../../test/libraryConfigurations.ts';
import { MAX_BUDGET_SHARE } from '../../test/promptFit.ts';
import { reachableSheets } from '../../test/reachableSheets.ts';
import type { OutputConfig } from '../../types/output.ts';
import { SUBJECT_CATEGORIES } from '../../types/subject.ts';
import type { SubjectCategory, SubjectDefinition } from '../../types/subject.ts';
import { componentTally } from '../componentTally.ts';
import { withCompanionOutputs } from '../imageConfig.ts';
import { inventoryItems } from '../inventoryItems.ts';
import { readPromptBudget } from '../promptBudget.ts';
import { sheetFacts } from '../promptFacts.ts';

/**
 * Every brief the app writes without the reader typing anything, held to what a brief must be.
 *
 * Two sets are compiled for Midjourney: every configuration the library ships, and every sheet a
 * category's own subjects reach across the sprite modes, direction sets and sheet indices the studio
 * offers. Each is read back as text, because the text is what the reader pastes.
 */

/** The characters Midjourney V9 reads, written out so that a changed budget entry fails here. */
const LIMIT = 4_096;

/** The sentence a brief says what a native pixel is in, which any brief that names one must carry. */
const NATIVE_PIXEL_SENTENCE = 'Those are native pixels, shown ';

function expectWholeBrief(
  category: SubjectCategory,
  subject: SubjectDefinition,
  output: OutputConfig,
  where: string,
): void {
  const stored = { ...output, targetModel: 'MIDJOURNEY' } as const;
  const brief = briefFor(category, subject, stored);
  const facts = sheetFacts(category, subject, stored);
  const { lines, paragraphs } = briefParts(brief);

  expect(brief.length, `${where}: longer than Midjourney reads`).toBeLessThanOrEqual(LIMIT);
  expect(lines, `${where}: one line for each entry of the inventory`).toHaveLength(
    inventoryItems(facts).length,
  );
  expect(brief, `${where}: the exact count`).toContain(`exactly ${componentTally(facts.componentCount)}`);
  expect(brief, `${where}: a template marker`).not.toMatch(/\[(?:SEC|IF|DEFINE):/);
  expect(new Set(lines).size, `${where}: two components on one line:\n${lines.join('\n')}`).toBe(
    lines.length,
  );
  expect(paragraphs.at(-1), `${where}: the flags close the brief`).toMatch(/^--ar /);
  if (brief.includes('native pixel')) {
    expect(brief, `${where}: a native pixel named and never said`).toContain(NATIVE_PIXEL_SENTENCE);
  }
}

describe('every brief the library compiles', () => {
  it.each(LIBRARY_CONFIGURATIONS)('$name is a whole brief inside the limit', (configuration) => {
    const { name, category, subject, output } = configuration;
    expectWholeBrief(category, subject, { ...output, targetModel: 'MIDJOURNEY' }, name);
  });

  it('reads the limit it is held to off the target', () => {
    // The limit above is written out. This is what ties it to the figure `generatePrompt` shortens to.
    expect(readPromptBudget('x', 'MIDJOURNEY')?.budget).toMatchObject({ kind: 'CEILING', limit: LIMIT });
  });
});

describe('every brief a category reaches', () => {
  const SHEETS = reachableSheets();

  it.each(SUBJECT_CATEGORIES)('%s is a whole brief on every mode, direction set and sheet', (category) => {
    const sheets = SHEETS.filter((sheet) => sheet.category === category);
    // A category that reached no sheet would pass every check below on nothing.
    expect(sheets.length).toBeGreaterThan(0);
    for (const { where, subject, output } of sheets) expectWholeBrief(category, subject, output, where);
  });

  it('reaches a brief that names a native pixel, so that check is not empty', () => {
    const output = {
      ...DEFAULT_OUTPUT_CONFIG,
      renderStyle: 'PIXEL_ART',
      resolutionProfile: 'CUSTOM',
      spriteTargetSize: '16 × 32 px',
      aspectRatio: 'SQUARE_1_1',
    } as const;
    const [icon] = SHEETS.filter((sheet) => sheet.category === 'ICON');
    if (icon === undefined) throw new Error('An icon sheet is the fixture.');
    const brief = briefFor('ICON', icon.subject, { ...output, directionalMode: icon.output.directionalMode });

    expect(brief).toContain(NATIVE_PIXEL_SENTENCE);
    expectWholeBrief(
      'ICON',
      icon.subject,
      { ...output, directionalMode: icon.output.directionalMode },
      'native grid',
    );
  });
});

describe('the presets that target Midjourney', () => {
  const TARGETED = PRESETS.filter((preset) => preset.output.targetModel === 'MIDJOURNEY');

  it('are the four the library ships', () => {
    expect(TARGETED).toHaveLength(4);
  });

  it.each(TARGETED)('$name spends at most 80% of the limit, which is 3,276 characters', (preset) => {
    // `presetCoverage.test.ts` holds every preset to this share of its own target's ceiling. This case
    // states the figure for Midjourney, so a brief that grows fails with the number beside it.
    const allowance = Math.floor(LIMIT * MAX_BUDGET_SHARE);
    expect(allowance).toBe(3_276);

    const brief = briefFor(
      preset.category,
      preset.subject,
      withCompanionOutputs(preset.output, DEFAULT_OUTPUT_CONFIG),
    );
    expect(brief.length).toBeLessThanOrEqual(allowance);
  });
});
