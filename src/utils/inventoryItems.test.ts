import { describe, expect, it } from 'vitest';
import { CATEGORY_DIRECTION_SETS } from '../constants/categoryDirectionSets.ts';
import { defaultSubjectFor } from '../constants/categories/index.ts';
import { DEFAULT_OUTPUT_CONFIG } from '../constants/output/index.ts';
import { modesFor, sheetSeriesFor } from '../constants/sheetPlans/index.ts';
import { LIBRARY_CONFIGURATIONS } from '../test/libraryConfigurations.ts';
import type { ComponentEntry, SheetPlan } from '../types/components.ts';
import type { DirectionSet } from '../types/rendering.ts';
import { SUBJECT_CATEGORIES } from '../types/subject.ts';
import { componentBreakdownFor } from './componentSet.ts';
import { componentSlots } from './componentSlots.ts';
import { inventoryItems } from './inventoryItems.ts';
import { sheetFacts } from './promptFacts.ts';

const EXTRA_ANATOMY = 'Demon Horn ×2, Tail ×1, 尻尾 ×2';

/** Every category, mode, direction set and sheet, each with pieces the reader added. */
const SHEETS = SUBJECT_CATEGORIES.flatMap((category) => {
  const subject = { ...defaultSubjectFor(category), additional_anatomy: EXTRA_ANATOMY };
  return modesFor(category, subject).flatMap((directionalMode) =>
    (CATEGORY_DIRECTION_SETS[category] as readonly DirectionSet[]).flatMap((directions) =>
      sheetSeriesFor(category, subject, directionalMode, directions).map((plan, sheetIndex) => ({
        name: `${category} / ${directionalMode} / ${directions} / ${plan.name}`,
        category,
        subject,
        output: { ...DEFAULT_OUTPUT_CONFIG, directionalMode, directions, sheetIndex },
      })),
    ),
  );
});

const LIBRARY = LIBRARY_CONFIGURATIONS.map((configuration) => ({
  ...configuration,
  output: { ...configuration.output, targetModel: DEFAULT_OUTPUT_CONFIG.targetModel },
}));

describe('the inventory as data', () => {
  it.each([...SHEETS, ...LIBRARY])(
    'expands to the components the prompt counts and the manifest names: $name',
    ({ category, subject, output }) => {
      const facts = sheetFacts(category, subject, output);
      const items = inventoryItems(facts);

      expect(items.reduce((total, item) => total + item.count, 0)).toBe(facts.componentCount);
      for (const item of items) {
        expect(item.slots).toHaveLength(item.count);
        expect(item.slotFacings).toHaveLength(item.count);
        expect(item.label).not.toBe('');
      }
      const slots = items.flatMap((item) => item.slots);
      expect(new Set(slots).size).toBe(slots.length);
      for (const slot of slots) expect(slot).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(slots).toStrictEqual(
        componentSlots(
          category,
          subject,
          facts.mode,
          output.directions,
          output.sheetIndex,
          facts.anatomy,
          output.rigContract,
        ),
      );
    },
  );

  it.each(SHEETS)('lists section 4’s lines in section 4’s order: $name', ({ category, subject, output }) => {
    const facts = sheetFacts(category, subject, output);
    const inventory = componentBreakdownFor(
      category,
      facts.plan,
      facts.componentCount,
      facts.anatomyFacings,
      facts.anatomy,
      (text) => text,
    );
    const bullets = inventory.split('\n').filter((line) => line.startsWith('- '));
    expect(inventoryItems(facts).map(({ description }) => `- ${description}.`)).toStrictEqual(bullets);
  });
});

describe('whose words a line is in', () => {
  const EXTRA = 'Corner Tick [SEC:NOPE]';

  /** The lines of one sheet that the app did not write. */
  function readersOwn(category: 'CHARACTER' | 'ICON', sheetIndex: number): readonly string[] {
    const subject = { ...defaultSubjectFor(category), additional_anatomy: EXTRA };
    const facts = sheetFacts(category, subject, { ...DEFAULT_OUTPUT_CONFIG, sheetIndex });
    return inventoryItems(facts).flatMap((item) => (item.authored ? [] : [item.description]));
  }

  it('is the reader’s for a piece appended after the plan', () => {
    expect(readersOwn('CHARACTER', 0)).toStrictEqual([
      `${EXTRA} ×1: front, front-three-quarter, right side, back-three-quarter, back`,
    ]);
  });

  it('is the reader’s for a piece the overlay sheets list among their own entries', () => {
    const { mode } = sheetFacts('ICON', defaultSubjectFor('ICON'), DEFAULT_OUTPUT_CONFIG);
    const subject = { ...defaultSubjectFor('ICON'), additional_anatomy: EXTRA };
    const last = sheetSeriesFor('ICON', subject, mode, DEFAULT_OUTPUT_CONFIG.directions).length - 1;
    expect(readersOwn('ICON', last)).toStrictEqual([`${EXTRA} ×1`]);
  });
});

