import { describe, expect, it } from 'vitest';
import { defaultSubjectFor } from '../constants/categories/index.ts';
import { DEFAULT_OUTPUT_CONFIG } from '../constants/output/index.ts';
import { DEFAULT_PRESET } from '../constants/presets/index.ts';
import { sheetSeriesFor } from '../constants/sheetPlans/index.ts';
import { everySheetOf } from '../test/categoryProse.ts';
import { renderContractOf, sectionOf } from '../test/promptSections.ts';
import { RENDER_STYLE_SURFACE } from '../constants/promptText/index.ts';
import { ICON_LOOKS } from '../types/iconRoster.ts';
import { RENDER_STYLES } from '../types/rendering.ts';
import type { IconLook } from '../types/iconRoster.ts';
import type { OutputConfig } from '../types/output.ts';
import { SUBJECT_CATEGORIES } from '../types/subject.ts';
import type { SubjectDefinition } from '../types/subject.ts';
import { generatePrompt } from './promptCompiler.ts';

/**
 * The full-bleed square against the isolated mark, compiled (R5, R13 of `docs/todo/done/icon-catalogue.md`).
 *
 * The look reaches the prompt in five places — section 0's background item and the self-audit's check
 * on it, the icon sheet's own prose, ICON's exclusion and audit lines, and two wrappers' negatives — and
 * this suite holds them to one answer per sheet: every one of them on a full-bleed icon sheet, none on
 * the overlay sheet or an isolated set, and none on any other category's sheets.
 */

const OUTPUT: OutputConfig = { ...DEFAULT_OUTPUT_CONFIG, directionalMode: 'SINGLE_DIRECTION_POSE_LIBRARY' };
const ICON = defaultSubjectFor('ICON');

function iconSet(look: IconLook): SubjectDefinition {
  return { ...ICON, icons: { look, colourMode: 'FULL_COLOUR', picks: ICON.icons?.picks ?? [] } };
}

/**
 * The ICON prompt for one sheet of a set in `look` — its first icon sheet, or the overlay sheet that
 * closes the series.
 */
function iconPrompt(
  look: IconLook,
  sheet: 'ICONS' | 'OVERLAY',
  overrides: Partial<OutputConfig> = {},
): string {
  const subject = iconSet(look);
  const sheetIndex =
    sheet === 'ICONS'
      ? 0
      : sheetSeriesFor('ICON', subject, OUTPUT.directionalMode, OUTPUT.directions).length - 1;
  return generatePrompt('ICON', subject, { ...OUTPUT, ...overrides, sheetIndex });
}

const flat = (text: string): string => text.replaceAll(/\s+/g, ' ');

/** Section 0's sentence handing the backdrop to the component, and the self-audit's check on it. */
const CONTRACT_BACKDROP = 'and that backdrop belongs to the component, not to the background';
const AUDIT_BACKDROP = 'Every component is a square painted to its edge, backdrop included';

