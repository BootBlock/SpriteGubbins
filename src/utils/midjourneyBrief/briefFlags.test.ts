import { describe, expect, it } from 'vitest';
import { defaultSubjectFor } from '../../constants/categories/index.ts';
import { cataloguePicks } from '../../constants/iconCatalogue/cataloguePicks.ts';
import { DEFAULT_OUTPUT_CONFIG } from '../../constants/output/index.ts';
import { DEFAULT_PRESET, PRESETS } from '../../constants/presets/index.ts';
import { LETTERING_IS_A_COMPONENT, RENDER_STYLE_SURFACE } from '../../constants/promptText/index.ts';
import { sheetSeriesFor } from '../../constants/sheetPlans/index.ts';
import { briefFor, briefParts } from '../../test/briefParts.ts';
import type { IconLook } from '../../types/iconRoster.ts';
import { LIGHTING_MODELS } from '../../types/output.ts';
import type { OutputConfig } from '../../types/output.ts';
import { RENDER_STYLES } from '../../types/rendering.ts';
import type { RenderStyle } from '../../types/rendering.ts';
import { SUBJECT_CATEGORIES } from '../../types/subject.ts';
import type { SubjectCategory, SubjectDefinition } from '../../types/subject.ts';

/**
 * The flags a compiled brief ends with, against the sheet the brief describes.
 *
 * `modelWrapperText/midjourney.test.ts` holds the flag line to the facts it is handed. This file holds
 * the facts: what `midjourneyBrief` decides about a frame, lettering and a shadow from the studio's own
 * state, read back off the text the reader copies.
 */
function withOutput(overrides: Partial<OutputConfig>): OutputConfig {
  return { ...DEFAULT_OUTPUT_CONFIG, ...overrides };
}

/**
 * The sheet a sweep over every category compiles for its shadow terms: the first, but ICON's overlay
 * sheet, which closes its series. The starter set's icon sheets are full-bleed squares, whose subject
 * casts a shadow inside the square, so the overlay sheet is the one of ICON's that negates a shadow.
 */
function sweptSheetOf(category: SubjectCategory): number {
  if (category !== 'ICON') return 0;
  const { directionalMode, directions } = DEFAULT_OUTPUT_CONFIG;
  return sheetSeriesFor(category, defaultSubjectFor(category), directionalMode, directions).length - 1;
}

/** The `--no` entries of a category's default subject in one render style. */
function negated(
  renderStyle: RenderStyle,
  category: SubjectCategory = 'CHARACTER',
  sheetIndex = sweptSheetOf(category),
): readonly string[] {
  const brief = briefFor(category, defaultSubjectFor(category), withOutput({ renderStyle, sheetIndex }));
  return briefParts(brief).negatives;
}

/** The styles whose own light puts a shadow on every form. */
const KEY_LIT: readonly RenderStyle[] = ['CEL_SHADED', 'RENDERED_3D', 'LOW_POLY_3D', 'CLAY_RENDER'];

