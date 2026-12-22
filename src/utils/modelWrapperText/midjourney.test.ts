import { describe, expect, it } from 'vitest';
import { MIDJOURNEY_VERSION, TARGET_MODELS } from '../../constants/models.ts';
import { CATEGORY_ASSEMBLY, RENDER_STYLE_SURFACE } from '../../constants/promptText/index.ts';
import { ASPECT_RATIOS } from '../../types/output.ts';
import type { AspectRatio } from '../../types/output.ts';
import { RENDER_STYLES } from '../../types/rendering.ts';
import { SUBJECT_CATEGORIES } from '../../types/subject.ts';
import { midjourneyFlags } from './midjourney.ts';
import type { MidjourneyFlagFacts } from './midjourney.ts';

/** A pixel-art character sheet that draws no frame, no lettering and no shadow, and whose reader excludes nothing. */
const SHEET: MidjourneyFlagFacts = {
  aspectRatio: 'WIDE_16_9',
  assembly: CATEGORY_ASSEMBLY.CHARACTER,
  surface: RENDER_STYLE_SURFACE.PIXEL_ART,
  frameIsAComponent: false,
  letteringIsAComponent: false,
  shadowIsDrawn: false,
  readerNegatives: [],
};

/** The entries of the `--no` flag, split on the comma so that `cast shadow` stays one entry. */
function negated(facts: Partial<MidjourneyFlagFacts> = {}): readonly string[] {
  const [, list = ''] = midjourneyFlags({ ...SHEET, ...facts }).split(' --no ');
  return list.split(', ');
}