describe('the full-bleed icon square in the compiled prompt', () => {
  it('hands each square its own backdrop in section 0, and the gutters to the key', () => {
    const contract = flat(renderContractOf(iconPrompt('FULL_BLEED_TILE', 'ICONS')));
    expect(contract).toContain(CONTRACT_BACKDROP);
    expect(contract).toContain(
      'the background is only the gutters between the squares, so flat magenta #FF00FF fills those gutters and never shows inside a square',
    );
  });

  it('names a transparent field by what it is, never as a colour', () => {
    const contract = flat(
      renderContractOf(iconPrompt('FULL_BLEED_TILE', 'ICONS', { backgroundKey: 'TRANSPARENT' })),
    );
    expect(contract).toContain('so fully transparent alpha fills those gutters');
  });

  it.each(ICON_LOOKS)('states the contract and the audit together or not at all on a %s set', (look) => {
    for (const sheet of ['OVERLAY', 'ICONS'] as const) {
      const prompt = iconPrompt(look, sheet);
      const contract = renderContractOf(prompt).includes(CONTRACT_BACKDROP);
      const audit = flat(sectionOf(prompt, 'LAYOUT AND SELF-AUDIT')).includes(AUDIT_BACKDROP);
      expect(audit).toBe(contract);
      expect(contract).toBe(look === 'FULL_BLEED_TILE' && sheet === 'ICONS');
    }
  });

  it('swaps the ban on backgrounds for a ban on scenery beyond the square, on the icon sheet alone', () => {
    const squares = flat(sectionOf(iconPrompt('FULL_BLEED_TILE', 'ICONS'), 'EXCLUSIONS'));
    const marks = flat(sectionOf(iconPrompt('ISOLATED_MARK', 'ICONS'), 'EXCLUSIONS'));
    const overlay = flat(sectionOf(iconPrompt('FULL_BLEED_TILE', 'OVERLAY'), 'EXCLUSIONS'));

    expect(squares).not.toContain('Scenery backgrounds, environments');
    expect(squares).toContain('any scenery beyond a square’s own backdrop');
    expect(squares).toContain(
      'anything crossing a square’s edge, and any frame, border or bevel drawn along it',
    );
    expect(squares).toContain('A square’s own backdrop is part of its icon, never a slot plate');
    for (const prose of [marks, overlay]) {
      expect(prose).toContain('Scenery backgrounds, environments, ground planes');
      expect(prose).not.toContain('backdrop');
    }
  });

  it('audits the squares against each other on a full-bleed icon sheet', () => {
    const audit = flat(sectionOf(iconPrompt('FULL_BLEED_TILE', 'ICONS'), 'LAYOUT AND SELF-AUDIT'));
    expect(audit).toContain('nothing crossing its square’s edge');
    expect(audit).toContain(
      'Every square is the same size, and every subject fills its square to the same margin',
    );
    expect(audit).not.toContain('Every icon fills the same cell');
  });

  it('shapes the overlay pieces to the square of a tile under the full-bleed look only', () => {
    const squares = flat(sectionOf(iconPrompt('FULL_BLEED_TILE', 'OVERLAY'), 'COMPONENT INVENTORY'));
    const marks = flat(sectionOf(iconPrompt('ISOLATED_MARK', 'OVERLAY'), 'COMPONENT INVENTORY'));
    expect(squares).toContain('a dark wedge clipped to the tile’s square');
    expect(marks).toContain(
      'Cooldown sweep ×2: a dark wedge swept clockwise from the top — a quarter elapsed, and three quarters',
    );
    expect(marks).not.toContain('square');
  });

  it('never opens the backdrop gate on another category’s sheets', () => {
    for (const category of SUBJECT_CATEGORIES.filter((candidate) => candidate !== 'ICON')) {
      expect(everySheetOf(category).filter((plan) => plan.backdrop !== undefined)).toEqual([]);
    }
    // And compiled, on a figure and on a ground tile — the category whose tiles are also painted to
    // their edge, and which `SheetPlan.backdrop` records as declining it.
    for (const [category, subject] of [
      [DEFAULT_PRESET.category, DEFAULT_PRESET.subject],
      ['TERRAIN', defaultSubjectFor('TERRAIN')],
    ] as const) {
      const prompt = generatePrompt(category, subject, DEFAULT_OUTPUT_CONFIG);
      expect(prompt).not.toContain(CONTRACT_BACKDROP);
      expect(prompt).not.toContain(AUDIT_BACKDROP);
    }
  });
});

describe('the full-bleed icon square in the wrappers', () => {
  it.each(['QWEN_IMAGE', 'STABLE_DIFFUSION'] as const)(
    'drops `gradient background` from %s only where the sheet carries its own backdrop',
    (targetModel) => {
      expect(iconPrompt('FULL_BLEED_TILE', 'ICONS', { targetModel })).not.toContain('gradient background');
      expect(iconPrompt('FULL_BLEED_TILE', 'ICONS', { targetModel })).toContain('scene background');
      expect(iconPrompt('FULL_BLEED_TILE', 'OVERLAY', { targetModel })).toContain('gradient background');
      expect(iconPrompt('ISOLATED_MARK', 'ICONS', { targetModel })).toContain('gradient background');
      expect(
        generatePrompt(DEFAULT_PRESET.category, DEFAULT_PRESET.subject, {
          ...DEFAULT_OUTPUT_CONFIG,
          targetModel,
        }),
      ).toContain('gradient background');
    },
  );

  it.each(ICON_LOOKS)('has Sol carry every %s inventory entry and the backdrop rule unshortened', (look) => {
    const prompt = iconPrompt(look, 'ICONS', { targetModel: 'CHATGPT' });
    const directive = prompt.slice(0, prompt.indexOf('# MODULAR SPRITE-SHEET SPECIFICATION'));
    expect(directive).toMatch(/- the numbered items of section 0\n/);
    expect(directive).toMatch(/- the inventory in section \d+\n/);

    const [sheet] = sheetSeriesFor('ICON', iconSet(look), 'SINGLE_DIRECTION_POSE_LIBRARY', 'SINGLE_FRONT');
    const inventory = sectionOf(prompt, 'COMPONENT INVENTORY');
    const entries = sheet?.groups.flatMap((group) => group.entries) ?? [];
    expect(entries).toHaveLength(16);
    for (const entry of entries) expect(inventory).toContain(`- ${entry.text}`);
    // The backdrop rule sits among the numbered items the directive protects, not in prose Sol may cut.
    expect(renderContractOf(prompt).includes(CONTRACT_BACKDROP)).toBe(look === 'FULL_BLEED_TILE');
  });
});

