import { describe, expect, it } from 'vitest';
import { defaultSubjectFor } from '../../constants/categories/index.ts';
import { DEFAULT_OUTPUT_CONFIG } from '../../constants/output/index.ts';
import { briefFor, briefParts } from '../../test/briefParts.ts';
import { RENDER_STYLES } from '../../types/rendering.ts';
import { SUBJECT_CATEGORIES } from '../../types/subject.ts';
import { readerExclusions } from './readerExclusions.ts';

describe('readerExclusions', () => {
  it('sends a plain thing to the negatives, in lower case and without its “No”', () => {
    expect(readerExclusions('No Watermarks', '', [])).toEqual({ negatives: ['watermarks'], stated: [] });
    expect(readerExclusions('speech bubble', '', [])).toEqual({ negatives: ['speech bubble'], stated: [] });
    expect(readerExclusions('No logos.', '', [])).toEqual({ negatives: ['logos'], stated: [] });
  });

  it('splits “No x, no y; without z” into three things', () => {
    expect(readerExclusions('No frames, no borders; without captions', '', [])).toEqual({
      negatives: ['frames', 'borders', 'captions'],
      stated: [],
    });
  });

  it.each(['No capes, and no quivers', 'No capes and no quivers', 'Avoid capes, avoid quivers'])(
    'splits “%s” into two bans, neither with its “no” still on',
    (exclusions) => {
      expect(readerExclusions(exclusions, '', [])).toEqual({ negatives: ['capes', 'quivers'], stated: [] });
    },
  );

  it('splits a list inside one ban at its commas and at “and” and “or”', () => {
    expect(readerExclusions('No driver, pilot or crew', '', []).negatives).toEqual([
      'driver',
      'pilot',
      'crew',
    ]);
    expect(readerExclusions('Never smoke and sparks', '', []).negatives).toEqual(['smoke', 'sparks']);
    expect(readerExclusions('Avoid rust, dents, and scratches', '', []).negatives).toEqual([
      'rust',
      'dents',
      'scratches',
    ]);
  });

  it('states a clause that places one thing against another, whole and in the reader’s words', () => {
    expect(readerExclusions('No Weapon in frame', '', [])).toEqual({
      negatives: [],
      stated: ['Weapon in frame'],
    });
    // The whole clause, and not the things in it one at a time: a part of it would be another ban.
    expect(readerExclusions('No character, hand or weapon behind the glow', '', [])).toEqual({
      negatives: [],
      stated: ['character, hand or weapon behind the glow'],
    });
    expect(readerExclusions('No logo; no hat on the head', '', [])).toEqual({
      negatives: ['logo'],
      stated: ['hat on the head'],
    });
  });

  it('states a thing of more than three words, which no entry can hold as one thing', () => {
    expect(readerExclusions('No tiny glowing rune stones', '', [])).toEqual({
      negatives: [],
      stated: ['tiny glowing rune stones'],
    });
    expect(readerExclusions('No glowing rune stones', '', []).negatives).toEqual(['glowing rune stones']);
  });

  it('states a thing that holds anything but plain words', () => {
    expect(readerExclusions('No 3D text', '', []).stated).toEqual(['3D text']);
    expect(readerExclusions('No UI (any)', '', []).stated).toEqual(['UI (any)']);
  });

  it('states a thing one of whose words the body of the brief asks for', () => {
    const body = 'A round flask of red potion, stoppered with cork.';
    expect(readerExclusions('No cork, no labels', body, [])).toEqual({
      negatives: ['labels'],
      stated: ['cork'],
    });
    // One shared word is enough, because the flag may be read a word at a time.
    expect(readerExclusions('No red glow', body, [])).toEqual({ negatives: [], stated: ['red glow'] });
    expect(readerExclusions('No RED glow', body, []).stated).toEqual(['RED glow']);
  });

  it('states a thing one of whose words is reserved', () => {
    expect(readerExclusions('No shadow, no logo', '', ['shadow'])).toEqual({
      negatives: ['logo'],
      stated: ['shadow'],
    });
    expect(readerExclusions('No gradient background', '', ['background']).stated).toEqual([
      'gradient background',
    ]);
  });

  it.each([
    ['shadows', 'shadow'],
    ['shadow', 'shadows'],
    ['batteries', 'battery'],
    ['battery', 'batteries'],
    ['torches', 'torch'],
    ['boxes', 'box'],
  ])('compares “%s” with “%s” as one word, in the body and in the reserved words', (excluded, wanted) => {
    expect(readerExclusions(`No ${excluded}`, '', [wanted]), 'reserved').toEqual({
      negatives: [],
      stated: [excluded],
    });
    expect(readerExclusions(`No ${excluded}`, `It carries one ${wanted}.`, []), 'body').toEqual({
      negatives: [],
      stated: [excluded],
    });
  });

  it('does not take a word for another that only starts the same', () => {
    expect(readerExclusions('No glass', 'A ring of gas.', []).negatives).toEqual(['glass']);
    expect(readerExclusions('No capes', 'A cap of brass.', []).negatives).toEqual(['capes']);
  });

  it('gives two empty lists for an empty field', () => {
    for (const empty of ['', '   ', ';', ' ; ; ']) {
      expect(readerExclusions(empty, 'any body', ['background']), JSON.stringify(empty)).toEqual({
        negatives: [],
        stated: [],
      });
    }
  });

  it('takes a field that holds only the word that opens a ban as empty', () => {
    // What the field holds while the reader types “No logo”. The word names nothing to avoid.
    for (const opening of ['No', 'no ', 'Without', 'No logo; no']) {
      expect(readerExclusions(opening, '', []).negatives, opening).not.toContain(
        opening.trim().toLowerCase(),
      );
      expect(readerExclusions(opening, '', []).negatives, opening).not.toContain('no');
    }
  });
});