describe('the facing of each component', () => {
  /** A plan of one entry, on whichever sheet the facings make it. */
  function planOf(entry: ComponentEntry, facings: SheetPlan['facings']): SheetPlan {
    const { plan } = sheetFacts('CHARACTER', defaultSubjectFor('CHARACTER'), DEFAULT_OUTPUT_CONFIG);
    return { ...plan, facings, groups: [{ heading: 'Parts', entries: [entry] }] } as SheetPlan;
  }

  const ENTRY: ComponentEntry = { label: 'arm', text: 'Arm', count: 2, kind: 'anatomy' };

  it('is the sheet’s own facing on a sheet of views', () => {
    const facts = sheetFacts('CHARACTER', defaultSubjectFor('CHARACTER'), {
      ...DEFAULT_OUTPUT_CONFIG,
      directionalMode: 'CORE_DIRECTIONAL_VARIANTS',
      directions: 'FOUR_CARDINAL',
      sheetIndex: 0,
    });
    const [heads] = inventoryItems(facts);
    expect(heads).toMatchObject({
      label: 'heads',
      kind: 'anatomy',
      slots: ['heads-south', 'heads-west', 'heads-north', 'heads-east'],
      slotFacings: ['south', 'west', 'north', 'east'],
      facings: ['south', 'west', 'north', 'east'],
    });
  });

  it('is absent where a line names its own parts, even on a sheet of views', () => {
    const plan = planOf({ ...ENTRY, parts: ['upper-arm', 'lower-arm'] }, ['south', 'north']);
    expect(inventoryItems({ plan, anatomy: [], anatomyFacings: null })).toStrictEqual([
      {
        label: 'arm',
        description: 'Arm',
        authored: true,
        ownLook: false,
        parts: ['upper-arm', 'lower-arm'],
        count: 2,
        slots: ['upper-arm', 'lower-arm'],
        slotFacings: [null, null],
        kind: 'anatomy',
        group: 'Parts',
        facings: ['south', 'north'],
      },
    ]);
  });

  it('is absent on a run sheet and on copies that do not match the facings', () => {
    const run = inventoryItems({ plan: planOf(ENTRY, 'run'), anatomy: [], anatomyFacings: null });
    const uneven = inventoryItems({
      plan: planOf(ENTRY, ['south', 'west', 'north']),
      anatomy: [],
      anatomyFacings: null,
    });
    for (const [item] of [run, uneven]) {
      expect(item).toMatchObject({ slots: ['arm-1', 'arm-2'], slotFacings: [null, null] });
    }
  });

  it('is the outer axis of the reader’s repeated pieces, which come last', () => {
    const items = inventoryItems({
      plan: planOf(ENTRY, ['south', 'right side']),
      anatomy: [
        { name: 'Demon Horn', count: 2 },
        { name: '尻尾', count: 1 },
      ],
      anatomyFacings: ['south', 'right side'],
    });
    expect(items.slice(1)).toStrictEqual([
      {
        label: 'demon-horn',
        description: 'Demon Horn ×2: south, right side',
        authored: false,
        ownLook: false,
        parts: [],
        count: 4,
        slots: [
          'demon-horn-1-south',
          'demon-horn-2-south',
          'demon-horn-1-right-side',
          'demon-horn-2-right-side',
        ],
        slotFacings: ['south', 'south', 'right side', 'right side'],
        kind: null,
        group: null,
        facings: ['south', 'right side'],
      },
      {
        label: 'component-7',
        description: '尻尾 ×1: south, right side',
        authored: false,
        ownLook: false,
        parts: [],
        count: 2,
        slots: ['component-7', 'component-8'],
        slotFacings: ['south', 'right side'],
        kind: null,
        group: null,
        facings: ['south', 'right side'],
      },
    ]);
  });
});