describe('midjourneyFlags', () => {
  it('writes the whole line for a default character sheet', () => {
    expect(midjourneyFlags(SHEET)).toBe(
      '--ar 16:9 --v 9 --raw --s 50 --no assembled character, posed figure, text, labels, cast shadow, blurred edges, anti-aliased edges, smooth gradients, frame, border',
    );
  });

  it('pins V9 beside the flags that version takes, in one order', () => {
    // Asserted beside the version because that is the pairing: `--raw` and `--s` are read against this
    // version, and either half that moves alone is the defect.
    expect(MIDJOURNEY_VERSION).toBe('--v 9');
    expect(midjourneyFlags(SHEET)).toContain(` ${MIDJOURNEY_VERSION} --raw --s 50 --no `);
  });

  it('leaves out the two flags that cost more GPU time, which the description offers instead', () => {
    const flags = midjourneyFlags(SHEET);
    const description = TARGET_MODELS.find((model) => model.id === 'MIDJOURNEY')?.description ?? '';
    for (const flag of ['--thinking', '--hd']) {
      expect(flags).not.toContain(flag);
      expect(description).toContain(flag);
    }
    expect(description).toContain('3.5 minutes of GPU time');
  });

  it('carries none of the flags that do nothing here', () => {
    const flags = midjourneyFlags(SHEET);
    // `--sw` is the weight of a style reference, and does nothing without `--sref`.
    expect(flags).not.toContain('--sw');
    expect(flags).not.toContain('--sref');
    // The older spelling of raw mode.
    expect(flags).not.toContain('--style');
  });

  it('is one line, with each flag once', () => {
    const flags = midjourneyFlags({ ...SHEET, readerNegatives: ['logo', 'watermark'] });
    expect(flags).not.toContain('\n');
    for (const flag of ['--ar', '--v', '--raw', '--s', '--no']) {
      expect(
        flags.split(' ').filter((word) => word === flag),
        flag,
      ).toHaveLength(1);
    }
  });

  it.each([
    ['WIDE_16_9', '--ar 16:9'],
    ['TALL_9_16', '--ar 9:16'],
    ['ULTRAWIDE_21_9', '--ar 21:9'],
    ['SQUARE_1_1', '--ar 1:1'],
  ] as const satisfies readonly (readonly [AspectRatio, string])[])(
    'opens %s with %s',
    (aspectRatio, flag) => {
      expect(midjourneyFlags({ ...SHEET, aspectRatio }).startsWith(`${flag} ${MIDJOURNEY_VERSION} `)).toBe(
        true,
      );
    },
  );

  it('has an aspect flag in whole numbers for every format the studio offers', () => {
    for (const aspectRatio of ASPECT_RATIOS) {
      expect(midjourneyFlags({ ...SHEET, aspectRatio }), aspectRatio).toMatch(/^--ar \d+:\d+ /);
    }
  });

  it('orders the list: the assembled whole, text, the shadow, the surface, the frame, the reader’s own', () => {
    const entries = negated({
      assembly: { ...SHEET.assembly, negatives: ['whole one', 'whole two'] },
      surface: { ...SHEET.surface, negatives: ['surface one', 'surface two'] },
      readerNegatives: ['reader one', 'reader two'],
    });
    expect(entries).toEqual([
      'whole one',
      'whole two',
      'text',
      'labels',
      'cast shadow',
      'surface one',
      'surface two',
      'frame',
      'border',
      'reader one',
      'reader two',
    ]);
  });

  it('lists an entry once, where the list that names it first puts it', () => {
    const entries = negated({ readerNegatives: ['watermark', 'text', 'frame', 'posed figure', 'watermark'] });
    expect(new Set(entries).size).toBe(entries.length);
    expect(entries.slice(-1)).toEqual(['watermark']);
    expect(entries.indexOf('text')).toBe(2);
    expect(entries.indexOf('posed figure')).toBe(1);
  });

  it('leaves text and labels out where characters are the components, and only there', () => {
    expect(negated()).toEqual(expect.arrayContaining(['text', 'labels']));
    const lettered = negated({ letteringIsAComponent: true });
    expect(lettered).not.toContain('text');
    expect(lettered).not.toContain('labels');
    expect(lettered).toEqual(negated().filter((entry) => entry !== 'text' && entry !== 'labels'));
  });

  it('leaves frame and border out where a frame is a component, and only there', () => {
    expect(negated()).toEqual(expect.arrayContaining(['frame', 'border']));
    const framed = negated({ frameIsAComponent: true });
    expect(framed).not.toContain('frame');
    expect(framed).not.toContain('border');
    expect(framed).toEqual(negated().filter((entry) => entry !== 'frame' && entry !== 'border'));
  });

  it('leaves the cast shadow out where the sheet asks for a shadow, and only there', () => {
    expect(negated()).toContain('cast shadow');
    const lit = negated({ shadowIsDrawn: true });
    expect(lit.filter((entry) => entry.includes('shadow'))).toEqual([]);
    expect(lit).toEqual(negated().filter((entry) => entry !== 'cast shadow'));
  });

  it('never names the background, a bare shadow or a gradient, for any category in any style', () => {
    // The sheet is keyed on its background colour, and a sheet that loses the key cannot be cut apart.
    // Matched inside each entry, because the flag may be read a word at a time.
    for (const category of SUBJECT_CATEGORIES) {
      for (const renderStyle of RENDER_STYLES) {
        for (const toggle of [false, true]) {
          const entries = negated({
            assembly: CATEGORY_ASSEMBLY[category],
            surface: RENDER_STYLE_SURFACE[renderStyle],
            frameIsAComponent: toggle,
            letteringIsAComponent: toggle,
            shadowIsDrawn: toggle,
          });
          const where = `${category} / ${renderStyle} / ${String(toggle)}`;
          expect(entries.length, where).toBeGreaterThan(0);
          expect(entries, where).not.toContain('');
          expect(entries, where).not.toContain('shadow');
          expect(entries, where).not.toContain('gradient');
          for (const entry of entries) expect(entry, `${where} / ${entry}`).not.toMatch(/background/i);
        }
      }
    }
  });

  it('states every surface term the style permits and none another style’s', () => {
    const every = [...new Set(RENDER_STYLES.flatMap((style) => RENDER_STYLE_SURFACE[style].negatives))];
    for (const renderStyle of RENDER_STYLES) {
      const permitted = RENDER_STYLE_SURFACE[renderStyle].negatives;
      const entries = negated({ surface: RENDER_STYLE_SURFACE[renderStyle] });
      for (const term of permitted) expect(entries, `${renderStyle} / ${term}`).toContain(term);
      for (const term of every.filter((candidate) => !permitted.includes(candidate))) {
        expect(entries, `${renderStyle} / ${term}`).not.toContain(term);
      }
    }
  });
});