describe('the flags of a compiled brief', () => {
  it('ends every category’s brief with the flag line, and with nothing after it', () => {
    for (const category of SUBJECT_CATEGORIES) {
      const brief = briefFor(category, defaultSubjectFor(category), DEFAULT_OUTPUT_CONFIG);
      expect(brief, category).toMatch(/\n\n--ar \d+:\d+ --v 9 --raw --thinking --hd --s 50 --no [^\n]+$/);
      expect(brief.split('--no '), category).toHaveLength(2);
    }
  });

  it('writes the list of a pixel-art and of a rendered character sheet in full', () => {
    // The default character excludes floor shadows. Pixel art is evenly lit, so that goes to the flag.
    // A rendered sheet asks for a form shadow, so no entry may hold the word and the ban is stated.
    expect(negated('PIXEL_ART')).toEqual([
      'assembled character',
      'posed figure',
      'text',
      'labels',
      'cast shadow',
      'blurred edges',
      'anti-aliased edges',
      'smooth gradients',
      'frame',
      'border',
      'floor shadows',
    ]);
    expect(negated('RENDERED_3D')).toEqual([
      'assembled character',
      'posed figure',
      'text',
      'labels',
      'frame',
      'border',
    ]);
    expect(
      briefFor('CHARACTER', defaultSubjectFor('CHARACTER'), withOutput({ renderStyle: 'RENDERED_3D' })),
    ).toContain('Absent from the whole sheet: floor shadows.');
  });

  it.each(RENDER_STYLES)('negates every surface term %s permits, and none it requires', (renderStyle) => {
    const every = [...new Set(RENDER_STYLES.flatMap((style) => RENDER_STYLE_SURFACE[style].negatives))];
    const permitted = RENDER_STYLE_SURFACE[renderStyle].negatives;
    const entries = negated(renderStyle);

    for (const term of permitted) expect(entries, term).toContain(term);
    for (const term of every.filter((candidate) => !permitted.includes(candidate))) {
      expect(entries, term).not.toContain(term);
    }
  });

  it('negates a shadow only where no key light casts one on the form', () => {
    // Any style that is offered an unlit or evenly lit sheet, once under each lighting model.
    for (const renderStyle of ['PIXEL_ART', 'PAINTED_2D', 'VECTOR_FLAT', 'HAND_DRAWN_INK'] as const) {
      for (const lightingModel of LIGHTING_MODELS) {
        const { flags } = briefParts(
          briefFor('CHARACTER', DEFAULT_PRESET.subject, withOutput({ renderStyle, lightingModel })),
        );
        expect(flags.includes('shadow'), `${renderStyle} / ${lightingModel}`).toBe(
          lightingModel !== 'ISOMETRIC_TOP_LEFT',
        );
      }
    }
  });

  it('keeps the background, a bare shadow and a gradient out of the list on every sheet', () => {
    // Swept over every render style and every category, because the list is assembled from sources
    // that each configuration chooses: the category's assembled whole, the style's surface terms, the
    // frame and lettering gates and the subject's own exclusions.
    for (const category of SUBJECT_CATEGORIES) {
      for (const renderStyle of RENDER_STYLES) {
        const entries = negated(renderStyle, category);
        const where = `${category} / ${renderStyle}`;

        // One entry, asserted whole: the bare word is inside it, and a check of the line would miss that.
        expect(entries.includes('cast shadow'), where).toBe(!KEY_LIT.includes(renderStyle));
        expect(entries, where).not.toContain('shadow');
        expect(entries, where).not.toContain('gradient');
        if (KEY_LIT.includes(renderStyle)) {
          for (const entry of entries) expect(entry, `${where} / ${entry}`).not.toMatch(/shadow/i);
        }
        for (const entry of entries) expect(entry, `${where} / ${entry}`).not.toMatch(/background/i);
      }
    }
    // ICON's first sheet, a full-bleed icon sheet, casts a shadow inside each square. A silhouette is one
    // flat fill over one flat field and casts none, so there alone the list may name one.
    for (const renderStyle of RENDER_STYLES) {
      const entries = negated(renderStyle, 'ICON', 0);
      const where = `ICON icon sheet / ${renderStyle}`;
      expect(entries.includes('cast shadow'), where).toBe(renderStyle === 'SILHOUETTE_ONLY');
      for (const entry of entries.filter((named) => named !== 'cast shadow')) {
        expect(entry, `${where} / ${entry}`).not.toMatch(/background|shadow/i);
      }
      expect(entries, where).not.toContain('gradient');
    }
  });

  it('stops excluding a frame on the one category whose components are frames', () => {
    // An entry names a thing to avoid and never a placement, so on an INTERFACE sheet it would take
    // the panel edges the list asks for. Both directions, because a brief that dropped the terms for
    // every category would pass a check of one.
    expect(negated('PIXEL_ART', 'CHARACTER')).toEqual(expect.arrayContaining(['frame', 'border']));

    const kit = PRESETS.find((preset) => preset.category === 'INTERFACE');
    if (!kit) throw new Error('an INTERFACE preset should ship.');
    const { negatives } = briefParts(briefFor('INTERFACE', kit.subject, withOutput(kit.output)));
    expect(negatives).toEqual(expect.arrayContaining(['text', 'labels']));
    expect(negatives).not.toContain('frame');
    expect(negatives).not.toContain('border');
  });

  it.each(SUBJECT_CATEGORIES)(
    'negates text and labels for %s unless characters are its components',
    (category) => {
      const entries = negated('PIXEL_ART', category);
      for (const term of ['text', 'labels']) {
        expect(entries.includes(term), term).toBe(!LETTERING_IS_A_COMPONENT[category]);
      }
    },
  );
});

