import { describe, expect, it } from 'vitest';
import { defaultSubjectFor } from '../../constants/categories/index.ts';
import { DEFAULT_OUTPUT_CONFIG } from '../../constants/output/index.ts';
import type { PaletteId } from '../../types/palette.ts';
import { sheetFacts } from '../promptFacts.ts';
import { briefPalette, LEAN_PALETTE_COLOURS } from './briefPalette.ts';

/** The palette sentence of a character sheet that pins `palette`, at the full length or the lean one. */
function sentence(palette: PaletteId, lean: boolean): string {
  const facts = sheetFacts('CHARACTER', defaultSubjectFor('CHARACTER'), {
    ...DEFAULT_OUTPUT_CONFIG,
    palette,
  });
  return briefPalette(facts, lean);
}

/** The colours a sentence names, which are the hex values after its colon. */
const namedIn = (text: string): readonly string[] => text.split(': ')[1]?.match(/#[0-9A-F]{6}/g) ?? [];

describe('briefPalette', () => {
  it('says nothing where the sheet pins no palette', () => {
    expect(sentence('FREE', false)).toBe('');
    expect(sentence('FREE', true)).toBe('');
  });

  it('names a palette of exactly sixteen colours whole at both lengths', () => {
    const full = sentence('PICO_8', false);
    expect(full).toMatch(/^Every component is drawn only in the 16 colours of PICO-8: #000000 /);
    expect(namedIn(full)).toHaveLength(LEAN_PALETTE_COLOURS);
    expect(sentence('PICO_8', true)).toBe(full);
    expect(full).not.toContain('among them');
  });

  it('names a shorter palette whole at both lengths', () => {
    const full = sentence('GAME_BOY_DMG', false);
    expect(namedIn(full)).toEqual(['#0F380F', '#306230', '#8BAC0F', '#9BBC0F']);
    expect(sentence('GAME_BOY_DMG', true)).toBe(full);
  });

  it('names sixteen of a longer palette at the lean length, and says that they are a part', () => {
    const full = sentence('NES', false);
    const lean = sentence('NES', true);
    const every = namedIn(full);

    expect(every).toHaveLength(53);
    expect(full).not.toContain('among them');
    expect(lean).toContain(': among them #');
    expect(namedIn(lean)).toHaveLength(LEAN_PALETTE_COLOURS);
    // It still gives the size of the whole palette, so the part is never read as all of it.
    expect(lean).toContain('the 53 colours of the Nintendo Entertainment System');
    // An even spread from the first: no colour twice, each one the palette's, in the palette's order.
    expect(new Set(namedIn(lean)).size).toBe(LEAN_PALETTE_COLOURS);
    expect(namedIn(lean)[0]).toBe(every[0]);
    expect(namedIn(lean).map((colour) => every.indexOf(colour))).toEqual(
      Array.from({ length: LEAN_PALETTE_COLOURS }, (_, at) =>
        Math.floor((at * every.length) / LEAN_PALETTE_COLOURS),
      ),
    );
  });

  it('keeps the limits of a palette at both lengths', () => {
    const limits = 'with at most 25 colours on the whole sheet and at most 3 colours in any one component';
    expect(sentence('NES', false)).toContain(limits);
    expect(sentence('NES', true)).toContain(limits);
    expect(sentence('COMMODORE_64', true)).toContain(', with at most 3 colours in any one component: #');
  });

  it.each([
    ['MASTER_SYSTEM', 4, 'the Sega Master System'],
    ['MEGA_DRIVE', 8, 'the Sega Mega Drive'],
    ['AMIGA_OCS', 16, 'the Amiga (OCS)'],
    ['SNES', 32, 'the Super Nintendo'],
    ['VGA_256', 64, 'VGA in its 256-colour mode'],
  ] as const)('states %s by its %i levels a channel, and lists no colour', (palette, levels, name) => {
    for (const lean of [false, true]) {
      const text = sentence(palette, lean);
      expect(text).toContain(
        `Every colour is one ${name} can show, at ${String(levels)} levels each of red, green and blue`,
      );
      expect(text).not.toMatch(/#[0-9A-F]{6}/);
      expect(text).not.toContain('among them');
    }
  });

  it('writes a limit of one colour in the singular', () => {
    // The Atari 2600 gives a component one colour, and the sentence is read by a person too.
    const text = sentence('ATARI_2600_NTSC', false);
    expect(text).toContain('at most 1 colour in any one component');
    expect(text).not.toContain('1 colours');
  });
});