describe('the full-bleed backdrop under every render style', () => {
  /** Section 0 of a full-bleed icon sheet under `renderStyle`, its line breaks folded. */
  const contractUnder = (overrides: Partial<OutputConfig>): string =>
    flat(renderContractOf(iconPrompt('FULL_BLEED_TILE', 'ICONS', overrides)));
  const SOFT = 'a soft field of colour, light and texture';

  it.each(RENDER_STYLES)(
    'states one backdrop rule under %s, and never hands it every component rule',
    (renderStyle) => {
      const prompt = flat(iconPrompt('FULL_BLEED_TILE', 'ICONS', { renderStyle }));
      expect(prompt).not.toContain('a backdrop keeps every rule a component keeps');
      expect(contractUnder({ renderStyle }).match(/The backdrop is /g)).toHaveLength(1);
      expect(prompt).toContain(
        'The interior detail and the materials the subject definition names are the subject’s, never the backdrop’s.',
      );
    },
  );

  it.each(['SILHOUETTE_ONLY', 'CLAY_RENDER'] as const)(
    'gives the %s pass’s single fill to the subject and the backdrop one flat field',
    (renderStyle) => {
      const prompt = flat(iconPrompt('FULL_BLEED_TILE', 'ICONS', { renderStyle }));
      expect(prompt).toContain(
        'one flat field of a single colour, a clear step in value from the subject, with no light, shade, texture or gradient across it',
      );
      expect(prompt).toContain('that fill or material is the subject’s');
      // Nothing else on the sheet asks the backdrop for the light and texture the pass withholds.
      expect(prompt).not.toMatch(/light(,| and) texture/);
    },
  );

  it.each(['PIXEL_ART', 'RETRO_PIXEL_ART'] as const)(
    'puts the %s backdrop on the pixel grid',
    (renderStyle) => {
      const contract = contractUnder({ renderStyle });
      expect(contract).toContain('hard value bands or ordered dithering, never a smooth gradient');
      expect(contract).not.toContain(SOFT);
    },
  );

  it('keeps a flat vector backdrop to flat fills, as its “no gradients” line asks', () => {
    const contract = contractUnder({ renderStyle: 'VECTOR_FLAT' });
    expect(contract).toContain('a flat field of colour, or a few hard-edged bands of it');
    expect(contract).not.toContain(SOFT);
  });

  it.each(['PAINTED_2D', 'RENDERED_3D'] as const)(
    'gives the %s backdrop soft light and texture',
    (renderStyle) => {
      expect(contractUnder({ renderStyle })).toContain(SOFT);
    },
  );

  it.each(RENDER_STYLES)('agrees with the negative prompts about gradients under %s', (renderStyle) => {
    // Stable Diffusion and Qwen negate `smooth gradients` wherever the style's surface entry does, so
    // the backdrop sentence must forbid one there and must not ask for a soft field.
    const forbids = RENDER_STYLE_SURFACE[renderStyle].negatives.includes('smooth gradients');
    const raw = iconPrompt('FULL_BLEED_TILE', 'ICONS', { renderStyle, targetModel: 'STABLE_DIFFUSION' });
    const prompt = flat(raw);
    expect(prompt.includes('smooth gradients')).toBe(forbids);
    if (forbids) {
      expect(flat(renderContractOf(raw))).toMatch(
        /never a smooth gradient|no light, shade, texture or gradient/,
      );
      expect(prompt).not.toContain(SOFT);
    }
  });
});

describe('the outline on a full-bleed square', () => {
  const ROUND_THE_SUBJECT =
    'it runs round the subject’s own silhouette, and is never drawn along the square’s edge';

  it('puts a pure black outer contour round the subject, never along the square’s edge', () => {
    const prompt = iconPrompt('FULL_BLEED_TILE', 'ICONS', {
      renderStyle: 'PAINTED_2D',
      outlineStyle: 'PURE_BLACK_OUTLINE',
    });
    expect(flat(prompt)).toContain('A crisp, thin pure black outer contour line');
    expect(flat(renderContractOf(prompt))).toContain(ROUND_THE_SUBJECT);
  });

  it('says nothing about an outline the sheet does not draw, or on an isolated mark', () => {
    expect(
      flat(iconPrompt('FULL_BLEED_TILE', 'ICONS', { outlineStyle: 'OUTLINE_LESS_ALBEDO' })),
    ).not.toContain(ROUND_THE_SUBJECT);
    expect(flat(iconPrompt('FULL_BLEED_TILE', 'ICONS', { renderStyle: 'SILHOUETTE_ONLY' }))).not.toContain(
      ROUND_THE_SUBJECT,
    );
    expect(flat(iconPrompt('ISOLATED_MARK', 'ICONS', { outlineStyle: 'PURE_BLACK_OUTLINE' }))).not.toContain(
      ROUND_THE_SUBJECT,
    );
  });
});
