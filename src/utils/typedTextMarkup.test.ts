import { describe, expect, it } from 'vitest';
import { UNSUNG_SAVIOUR_HUMANOID_RIG } from '../constants/presets/unsungSaviourRig.ts';
import { defaultSubjectFor } from '../constants/categories/index.ts';
import { DEFAULT_OUTPUT_CONFIG } from '../constants/output/index.ts';
import { TARGET_MODELS } from '../constants/models.ts';
import { resolveMode, sheetSeriesFor } from '../constants/sheetPlans/index.ts';
import type { OutputConfig, TargetModelId } from '../types/output.ts';
import { SUBJECT_CATEGORIES, SUBJECT_FIELD_KEYS } from '../types/subject.ts';
import type { SubjectCategory, SubjectDefinition } from '../types/subject.ts';
import { generatePrompt } from './promptCompiler.ts';

/** Every marker the template engine reads, and the two a string replacement would. */
const MARKUP =
  '[SEC:NOPE] [SEC:SUBJECT] [SECTION:SUBJECT] [DEFINE:NOPE] [DEFINE:CATEGORY] [IF:X] [/IF] [N]. [OPTIONAL:X | y] $& $1';

/**
 * Words no prompt holds, standing where each piece of markup is typed.
 *
 * As long as the markup and with a space wherever it has one. Midjourney's brief is written to a
 * length, and it sorts an exclusion by how many words it has (`readerExclusions`), so a shorter text
 * or a single word would compile to a different brief for a reason that is not the markup.
 */
const PLAIN = MARKUP.replace(/\S/g, 'q').replace(/^q/, 'Q');

type Typed = (text: string) => { subject: Partial<SubjectDefinition>; output: Partial<OutputConfig> };

/** Every place a reader types text that a prompt carries. */
const FIELDS: readonly (readonly [string, Typed])[] = [
  ...SUBJECT_FIELD_KEYS.map((key): readonly [string, Typed] => [
    key,
    (text) => ({ subject: { [key]: text }, output: {} }),
  ]),
  [
    'sockets',
    (text) => ({ subject: {}, output: { directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION', sockets: text } }),
  ],
  ['identityLock', (text) => ({ subject: {}, output: { identityLock: text } })],
  [
    'spriteTargetSize',
    (text) => ({ subject: {}, output: { resolutionProfile: 'CUSTOM', spriteTargetSize: text } }),
  ],
  [
    'custom palette name',
    (text) => ({
      subject: {},
      output: { palette: 'CUSTOM', customPalette: { name: text, entries: ['#112233', '#445566'] } },
    }),
  ],
  [
    'rig skeleton name',
    (text) => ({
      subject: {},
      output: {
        directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION',
        rigContract: { ...UNSUNG_SAVIOUR_HUMANOID_RIG, skeleton_name: text },
      },
    }),
  ],
  [
    'rig piece name',
    (text) => ({
      subject: {},
      output: {
        directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION',
        rigContract: {
          ...UNSUNG_SAVIOUR_HUMANOID_RIG,
          slots: UNSUNG_SAVIOUR_HUMANOID_RIG.slots.map((slot, at) =>
            at === 0 ? { ...slot, pack_piece_name: text } : slot,
          ),
        },
      },
    }),
  ],
];

/** One category's prompt for each end of its series, with `text` typed into the field. */
function compiled(typed: Typed, text: string, category: SubjectCategory, targetModel: TargetModelId) {
  const { subject, output } = typed(text);
  const whole = { ...defaultSubjectFor(category), ...subject };
  const stored = { ...DEFAULT_OUTPUT_CONFIG, targetModel, ...output };
  const mode = resolveMode(category, whole, stored.directionalMode);
  const last = sheetSeriesFor(category, whole, mode, stored.directions).length - 1;
  return [0, last].map((sheetIndex) => generatePrompt(category, whole, { ...stored, sheetIndex }));
}

/**
 * The prompt with markup typed is the prompt with a word typed, the word exchanged for the markup.
 * Answers whether the word reached the prompt at all, since a field no prompt states proves nothing.
 */
function expectTyped(typed: Typed, category: SubjectCategory, targetModel: TargetModelId): boolean {
  const plain = compiled(typed, PLAIN, category, targetModel);
  expect(compiled(typed, MARKUP, category, targetModel), `${category} for ${targetModel}`).toStrictEqual(
    plain.map((prompt) => prompt.replaceAll(PLAIN, () => MARKUP)),
  );
  return plain.some((prompt) => prompt.includes(PLAIN));
}

const EVERY_SUBJECT_FIELD: Typed = (text) => ({
  subject: Object.fromEntries(SUBJECT_FIELD_KEYS.map((key) => [key, text])),
  output: {},
});

describe('text the reader typed', () => {
  it.each(FIELDS)(
    'reaches the prompt as typed, and is never read as template markup: %s',
    (_field, typed) => {
      const reached = SUBJECT_CATEGORIES.filter((category) =>
        expectTyped(typed, category, DEFAULT_OUTPUT_CONFIG.targetModel),
      );
      expect(reached, 'the categories whose prompt states the field').not.toEqual([]);
    },
  );

  it.each(TARGET_MODELS.map(({ id }) => id))('reaches the prompt %s is given as typed', (targetModel) => {
    for (const category of SUBJECT_CATEGORIES) {
      expect(expectTyped(EVERY_SUBJECT_FIELD, category, targetModel), category).toBe(true);
    }
  });
});
