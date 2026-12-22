import { describe, expect, it } from 'vitest';
import { defaultSubjectFor } from '../../constants/categories/index.ts';
import { DEFAULT_OUTPUT_CONFIG } from '../../constants/output/index.ts';
import { UNSUNG_SAVIOUR_HUMANOID_RIG } from '../../constants/presets/unsungSaviourRig.ts';
import type { OutputConfig } from '../../types/output.ts';
import { generatePrompt } from '../promptCompiler.ts';

/**
 * Every Output Configuration control against the brief: a control the reader changes changes the
 * text, or it is one of the three this file names as reaching no image-only target.
 *
 * The specification is held to this by its own tests. The brief is written from the same facts by
 * other code, so a control it never reads would be a control that does nothing for Midjourney alone,
 * and the studio would still show it as set.
 */

/** A control that is live on the sheet `base` describes, and one other value it offers. */
interface Control {
  /** What else the studio holds for the control to reach the prompt at all. */
  readonly base?: Partial<OutputConfig>;
  /** The control at another value, and nothing else. */
  readonly changed: Partial<OutputConfig>;
}

/** A cut-out rig sheet, which is where the joint controls and the sockets are stated. */
const RIGGED = { directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION', rigMode: 'CUTOUT_RIG' } as const;

/**
 * Keyed by every field of the configuration, so a new control is a compile error here until somebody
 * says whether the brief reads it.
 */
const CONTROLS: Readonly<Record<keyof OutputConfig, Control | 'NO_IMAGE_ONLY_TARGET'>> = {
  directionalMode: { changed: { directionalMode: 'SINGLE_DIRECTION_POSE_LIBRARY' } },
  surfaceDetail: { changed: { surfaceDetail: 'TEXTURED' } },
  resolutionProfile: { changed: { resolutionProfile: 'MID_RESOLUTION' } },
  paletteLimit: { changed: { paletteLimit: 'STRICT_32_COLOR' } },
  outlineStyle: { changed: { outlineStyle: 'PURE_BLACK_OUTLINE' } },
  lightingModel: { changed: { lightingModel: 'ISOMETRIC_TOP_LEFT' } },
  aspectRatio: { changed: { aspectRatio: 'SQUARE_1_1' } },
  // The target is the control that asks for the brief, so another value is another kind of prompt.
  targetModel: { changed: { targetModel: 'GENERIC' } },
  // The budget is a count the studio warns against. It is no part of any prompt.
  componentBudget: 'NO_IMAGE_ONLY_TARGET',
  styleReference: { changed: { styleReference: 'STARDEW_VALLEY' } },
  nameStyleReference: { base: { styleReference: 'STARDEW_VALLEY' }, changed: { nameStyleReference: true } },
  hardwareProfile: { changed: { hardwareProfile: 'GAME_BOY' } },
  palette: { changed: { palette: 'NES' } },
  customPalette: {
    base: { palette: 'CUSTOM', customPalette: { name: 'Dusk', entries: ['#112233', '#445566'] } },
    changed: { customPalette: { name: 'Dawn', entries: ['#112233', '#445566', '#778899'] } },
  },
  renderStyle: { changed: { renderStyle: 'PAINTED_2D' } },
  projection: { changed: { projection: 'ORTHOGRAPHIC_SIDE' } },
  cameraElevation: { changed: { cameraElevation: 50 } },
  directions: { changed: { directions: 'EIGHT_COMPASS' } },
  primaryDirection: {
    base: { directionalMode: 'SINGLE_DIRECTION_POSE_LIBRARY' },
    changed: { primaryDirection: 'right side' },
  },
  sheetIndex: { changed: { sheetIndex: 1 } },
  backgroundKey: { changed: { backgroundKey: 'PURE_WHITE' } },
  spriteTargetSize: { base: { resolutionProfile: 'CUSTOM' }, changed: { spriteTargetSize: '32 × 48 px' } },
  rigMode: { changed: { rigMode: 'NONE' } },
  rigContract: { base: RIGGED, changed: { rigContract: UNSUNG_SAVIOUR_HUMANOID_RIG } },
  jointCapStyle: { base: RIGGED, changed: { jointCapStyle: 'TAPERED' } },
  overlapMargin: { base: RIGGED, changed: { overlapMargin: 'FULL_CAP' } },
  sockets: { base: RIGGED, changed: { sockets: 'Shoulder and hip mounts' } },
  identityLock: { changed: { identityLock: 'The visor is cracked across its left lens' } },
  // Midjourney returns an image and nothing else, so it is asked for neither companion.
  emitComponentMap: 'NO_IMAGE_ONLY_TARGET',
  emitPromptFeedback: 'NO_IMAGE_ONLY_TARGET',
};

const SUBJECT = defaultSubjectFor('CHARACTER');

function brief(overrides: Partial<OutputConfig>): string {
  return generatePrompt('CHARACTER', SUBJECT, {
    ...DEFAULT_OUTPUT_CONFIG,
    targetModel: 'MIDJOURNEY',
    ...overrides,
  });
}

const KEYS = Object.keys(CONTROLS) as (keyof OutputConfig)[];
const read = KEYS.filter((key) => CONTROLS[key] !== 'NO_IMAGE_ONLY_TARGET');
const unread = KEYS.filter((key) => CONTROLS[key] === 'NO_IMAGE_ONLY_TARGET');

describe('the Output Configuration controls in Midjourney’s brief', () => {
  it('names every control the studio stores', () => {
    expect([...KEYS].sort()).toEqual(Object.keys(DEFAULT_OUTPUT_CONFIG).sort());
  });

  it.each(read)('writes a different brief when %s changes', (key) => {
    const control = CONTROLS[key];
    if (control === 'NO_IMAGE_ONLY_TARGET') throw new Error(`${key} is listed as read.`);
    const { base = {}, changed } = control;

    // The case changes the one control it is named for, to a value the base does not already hold.
    expect(Object.keys(changed)).toEqual([key]);
    expect(changed[key]).not.toEqual({ ...DEFAULT_OUTPUT_CONFIG, ...base }[key]);
    expect(brief({ ...base, ...changed })).not.toBe(brief(base));
  });

  it('leaves exactly three controls out, which reach no image-only target', () => {
    expect(unread).toEqual(['componentBudget', 'emitComponentMap', 'emitPromptFeedback']);
  });

  it.each([
    ['componentBudget', { componentBudget: 12 }],
    ['emitComponentMap', { emitComponentMap: true }],
    ['emitPromptFeedback', { emitPromptFeedback: true }],
  ] as const satisfies readonly (readonly [keyof OutputConfig, Partial<OutputConfig>])[])(
    'writes the same brief whatever %s holds',
    (key, changed: Partial<OutputConfig>) => {
      expect(changed[key]).not.toEqual(DEFAULT_OUTPUT_CONFIG[key]);
      expect(brief(changed)).toBe(brief({}));
    },
  );
});
