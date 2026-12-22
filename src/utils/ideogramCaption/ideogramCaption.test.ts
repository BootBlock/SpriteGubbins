import { describe, expect, it } from 'vitest';
import { DEFAULT_OUTPUT_CONFIG } from '../../constants/output/index.ts';
import { CAPTION_EXCLUSION_TEXT } from '../../constants/promptText/index.ts';
import { defaultSubjectFor } from '../../constants/categories/index.ts';
import { UNSUNG_SAVIOUR_HUMANOID_RIG } from '../../constants/presets/unsungSaviourRig.ts';
import { LIBRARY_CONFIGURATIONS } from '../../test/libraryConfigurations.ts';
import { PALETTE_IDS } from '../../types/output.ts';
import type { OutputConfig } from '../../types/output.ts';
import type { IdeogramCaption } from '../../types/ideogramCaption.ts';
import { SUBJECT_CATEGORIES } from '../../types/subject.ts';
import type { SubjectCategory, SubjectDefinition } from '../../types/subject.ts';
import { generatePrompt } from '../promptCompiler.ts';
import { sheetFacts } from '../promptFacts.ts';
import { ideogramCaption } from './ideogramCaption.ts';

/** What Ideogram 4.6 takes: “up to 10,000 characters”. */
const LIMIT = 10_000;

function textOf(
  category: SubjectCategory,
  output: Partial<OutputConfig> = {},
  subject: Partial<SubjectDefinition> = {},
  limit = LIMIT,
): string {
  const whole = { ...defaultSubjectFor(category), ...subject };
  const config: OutputConfig = { ...DEFAULT_OUTPUT_CONFIG, ...output };
  return ideogramCaption(category, whole, config, sheetFacts(category, whole, config), limit);
}

const parsed = (text: string) => JSON.parse(text) as IdeogramCaption;
const captionOf = (...args: Parameters<typeof textOf>) => parsed(textOf(...args));