describe('the reader’s exclusions in a compiled brief', () => {
  const EXCLUSIONS =
    'No background, no scene backgrounds, no gradient background; no logo, no hat on the head';

  it.each(SUBJECT_CATEGORIES)('never puts the background after --no on a %s sheet', (category) => {
    for (const renderStyle of RENDER_STYLES) {
      const brief = briefFor(
        category,
        { ...defaultSubjectFor(category), exclusions: EXCLUSIONS },
        { ...DEFAULT_OUTPUT_CONFIG, renderStyle },
      );
      const { flags, negatives, paragraphs } = briefParts(brief);

      expect(flags, renderStyle).not.toMatch(/background/i);
      // The three bans are still made, in the sentence that states what the flag cannot.
      const stated = paragraphs.find((paragraph) => paragraph.startsWith('Absent from the whole sheet: '));
      expect(stated, renderStyle).toContain('background; scene backgrounds; gradient background');
      expect(stated, renderStyle).toContain('hat on the head');
      // And the plain thing went to the flag, last, so the sorting is not one that states everything.
      expect(negatives.at(-1), renderStyle).toBe('logo');
    }
  });

  it('writes no sentence of exclusions where every one went to the flag', () => {
    const brief = briefFor(
      'CHARACTER',
      { ...defaultSubjectFor('CHARACTER'), exclusions: 'No logo, no watermark' },
      DEFAULT_OUTPUT_CONFIG,
    );
    expect(brief).not.toContain('Absent from the whole sheet');
    expect(briefParts(brief).negatives.slice(-2)).toEqual(['logo', 'watermark']);
  });

  it('states a thing the sheet’s own list names, and keeps it out of the flag', () => {
    // The default character sheet lists heads, so a ban on a head may not reach a flag read by the word.
    const brief = briefFor(
      'CHARACTER',
      { ...defaultSubjectFor('CHARACTER'), exclusions: 'No second head, no logo' },
      DEFAULT_OUTPUT_CONFIG,
    );
    expect(brief).toContain('Absent from the whole sheet: second head.');
    expect(briefParts(brief).negatives).not.toContain('second head');
  });
});
