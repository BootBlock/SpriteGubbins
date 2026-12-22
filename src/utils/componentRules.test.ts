import { describe, expect, it } from 'vitest';
import { DEFAULT_OUTPUT_CONFIG } from '../constants/output/index.ts';
import { PALETTE_TEXT } from '../constants/promptText/index.ts';
import { customIconSubject } from '../test/customIcons.ts';
import type { IconRoster } from '../types/iconRoster.ts';
import type { RenderStyle } from '../types/rendering.ts';
import { generatePrompt } from './promptCompiler.ts';

/** The brief and the caption, which share the sentences under test. */
const SHORT_FORMS = ['MIDJOURNEY', 'IDEOGRAM'] as const;
const PASSES = ['CLAY_RENDER', 'SILHOUETTE_ONLY'] as const;
const SUPERSEDES = 'throughout, whatever colour, material or finish the list names';
const SHADOW = 'casting its contact shadow there';

/** An icon sheet whose spell entry names its school's colour, and whose icons are full-bleed squares. */
function iconPrompt(
  targetModel: (typeof SHORT_FORMS)[number],
  renderStyle: RenderStyle,
  colourMode: IconRoster['colourMode'] = 'FULL_COLOUR',
): string {
  const subject = customIconSubject();
  if (subject.icons === undefined) throw new Error('The custom icon subject has a roster.');
  const icons = { ...subject.icons, colourMode };
  return generatePrompt(
    'ICON',
    { ...subject, icons },
    { ...DEFAULT_OUTPUT_CONFIG, targetModel, renderStyle },
  );
}

describe('colourRule', () => {
  it.each(SHORT_FORMS)('has a validation pass override the colours the list names, for %s', (target) => {
    for (const pass of PASSES) {
      const prompt = iconPrompt(target, pass);
      expect(prompt, pass).toContain('its dominant colour');
      expect(prompt, pass).toContain(`Every component is in one plain colour ${SUPERSEDES}.`);
    }
    expect(iconPrompt(target, 'PAINTED_2D')).not.toContain(SUPERSEDES);
  });

  it.each(SHORT_FORMS)(
    'states one grey, and not a grey for each colour, on a tinted pass for %s',
    (target) => {
      const prompt = iconPrompt(target, 'SILHOUETTE_ONLY', 'TINT_MASK');
      expect(prompt).toContain(`Every component is a tint mask in one neutral grey ${SUPERSEDES}.`);
      expect(prompt).not.toContain('neutral greys alone');
    },
  );
});

describe('a Midjourney brief for a full-bleed validation pass', () => {
  it('asks for no contact shadow on the flat backdrop, and keeps it for a painted sheet', () => {
    for (const pass of PASSES) expect(iconPrompt('MIDJOURNEY', pass), pass).not.toContain(SHADOW);
    expect(iconPrompt('MIDJOURNEY', 'PAINTED_2D')).toContain(SHADOW);
  });

  it('names an unrestricted palette without the budget it has not got', () => {
    const prompt = generatePrompt('ICON', customIconSubject(), {
      ...DEFAULT_OUTPUT_CONFIG,
      targetModel: 'MIDJOURNEY',
      renderStyle: 'PAINTED_2D',
      paletteLimit: 'UNRESTRICTED',
    });
    expect(PALETTE_TEXT.UNRESTRICTED).toContain('no colour budget');
    expect(prompt).toContain('Palette: Unrestricted.');
  });
});

describe('an Ideogram caption cut to its limit', () => {
  it('keeps the look of every icon the reader wrote', () => {
    const subject = customIconSubject();
    const [pick] = (subject.icons?.picks ?? []).filter(({ source }) => source === 'CUSTOM');
    if (pick?.source !== 'CUSTOM' || subject.icons === undefined) throw new Error('No custom icon.');
    const looks = Array.from(
      { length: 16 },
      (_, at) => `relic ${'abcdefghijklmnop'.charAt(at)} ${'w'.repeat(180)}`,
    );
    const picks = looks.map((look, at) => ({
      ...pick,
      entry: { ...pick.entry, id: `relic-${String(at)}`, role: `Relic ${String(at)}`, look },
    }));
    const locked = 'The seal is unbroken. '.repeat(400);
    const prompt = generatePrompt(
      'ICON',
      { ...subject, icons: { ...subject.icons, picks } },
      { ...DEFAULT_OUTPUT_CONFIG, targetModel: 'IDEOGRAM', identityLock: locked },
    );
    expect(prompt.length).toBeGreaterThan(10_000);
    for (const look of looks) expect(prompt).toContain(look);
  });
});
