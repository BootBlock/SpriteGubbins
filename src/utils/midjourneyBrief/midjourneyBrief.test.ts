import { describe, expect, it } from 'vitest';
import { DEFAULT_OUTPUT_CONFIG } from '../../constants/output/index.ts';
import { ICON_SET_PRESETS } from '../../constants/presets/iconSets.ts';
import { customIconSubject, FAMILY, RELIC, SALUTE, SPELL, TOGGLE } from '../../test/customIcons.ts';
import { briefParts } from '../../test/briefParts.ts';
import type { OutputConfig } from '../../types/output.ts';
import { componentTally } from '../componentTally.ts';
import { inventoryItems } from '../inventoryItems.ts';
import { sheetFacts } from '../promptFacts.ts';
import { BRIEF_DETAILS } from './briefDetail.ts';
import { midjourneyBrief } from './midjourneyBrief.ts';

/**
 * The lengths one sheet is written at, walked by asking for less each time.
 *
 * The fixture is a shipped set of sixteen icons whose entries each carry a depiction of several
 * clauses and a note, so every step has something of its own to cut. `midjourneyBrief` is called
 * directly, because `generatePrompt` only ever asks for the one limit the target declares.
 */
const PRESET = ICON_SET_PRESETS.find((preset) => preset.id === 'cyberpunk-spellbook-combat-abilities');
if (PRESET === undefined) throw new Error('The cyberpunk spellbook icon set is the fixture.');

const SUBJECT = PRESET.subject;
const OUTPUT: OutputConfig = {
  ...DEFAULT_OUTPUT_CONFIG,
  ...PRESET.output,
  targetModel: 'MIDJOURNEY',
  sheetIndex: 0,
};
const FACTS = sheetFacts('ICON', SUBJECT, OUTPUT);
const ITEMS = inventoryItems(FACTS);

const briefWithin = (limit: number): string => midjourneyBrief('ICON', SUBJECT, OUTPUT, FACTS, limit);

/** Each length the sheet is written at, longest first: every next one is asked to be one character shorter. */
function steps(): readonly string[] {
  const written = [briefWithin(Number.POSITIVE_INFINITY)];
  for (;;) {
    const last = written.at(-1) ?? '';
    const next = briefWithin(last.length - 1);
    if (next.length >= last.length) return written;
    written.push(next);
  }
}

describe('midjourneyBrief, written to a limit', () => {
  const STEPS = steps();

  it('has a fixture with sixteen components, each on a line of its own', () => {
    expect(FACTS.componentCount).toBe(16);
    expect(ITEMS).toHaveLength(16);
  });

  it('writes the sheet at one length for each entry of the ladder, each shorter than the last', () => {
    expect(STEPS).toHaveLength(BRIEF_DETAILS.length);
    const lengths = STEPS.map((step) => step.length);
    expect(lengths).toEqual([...lengths].sort((a, b) => b - a));
    expect(new Set(lengths).size).toBe(lengths.length);
  });

  it('takes the longest length that fits, and never a shorter one', () => {
    for (const step of STEPS) {
      expect(briefWithin(step.length)).toBe(step);
      expect(briefWithin(step.length + 1)).toBe(step);
    }
  });

  it('keeps every component and the exact count at every length', () => {
    for (const [at, step] of STEPS.entries()) {
      const { lines, flags } = briefParts(step);
      expect(lines, `step ${String(at)}`).toHaveLength(ITEMS.length);
      expect(step, `step ${String(at)}`).toContain(`exactly ${componentTally(FACTS.componentCount)}`);
      expect(step, `step ${String(at)}`).toContain(
        `The ${componentTally(FACTS.componentCount)}, from left to right`,
      );
      expect(flags, `step ${String(at)}`).toMatch(/^--ar /);
    }
  });

  it('never writes two components on one line, at any length', () => {
    for (const [at, step] of STEPS.entries()) {
      const { lines } = briefParts(step);
      expect(new Set(lines).size, `step ${String(at)}:\n${lines.join('\n')}`).toBe(lines.length);
    }
  });

  it('keeps the name of every component from the longest length to the shortest', () => {
    const names = briefParts(STEPS.at(-1) ?? '').lines;
    for (const [at, step] of STEPS.entries()) {
      const { lines } = briefParts(step);
      for (const [row, name] of names.entries()) {
        expect(lines[row]?.startsWith(name), `step ${String(at)}, line ${String(row)}`).toBe(true);
      }
    }
  });

  it('returns the shortest length, and never nothing, for a limit below it', () => {
    const shortest = STEPS.at(-1) ?? '';
    expect(shortest).not.toBe('');
    for (const limit of [shortest.length - 1, 100, 1, 0, -1]) {
      expect(briefWithin(limit), String(limit)).toBe(shortest);
    }
  });

  it('never cuts the words the reader typed, at any length', () => {
    const lock = 'The visor is cracked from its upper left corner to its lower right corner';
    const typed = { ...OUTPUT, identityLock: lock };
    const facts = sheetFacts('ICON', SUBJECT, typed);
    for (const limit of [Number.POSITIVE_INFINITY, 0]) {
      const brief = midjourneyBrief('ICON', SUBJECT, typed, facts, limit);
      expect(brief, String(limit)).toContain(`It matches an earlier sheet of the same subject: ${lock}`);
      for (const key of ['primary_colours', 'accent_colours', 'materials'] as const) {
        expect(brief, `${String(limit)} / ${key}`).toContain(SUBJECT[key]);
      }
    }
  });

  it('never cuts the look of an icon the reader wrote, at any length', () => {
    const subject = customIconSubject();
    const facts = sheetFacts('ICON', subject, OUTPUT);
    for (const limit of [Number.POSITIVE_INFINITY, 0]) {
      const { lines } = briefParts(midjourneyBrief('ICON', subject, OUTPUT, facts, limit));
      expect(lines, String(limit)).toContain(`${RELIC.role}: ${RELIC.look}`);
      for (const { look, variants = [] } of [SPELL, TOGGLE, FAMILY, SALUTE]) {
        const line = lines.find((text) => text.includes(look)) ?? '';
        expect(line, `${String(limit)} / ${look}`).not.toBe('');
        for (const variant of variants) expect(line).toContain(variant.look ?? variant.name);
      }
    }
  });
});