describe('the flags of a brief on a full-bleed square', () => {
  /**
   * A full-bleed icon square asks for the contact shadow its subject casts on the backdrop inside it,
   * so the brief may negate no shadow there. An isolated mark and a character carry no backdrop of
   * their own, and keep the entry.
   */
  const ICON_SUBJECT = defaultSubjectFor('ICON');
  const iconSheet = (look: IconLook): readonly string[] =>
    briefParts(
      briefFor(
        'ICON',
        {
          ...ICON_SUBJECT,
          icons: { look, colourMode: 'FULL_COLOUR', picks: ICON_SUBJECT.icons?.picks ?? [] },
        },
        withOutput({ directionalMode: 'SINGLE_DIRECTION_POSE_LIBRARY', sheetIndex: 0 }),
      ),
    ).negatives;

  it('negates no shadow cast inside a full-bleed square, and one everywhere else', () => {
    expect(iconSheet('FULL_BLEED_TILE')).not.toContain('cast shadow');
    expect(iconSheet('ISOLATED_MARK')).toContain('cast shadow');
    expect(negated('PIXEL_ART', 'CHARACTER')).toContain('cast shadow');
  });
});

/** The frame decision is the sheet's, and the category's assembled whole opens the list on each sheet. */
describe('the flags of a brief on an icon series', () => {
  function sheetOf(subject: SubjectDefinition, sheetName: RegExp): string {
    const series = sheetSeriesFor('ICON', subject, 'SINGLE_DIRECTION_POSE_LIBRARY', 'SINGLE_FRONT');
    const sheetIndex = series.findIndex((plan) => sheetName.test(plan.name));
    if (sheetIndex === -1) throw new Error(`the series should hold a sheet named ${String(sheetName)}.`);
    return briefFor('ICON', subject, withOutput({ sheetIndex }));
  }
  const negatedOn = (subject: SubjectDefinition, sheetName: RegExp): readonly string[] =>
    briefParts(sheetOf(subject, sheetName)).negatives;

  const STARTER = defaultSubjectFor('ICON');
  // Two potions, whose looks name no frame. The starter roster's character icon sits in a gilded one.
  const ICONS = {
    ...STARTER,
    icons: { ...STARTER.icons!, picks: cataloguePicks(['heal-minor', 'heal-major']) },
  };

  it('negates a frame and a border on an icon sheet, and keeps both on the overlay sheet', () => {
    expect(negatedOn(ICONS, /^Icons /)).toEqual(expect.arrayContaining(['frame', 'border']));
    expect(negatedOn(STARTER, /^Icons /)).not.toContain('frame');
    expect(negatedOn(ICONS, /^Overlay/)).not.toContain('frame');
    expect(negatedOn(ICONS, /^Overlay/)).not.toContain('border');
  });

  it('keeps a frame and a border on an icon sheet whose own entry draws one', () => {
    const subject = { ...STARTER, icons: { ...STARTER.icons!, picks: cataloguePicks(['pin-quest-area']) } };
    // The entry's own look names the border, in the list the brief writes.
    expect(briefParts(sheetOf(subject, /^Icon /)).lines.join('\n')).toMatch(/dotted border/);
    expect(negatedOn(subject, /^Icon /)).not.toContain('border');
    expect(negatedOn(subject, /^Icon /)).not.toContain('frame');
  });

  it('opens with the category’s assembled whole on every sheet', () => {
    for (const sheet of [/^Icons /, /^Overlay/]) {
      expect(negatedOn(ICONS, sheet).slice(0, 2)).toEqual(['menu screen', 'game screenshot']);
    }
  });
});