describe('ideogramCaption over the shipped library', () => {
  const sheets = LIBRARY_CONFIGURATIONS.map(({ name, category, subject, output }) => {
    const config: OutputConfig = { ...output, targetModel: 'IDEOGRAM' };
    const facts = sheetFacts(category, subject, config);
    const write = (limit: number) => ideogramCaption(category, subject, config, facts, limit);
    return { name, count: facts.componentCount, write };
  });

  it.each(sheets)('$name fits whole, with one element to a component', ({ count, write }) => {
    const text = write(LIMIT);
    expect(text.length).toBeLessThanOrEqual(LIMIT);
    // Written as though there were no limit, so nothing the library ships is shortened.
    expect(text).toBe(write(Number.POSITIVE_INFINITY));
    const caption = parsed(text);
    const { elements } = caption.compositional_deconstruction;
    expect(elements).toHaveLength(count);
    expect(caption.high_level_description).toContain(`exactly ${String(count)} component`);
    expect(text).not.toMatch(/\[SEC|\[DEFINE|\*\*|\bthis section\b|undefined|null/);
  });

  it.each(sheets)('$name writes its keys in the vendor’s order', ({ write }) => {
    const caption = parsed(write(LIMIT));
    expect(Object.keys(caption)).toEqual([
      'high_level_description',
      'style_description',
      'compositional_deconstruction',
    ]);
    const order = ['aesthetics', 'lighting', 'medium', 'art_style', 'color_palette'];
    const style = Object.keys(caption.style_description);
    expect(style).toEqual(order.filter((key) => style.includes(key)));
    expect(Object.keys(caption.compositional_deconstruction)).toEqual(['background', 'elements']);
    for (const element of caption.compositional_deconstruction.elements) {
      expect(Object.keys(element)).toEqual(
        element.type === 'text' ? ['type', 'bbox', 'text', 'desc'] : ['type', 'bbox', 'desc'],
      );
    }
  });
});

describe('ideogramCaption against its limit', () => {
  it('cuts every detail to one length, and never a component or its name', () => {
    const whole = textOf('ICON');
    const cut = textOf('ICON', {}, {}, whole.length - 300);
    expect(cut.length).toBeLessThanOrEqual(whole.length - 300);
    const before = parsed(whole).compositional_deconstruction.elements;
    const after = parsed(cut).compositional_deconstruction.elements;
    expect(after).toHaveLength(before.length);
    for (const [index, element] of after.entries()) {
      const full = before[index]?.desc ?? '';
      expect(full.startsWith(element.desc)).toBe(true);
      expect(element.desc.startsWith(full.split(' — ')[0] ?? '')).toBe(true);
    }
    expect({ ...parsed(cut), compositional_deconstruction: null }).toEqual({
      ...parsed(whole),
      compositional_deconstruction: null,
    });
  });

  it('keeps every component when even the names are too long', () => {
    const elements = captionOf('ICON', {}, {}, 100).compositional_deconstruction.elements;
    expect(elements).toHaveLength(captionOf('ICON').compositional_deconstruction.elements.length);
    expect(elements.every(({ desc }) => !desc.includes(' — '))).toBe(true);
  });
});

describe('the prompt an Ideogram reader copies', () => {
  const output: OutputConfig = { ...DEFAULT_OUTPUT_CONFIG, targetModel: 'IDEOGRAM' };

  it.each(LIBRARY_CONFIGURATIONS)('is the whole caption, inside the ceiling, for $name', (shipped) => {
    const config: OutputConfig = { ...shipped.output, targetModel: 'IDEOGRAM' };
    const prompt = generatePrompt(shipped.category, shipped.subject, config);
    const facts = sheetFacts(shipped.category, shipped.subject, config);
    expect(prompt.length).toBeLessThanOrEqual(LIMIT);
    expect(prompt).toBe(ideogramCaption(shipped.category, shipped.subject, config, facts, LIMIT));
  });

  it('keeps a typed bracket and a typed quotation mark, in valid JSON', () => {
    const typed = 'the "Iron" [mark] \\ [SEC:CAMERA]';
    const subject = { ...defaultSubjectFor('CHARACTER'), species: typed, exclusions: typed };
    const caption = parsed(generatePrompt('CHARACTER', subject, { ...output, identityLock: typed }));
    expect(caption.high_level_description.split(typed)).toHaveLength(3);
    expect(caption.compositional_deconstruction.background).toContain(typed);
  });

  it('is cut to the ceiling its target declares', () => {
    // Long enough to pass the ceiling with every detail and to fit without them.
    const subject = defaultSubjectFor('ICON');
    const whole = generatePrompt('ICON', subject, output);
    const identityLock = 'x'.repeat(LIMIT - whole.length);
    const cut = generatePrompt('ICON', subject, { ...output, identityLock });
    expect(cut.length).toBeLessThanOrEqual(LIMIT);
    expect(parsed(cut).compositional_deconstruction.elements).toHaveLength(
      parsed(whole).compositional_deconstruction.elements.length,
    );
  });
});

describe('ideogramCaption and the studio’s settings', () => {
  it.each(SUBJECT_CATEGORIES)('states what the exclusions of %s protect, and names no ban', (category) => {
    const config: OutputConfig = { ...DEFAULT_OUTPUT_CONFIG, targetModel: 'IDEOGRAM' };
    const { plan } = sheetFacts(category, defaultSubjectFor(category), config);
    const stated = CAPTION_EXCLUSION_TEXT[category](plan);
    expect(captionOf(category).compositional_deconstruction.background).toContain(`${stated}.`);
    expect(stated).not.toMatch(/\b(?:no|not|never|without|avoid|any)\b/i);
  });

  it('states a tint mask', () => {
    const { icons: roster } = defaultSubjectFor('ICON');
    const icons = { look: 'ISOLATED_MARK', colourMode: 'TINT_MASK', picks: roster?.picks ?? [] } as const;
    const { style_description } = captionOf('ICON', {}, { icons });
    expect(style_description.art_style).toContain('Every component is a tint mask in neutral greys alone');
  });

  it('stays valid JSON whatever the reader types', () => {
    const typed = 'a "quoted" \\ name\nwith {braces} and [SEC:CAMERA]';
    const caption = captionOf('CHARACTER', { identityLock: typed }, { species: typed, exclusions: typed });
    expect(caption.high_level_description.split(typed)).toHaveLength(3);
    expect(caption.compositional_deconstruction.background).toContain(typed);
  });

  it.each(PALETTE_IDS)('lists the colours of %s only where every one fits', (palette) => {
    const { color_palette: colors, art_style: style } = captionOf('CHARACTER', { palette }).style_description;
    if (colors !== undefined) {
      expect(colors.length).toBeLessThanOrEqual(16);
      expect(colors.every((color) => /^#[0-9A-F]{6}$/.test(color))).toBe(true);
      expect(colors[0]).toBe('#FF00FF');
    }
    expect(/Every component (?:colour is one|is drawn only in)/.test(style)).toBe(
      palette !== 'FREE' && palette !== 'CUSTOM',
    );
  });

  it('lists a four-colour palette as data, and a long one in words', () => {
    expect(captionOf('CHARACTER', { palette: 'GAME_BOY_DMG' }).style_description.color_palette).toHaveLength(
      5,
    );
    const nes = captionOf('CHARACTER', { palette: 'NES' }).style_description;
    expect(nes.color_palette).toBeUndefined();
    expect(nes.art_style.match(/#[0-9A-F]{6}/g)?.length).toBeGreaterThan(16);
  });

  it('states a transparent background, and a keyed one by its colour', () => {
    const background = (backgroundKey: OutputConfig['backgroundKey']) =>
      captionOf('CHARACTER', { backgroundKey, targetModel: 'IDEOGRAM' }).compositional_deconstruction
        .background;
    expect(background('TRANSPARENT')).toMatch(/^A fully transparent background/);
    expect(background('PURE_WHITE')).toContain('#FFFFFF');
  });

  it('writes a font’s characters as text elements and nothing else as one', () => {
    const [glyph] = captionOf('FONT').compositional_deconstruction.elements;
    expect(glyph).toMatchObject({ type: 'text', text: 'A', desc: 'Capital A' });
    const others = captionOf('CHARACTER').compositional_deconstruction.elements;
    expect(others.every(({ type }) => type === 'obj')).toBe(true);
  });

  it('gives each piece of a loaded rig its own size and joint', () => {
    const rig = {
      directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION',
      rigContract: UNSUNG_SAVIOUR_HUMANOID_RIG,
    } as const;
    const { elements } = captionOf('CHARACTER', rig).compositional_deconstruction;
    const [slot] = UNSUNG_SAVIOUR_HUMANOID_RIG.slots;
    if (slot === undefined) throw new Error('The rig has no piece.');
    expect(elements[0]?.desc).toContain(
      `${String(slot.piece_size.width)} × ${String(slot.piece_size.height)} px, joint at the ${slot.joint_edge} edge`,
    );
  });

  it('withholds the surface fields from a validation pass', () => {
    const subject = { primary_colours: 'Vermilion', build: 'Lanky' };
    const clay = captionOf('CHARACTER', { renderStyle: 'CLAY_RENDER' }, subject).high_level_description;
    expect(clay).toContain('Lanky');
    expect(clay).not.toContain('Vermilion');
    expect(captionOf('CHARACTER', {}, subject).high_level_description).toContain('Vermilion');
  });

  /**
   * One change to each control the caption carries. Compiled against the opening configuration, so a
   * control that stopped reaching the caption leaves the text as it was.
   */
  it.each<[string, Partial<OutputConfig>, Partial<OutputConfig>?]>([
    ['render style', { renderStyle: 'PAINTED_2D' }],
    ['surface detail', { surfaceDetail: 'MINIMAL' }],
    ['outline', { outlineStyle: 'PURE_BLACK_OUTLINE' }],
    ['lighting', { lightingModel: 'ISOMETRIC_TOP_LEFT' }],
    ['palette limit', { paletteLimit: 'STRICT_32_COLOR' }],
    ['palette', { palette: 'PICO_8' }],
    ['resolution profile', { resolutionProfile: 'MID_RESOLUTION' }],
    ['target size', { spriteTargetSize: '40 × 80 px' }, { resolutionProfile: 'CUSTOM' }],
    ['projection', { projection: 'OBLIQUE_45' }],
    ['camera elevation', { cameraElevation: 52 }],
    ['direction set', { directions: 'THREE_CLASSIC' }],
    ['primary direction', { primaryDirection: 'back' }, { directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION' }],
    ['aspect ratio', { aspectRatio: 'TALL_9_16' }],
    ['background', { backgroundKey: 'PURE_WHITE' }],
    ['hardware', { hardwareProfile: 'NES' }],
    ['style reference', { styleReference: 'CELESTE' }],
    ['style reference name', { nameStyleReference: true }, { styleReference: 'CELESTE' }],
    ['identity lock', { identityLock: 'the scar on the left cheek' }],
    [
      'joint cap',
      { jointCapStyle: 'TAPERED' },
      { directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION', rigMode: 'CUTOUT_RIG' },
    ],
    [
      'overlap margin',
      { overlapMargin: 'NONE' },
      { directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION', rigMode: 'CUTOUT_RIG' },
    ],
    [
      'sockets',
      { sockets: 'the palm' },
      { directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION', rigMode: 'CUTOUT_RIG' },
    ],
  ])('carries the %s', (_, change, setting = {}) => {
    expect(textOf('CHARACTER', { ...setting, ...change })).not.toBe(textOf('CHARACTER', setting));
  });
});
