import { describe, expect, it } from 'vitest';
import { NO_ADDITIONAL_ANATOMY } from '../constants/anatomy.ts';
import { CATEGORY_OPTIONS, defaultSubjectFor, fieldLabelFor } from '../constants/categories/index.ts';
import { DEFAULT_OUTPUT_CONFIG } from '../constants/output/index.ts';
import { directionalModeChoices } from '../constants/output/index.ts';
import {
  DEFAULT_MODE_FOR,
  modePlansOf,
  modesFor,
  plansFor,
  resolveMode,
  sheetSeriesFor,
  supportsMode,
} from '../constants/sheetPlans/index.ts';
import { CATEGORY_DIRECTION_SETS } from '../constants/categoryDirectionSets.ts';
import {
  CATEGORY_AUDIT_TEXT,
  CATEGORY_EXCLUSION_TEXT,
  CATEGORY_GUARD_TEXT,
  DIRECTION_LISTS,
  OBJECT_YAW,
} from '../constants/promptText/index.ts';
import { everySeriesOf, everySheetOf, planProseFor, sheetsProseFor } from '../test/categoryProse.ts';
import { sectionOf } from '../test/promptSections.ts';
import { assemblyBaseCases } from '../test/assemblyBaseCases.ts';
import { assemblyBaseSubjectsOf, standardSubjectOf } from '../test/assemblyBaseSubjects.ts';
import { decliningEverything, standardSubject } from '../test/sheetSubject.ts';
import { sweepSubjectsOf } from '../test/sweepSubjectsOf.ts';
import { iconCatalogueSubjects } from '../test/iconCatalogueSubjects.ts';
import { ICON_GRID_COLUMNS, ICONS_PER_SHEET } from '../constants/iconCatalogue/iconSheetLimits.ts';
import { DIRECTIONAL_MODES } from '../types/output.ts';
import type { DirectionalMode } from '../types/output.ts';
import type { ComponentEntry, ComponentGroup, SheetPlan } from '../types/components.ts';
import type { DirectionSet } from '../types/rendering.ts';
import { SUBJECT_CATEGORIES } from '../types/subject.ts';
import type { SubjectCategory, SubjectDefinition } from '../types/subject.ts';
import { formatAnatomyComponent, parseAdditionalAnatomy } from './additionalAnatomy.ts';
import { componentCountFor } from './componentSet.ts';
import { drawsAdditionalAnatomy } from './drawsAdditionalAnatomy.ts';
import { planSlots } from './componentSlots.ts';
import { componentTally } from './componentTally.ts';
import { generatePrompt } from './promptCompiler.ts';
import { planMirrorsPieces } from './planMirroring.ts';
import { planAsDrawn, planDraws, planDrawsIn } from './sheetPlanAbsence.ts';
import { categoryPermits, PERMITTED_KINDS, validateAllSheetPlans } from './sheetPlanValidation.ts';

/**
 * The category-contamination regression suite.
 *
 * The defect: the component inventory was `Record<DirectionalMode, string>` — keyed on the sheet
 * mode alone, with no reference to the subject's category — so the two axes were free to combine
 * into nonsense. A CHARACTER on `TILESET_MODULAR` was handed sixteen floor and wall tiles, told to
 * assemble them into "a continuous floor field, a straight wall run", and separately told in
 * section 8 that floor tiles were forbidden. The generator followed the inventory and drew walls.
 *
 * Less visibly but more often: the *default* mode is a humanoid one, so OBJECT, ITEM and BUILDING
 * were each asking for a pelvis and two legs without anyone selecting anything unusual.
 *
 * What these tests pin is the property, not the example — no category may ever emit another's
 * vocabulary, whatever it is paired with.
 */

/**
 * Vocabulary that belongs only to a sheet whose components *are* the environment.
 *
 * Renamed from `TILE_VOCABULARY` because tiling stopped being the distinguishing property the moment
 * a second category took `TILESET_MODULAR`: a nine-slice frame's edges repeat and butt against
 * copies of themselves exactly as a floor field's do. Floors, walls and terrain are what remain
 * foreign to every category but one.
 *
 * **Every alternative is a string BUILDING's own plan writes**, which is what keeps the net a test
 * for *borrowed prose* rather than a ban on a topic — "every tile is seamless" stays for that
 * reason, even though a nine-slice could legitimately have said it, because a plan that reaches for
 * BUILDING's exact sentence is far likelier to have been copied from it than to have arrived there
 * independently. `INTERFACE_NINE_SLICE` states the same requirement in its own words.
 */
const ENVIRONMENT_VOCABULARY =
  /floor ×|wall top|wall face|floor edge trim|every tile is seamless|continuous floor field|straight wall run/i;

/**
 * The categories whose own section 8 bans an environment — every one but the category that *is* one.
 *
 * Derived from the exclusion text rather than from `PERMITTED_KINDS`, and that is the fix rather
 * than the tidy-up. The kinds gate answered "may this category contain a tile at all", which
 * distinguished BUILDING from the five categories that draw no tiles and would have quietly stopped
 * asking anything of INTERFACE the moment it gained a nine-slice. The property actually worth
 * asserting is narrower and does not care how many categories tile: **a category that forbids an
 * environment in section 8 must not require one in section 4**, which is the §4-requires/§8-forbids
 * contradiction the per-category text in `promptText/exclusions.ts` exists to remove.
 *
 * The probe is the word `environments` rather than `floor tiles`, which most of them happen to name
 * and VEHICLE does not — it bans "ground planes, road or runway surfaces" instead, and would
 * have been exempted by an accident of wording.
 */
const BANS_AN_ENVIRONMENT = SUBJECT_CATEGORIES.filter((category) =>
  everySheetOf(category).some((plan) => /environments/i.test(CATEGORY_EXCLUSION_TEXT[category](plan))),
);

/** Vocabulary that belongs only to a humanoid or creature articulation sheet. */
const LIMB_VOCABULARY = /upper arms?:|lower arms?:|left leg|right leg|pelvis|hindquarters|forelimb/i;

/**
 * Every sheet that actually exists — each pairing, walked down to the individual sheets of its
 * series.
 *
 * A pairing is no longer one prompt: a character's five-view directional core arrives as a core
 * sheet and an articulation sheet, and each has its own inventory to be contaminated. Checking the
 * first alone would have left the second unwatched by every assertion below.
 *
 * **And every assembly base a category declares is walked, with the subject that selects it** (issue
 * #283). A rigid object's views are sheets of their own, as contaminable as any other, and a sweep
 * over the standard plans alone would never compile one.
 */
const SHEETS: readonly {
  category: SubjectCategory;
  subject: SubjectDefinition;
  mode: DirectionalMode;
  directions: DirectionSet;
  sheetIndex: number;
  sheet: string;
}[] = SUBJECT_CATEGORIES.flatMap((category) =>
  assemblyBaseSubjectsOf(category).flatMap((subject) =>
    modesFor(category, subject).flatMap((mode) =>
      CATEGORY_DIRECTION_SETS[category].flatMap((directions) =>
        sheetSeriesFor(category, subject, mode, directions).map((plan, sheetIndex) => ({
          category,
          subject,
          mode,
          directions,
          sheetIndex,
          sheet: plan.name,
        })),
      ),
    ),
  ),
);

/**
 * The same sweep as {@link SHEETS}, carrying the plan itself.
 *
 * `SHEETS` deliberately holds the sheet's *name*, because that is what its `it.each` titles read and
 * what a failure has to name; the checks on a plan's own declarations need the object. Both are one
 * walk of the same three axes rather than two, so a pairing that grows a sheet arrives in each.
 */
const EVERY_SERIES: readonly {
  category: SubjectCategory;
  subject: SubjectDefinition;
  mode: DirectionalMode;
  directions: DirectionSet;
}[] = SUBJECT_CATEGORIES.flatMap((category) =>
  assemblyBaseSubjectsOf(category).flatMap((subject) =>
    modesFor(category, subject).flatMap((mode) =>
      CATEGORY_DIRECTION_SETS[category].map((directions) => ({ category, subject, mode, directions })),
    ),
  ),
);

const EVERY_PLAN: readonly {
  category: SubjectCategory;
  mode: DirectionalMode;
  directions: DirectionSet;
  sheet: string;
  plan: SheetPlan;
}[] = SUBJECT_CATEGORIES.flatMap((category) =>
  assemblyBaseSubjectsOf(category).flatMap((subject) =>
    modesFor(category, subject).flatMap((mode) =>
      CATEGORY_DIRECTION_SETS[category].flatMap((directions) =>
        sheetSeriesFor(category, subject, mode, directions).map((plan) => ({
          category,
          mode,
          directions,
          sheet: plan.name,
          plan,
        })),
      ),
    ),
  ),
);

/**
 * A prompt for one sheet, compiled from `base` — the category's default subject unless a sweep hands
 * in the subject that selected the sheet's assembly base.
 */
function promptFor(
  category: SubjectCategory,
  mode: DirectionalMode,
  additional?: string,
  sheetIndex = 0,
  directions: DirectionSet = DEFAULT_OUTPUT_CONFIG.directions,
  base: SubjectDefinition = defaultSubjectFor(category),
): string {
  const subject = {
    ...base,
    additional_anatomy: additional ?? NO_ADDITIONAL_ANATOMY,
  };
  return generatePrompt(category, subject, {
    ...DEFAULT_OUTPUT_CONFIG,
    directionalMode: mode,
    directions,
    sheetIndex,
  });
}

const SHEET_PROMPTS = new Map<string, string>();

/**
 * One sheet compiled from the base subject that selects it, with no additional anatomy and every
 * other output setting at its default — once, however many sweeps read it.
 *
 * `no category emits another category’s components` and `every sheet of one series states the same
 * finished capability` each walk every sheet the app can compile and compile exactly this prompt, so
 * sharing it halves the most expensive work in the file without changing what either sweep reads.
 * Keyed on the base's anatomy, which is the one field that tells the subjects
 * `assemblyBaseSubjectsOf` returns for a category apart.
 */
function sheetPrompt(
  category: SubjectCategory,
  subject: SubjectDefinition,
  mode: DirectionalMode,
  directions: DirectionSet,
  sheetIndex: number,
): string {
  // The whole subject, because ICON's sheets differ by roster and world under one base.
  const key = [category, JSON.stringify(subject), mode, directions, String(sheetIndex)].join('|');
  const cached = SHEET_PROMPTS.get(key);
  if (cached !== undefined) return cached;
  const prompt = promptFor(category, mode, undefined, sheetIndex, directions, subject);
  SHEET_PROMPTS.set(key, prompt);
  return prompt;
}

describe('the plan table itself', () => {
  it('files no plan under a category that cannot contain it', () => {
    // Structural, not textual: an entry of kind `tile` under CHARACTER is the contamination, and it
    // is visible in the data long before it becomes a sentence in a prompt.
    expect(validateAllSheetPlans(sweepSubjectsOf)).toEqual([]);
  });

  it.each(SUBJECT_CATEGORIES)('%s offers at least one mode, and defaults to one it supports', (category) => {
    // Asked of the standard plans, which is what `DEFAULT_MODE_FOR` is written against. A declared
    // base need not support the default, and `resolveMode` falls back to the base's own first mode —
    // which is why every base's having one is checked below as well.
    const standard = standardSubjectOf(category);
    expect(modesFor(category, standard).length).toBeGreaterThan(0);
    // If this ever failed, `sheetPlanFor` would throw for a pairing a user can reach.
    expect(supportsMode(category, standard, DEFAULT_MODE_FOR[category])).toBe(true);
    for (const subject of assemblyBaseSubjectsOf(category)) {
      expect(modesFor(category, subject).length, subject.anatomy).toBeGreaterThan(0);
    }
  });

  it('draws every moving part at rest on the rig sheets, and on no others', () => {
    // The claim the rig table used to make as a `Record<DirectionalMode, RigMode>` with one entry in
    // it, now that the answer sits on the plan instead. `fixedRigMode` reads `'AT_REST'` and hands
    // back `CUTOUT_RIG` outright, so a plan that took that value without being a sheet of rig pieces
    // would settle the rig for an inventory it does not describe — and a rig plan that lost it would
    // put a rig-pieces inventory back above an assembly promise with no articulation section between
    // them, which is the defect `rigModes.test.ts` is named for.
    //
    // Both directions, because either one alone passes on half a table.
    const atRest = EVERY_PLAN.filter(({ plan }) => plan.posing === 'AT_REST');
    const rigSheets = EVERY_PLAN.filter(({ mode }) => mode === 'CUTOUT_RIG_SINGLE_DIRECTION');

    expect(atRest).toEqual(rigSheets);
    expect(atRest.length).toBeGreaterThan(0);
  });

  it('never asks one pairing to be both a rig and its own posed artwork', () => {
    // `resolveRigMode` reads both values off the whole series and answers `fixedRigMode` first, so a
    // pairing carrying an `'AT_REST'` sheet *and* a `'PER_POSITION'` one would settle on
    // `CUTOUT_RIG` while `offersRigMode` was withdrawing it — the two halves of one relation
    // disagreeing, silently, in favour of the rig the posed sheet cannot draw. No pairing does that
    // today, and a plan that made one has to be caught here rather than by whichever answer won.
    for (const { category, subject, mode, directions } of EVERY_SERIES) {
      const series = sheetSeriesFor(category, subject, mode, directions);
      const both =
        series.some((plan) => plan.posing === 'AT_REST') &&
        series.some((plan) => plan.posing === 'PER_POSITION');

      expect(both, `${category} / ${mode} / ${directions}`).toBe(false);
    }
  });

  it('names the sheets whose artwork has already settled the motion', () => {
    // The converse relation, and the one that decides whether a sheet can carry a cut-out rig at
    // all: `'PER_POSITION'` says the inventory draws a moving part once per position it takes, so
    // `offersRigMode` withdraws the rig whose first rule is that no piece commits to a position.
    //
    // **Written out rather than derived**, for the reason `rigModes.test.ts` writes out the nine
    // categories that turn about nothing: the value is a judgement made at each plan and argued
    // there, not a fact falling out of another list. Nothing mechanical can replace it, either — a
    // line worth several components is equally how a tileset lists four corners, and the portrait's
    // twelve expressions are twelve lines each worth exactly one. So what this holds is that a plan
    // changing its answer is a deliberate edit that shows up here.
    // ICON's icon sheets are built from the roster, so their names follow it; each answers by whether
    // it holds a two-state entry, which the assertion after the list holds them to.
    const isIconSheet = ({ category, plan }: (typeof EVERY_PLAN)[number]): boolean =>
      category === 'ICON' && plan.placement === undefined;
    const posed = [
      ...new Set(
        EVERY_PLAN.filter((entry) => entry.plan.posing === 'PER_POSITION' && !isIconSheet(entry)).map(
          ({ category, sheet }) => `${category} / ${sheet}`,
        ),
      ),
    ];

    expect(posed).toEqual([
      // The limb variants of both figure categories, on both of the modes that draw them — and the
      // two halves of each where a winged, taur or four-armed body's variants are past one generation.
      'CHARACTER / Pose library',
      'CHARACTER / Articulation',
      'CHARACTER / Pose library — trunk, arms and wings',
      'CHARACTER / Pose library — legs',
      'CHARACTER / Articulation — arms and wings',
      'CHARACTER / Articulation — legs',
      'CHARACTER / Pose library — trunk, forelegs and hind legs',
      'CHARACTER / Pose library — arms and tail',
      'CHARACTER / Articulation — forelegs and hind legs',
      'CHARACTER / Articulation — arms and tail',
      'CHARACTER / Pose library — trunk, arms and second arms',
      'CHARACTER / Articulation — arms and second arms',
      'CREATURE / Pose library',
      'CREATURE / Articulation',
      // Six legs and eight, each drawn in every position, are past one sheet, so the insect's and the
      // arachnid's limb sheets split by the legs drawn together (issue #285).
      'CREATURE / Pose library — trunk, front and middle legs',
      'CREATURE / Pose library — hind legs',
      'CREATURE / Articulation — front and middle legs',
      'CREATURE / Articulation — hind legs',
      'CREATURE / Pose library — trunk, front and second legs',
      'CREATURE / Pose library — third and hind legs',
      'CREATURE / Articulation — front and second legs',
      'CREATURE / Articulation — third and hind legs',
      // A creature with no fixed limbs: its mass once per shape and a pseudopod once per reach, on the
      // run sheet that stands where the articulation sheet stands for a jointed body (issue #286).
      'CREATURE / Shapes',
      // The hydra's necks beside a quadruped's trunk and limbs, whose pose library alone splits.
      'CREATURE / Pose library — trunk, necks and forelimbs',
      'CREATURE / Pose library — hindlimbs',
      // A hatch closed, part-open and fully open; a rigid object whole at rest and active; a working
      // end in two states; an entrance module closed and open; a mount stowed, traversed and elevated.
      // Only two of these four categories articulate — `CATEGORY_RIG_MODES` gives ITEM and BUILDING
      // `NONE` alone, and a rigid object has no rig sheet — which is the point the rest of this list
      // makes as well: the value is a statement about an inventory, and a sheet with no joints still
      // answers it truthfully.
      'OBJECT / Part library',
      'OBJECT / Object states',
      'ITEM / Part library',
      'BUILDING / Module library',
      'VEHICLE / Part library',
      // The rigid hull drawn at rest and under power, which is the rigid object's entry in this
      // category's noun (issue #288).
      'VEHICLE / Vehicle states',
      // One phenomenon at successive moments, which is the same statement about time.
      'EFFECT / Frame sequence',
      // A button body in four states, a toggle in three; and the end caps and stretching middle of
      // the nine-slice drawn again pressed.
      'INTERFACE / State library',
      'INTERFACE / Nine-slice set',
      // One face drawn once per expression; a brow, an eye and a mouth once per shape a feeling puts
      // them in; and one overlay drawn at two stages of a cooldown.
      'PORTRAIT / Expression set',
      'PORTRAIT / Feature cut',
      'ICON / Overlay pieces',
    ]);

    // A sound toggle drawn unmuted and muted is one icon in two positions, so an icon sheet holding a
    // two-state entry settles that change and one holding none settles nothing.
    for (const entry of EVERY_PLAN.filter(isIconSheet)) {
      const pairs = entry.plan.groups.some((group) => group.entries.some((line) => line.count > 1));
      expect(entry.plan.posing, entry.sheet).toBe(pairs ? 'PER_POSITION' : 'UNSTATED');
    }
  });

  it('lets a sheet leave an attribute to a sibling only where a sibling draws in it and it does not', () => {
    // `drawnElsewhere` is what puts “the style of the pieces another sheet of this series draws” into
    // section 1, so a sheet declaring it has to sit in a series where some other sheet really draws its
    // pieces in the attribute, and must draw none of it itself — or the sentence is false of the sheet
    // it is printed on.
    let declared = 0;
    for (const category of SUBJECT_CATEGORIES) {
      for (const series of everySeriesOf(category)) {
        series.forEach((plan, index) => {
          if (plan.drawnElsewhere === undefined) return;
          declared += 1;
          const key = plan.drawnElsewhere;
          expect(planDraws(plan, key) || planDrawsIn(plan, key), `${category} / ${plan.name}`).toBe(false);
          expect(
            series.some((other, at) => at !== index && planDrawsIn(other, key)),
            `${category} / ${plan.name}`,
          ).toBe(true);
        });
      }
    }
    expect(declared).toBeGreaterThan(0);
  });

  it('gives the tileset only to the categories that assemble from repeating pieces', () => {
    // BUILDING is labelled "Building / Environment Tile", INTERFACE ships a nine-slice whose corners
    // are fixed while its edges and centre repeat and butt against copies of themselves, and
    // TERRAIN's blend set is the ground the first of those stands on — which is what this mode
    // means. BACKGROUND is the fourth and the one that repeats along a single axis: a parallax band
    // butts against its own copy along the scroll direction, and "no visible join where it repeats"
    // is the same requirement a floor field has. Every other category is a *subject* rather than a
    // field of pieces, and a CHARACTER reaching this mode is the exact pairing the reported defect
    // produced.
    const withTileset = SUBJECT_CATEGORIES.filter((c) =>
      modePlansOf(c).some((plans) => plans.TILESET_MODULAR !== undefined),
    );
    expect(withTileset).toEqual(['BUILDING', 'INTERFACE', 'TERRAIN', 'BACKGROUND']);
  });

  it('exempts exactly the categories whose components are the environment', () => {
    // The guard on `BANS_AN_ENVIRONMENT` above. It is derived by matching prose, so a reword of one
    // exclusion line could empty it and take the check below with it, silently — this is what makes
    // that loud. BUILDING, TERRAIN and BACKGROUND are the exemptions, and they are the only ones: a
    // building tileset's inventory *is* floor tiles, a terrain's *is* the ground plane, and a
    // background's *is* the scenery the other categories call scenery — which is why all three ban
    // inhabitants and clutter instead. INTERFACE is not among them — a nine-slice repeats, but a
    // panel frame is not an environment, so it bans one like everything else; and ICON is not,
    // because a mark in a cell depicts a thing rather than a place.
    const exempt = SUBJECT_CATEGORIES.filter((c) => !BANS_AN_ENVIRONMENT.includes(c));
    expect(exempt).toEqual(['BUILDING', 'TERRAIN', 'BACKGROUND']);
  });

  it('gives the frame to the one category that is a sequence, and to no other', () => {
    // `frame` classifies a position in *time* where every other kind classifies a piece of the
    // subject, so it is the one pairing in `PERMITTED_KINDS` that has to hold in both directions —
    // and a one-way check would pass on either half of the misfiling it exists to catch. A frame
    // under OBJECT sits in a plan whose every other entry is a part that coexists with the rest; a
    // part breakdown that drifts onto an effect sheet ships an explosion with a hatch and a footing.
    const withFrames = SUBJECT_CATEGORIES.filter((c) => categoryPermits(c, 'frame'));
    expect(withFrames).toEqual(['EFFECT']);
    expect(PERMITTED_KINDS.EFFECT).toEqual(['frame']);
  });

  it('gives EFFECT the one mode that leaves its budget for time', () => {
    // The directional modes spend the sheet on facings, which delivers stills of a thing whose whole
    // identity is that it changes — and section 3's rotation half asks an explosion to prove it
    // turned by occluding surfaces it does not have. A rig articulates about pivots an effect has
    // none of. What a *directional* effect needs is this mode plus a direction set, which a `'run'`
    // sheet reads as a run list: eight frame sequences, not one sheet of eight frames.
    expect(modesFor('EFFECT', standardSubjectOf('EFFECT'))).toEqual(['SINGLE_DIRECTION_POSE_LIBRARY']);
    const [sequence] = sheetSeriesFor(
      'EFFECT',
      standardSubjectOf('EFFECT'),
      'SINGLE_DIRECTION_POSE_LIBRARY',
      'EIGHT_COMPASS',
    );
    expect(sequence.facings).toBe('run');
  });

  it('splits the eight-compass core by yaw parity, and the halves partition the set', () => {
    // Two properties in one: the cardinal sheet holds exactly the multiples of 90 and the diagonal
    // sheet the rest, and together they draw each facing of the set exactly once — a facing drawn
    // twice inflates the count, and one drawn nowhere is a view the game cannot show.
    for (const { category, subject } of SUBJECT_CATEGORIES.flatMap((each) =>
      assemblyBaseSubjectsOf(each).map((base) => ({ category: each, subject: base })),
    )) {
      if (!supportsMode(category, subject, 'CORE_DIRECTIONAL_VARIANTS')) continue;
      if (!CATEGORY_DIRECTION_SETS[category].includes('EIGHT_COMPASS')) continue;
      const where = `${category} / ${subject.anatomy}`;
      const series = sheetSeriesFor(category, subject, 'CORE_DIRECTIONAL_VARIANTS', 'EIGHT_COMPASS');
      const multiView = series.filter((plan) => plan.facings !== 'run');
      expect(multiView, where).toHaveLength(2);

      const [cardinals, diagonals] = multiView;
      if (cardinals === undefined || diagonals === undefined) throw new Error('narrowed above');
      for (const facing of cardinals.facings) expect(OBJECT_YAW[facing] % 90).toBe(0);
      for (const facing of diagonals.facings) expect(OBJECT_YAW[facing] % 90).not.toBe(0);
      expect([...cardinals.facings, ...diagonals.facings].sort(), where).toEqual(
        [...DIRECTION_LISTS.EIGHT_COMPASS].sort(),
      );
      // And the two halves are tellable apart everywhere a sheet is named.
      expect(cardinals.name).toContain('cardinal');
      expect(diagonals.name).toContain('diagonal');
    }
  });
});

/**
 * The two shapes section 0's scale example takes, and the pieces each one names.
 *
 * A scale example is a statement about *components* — this piece against that one — so the words
 * that have to be the sheet's own vocabulary are the two it names, and nothing else in the clause.
 * The frame around them is ordinary English (`drawn beside`, `is in proportion to it`) and grounding
 * it would only ever ask whether the plans happen to use the word "drawn".
 *
 * **Two shapes, because two kinds of sheet exist.** Most name the smallest and the largest piece
 * they draw. The sheets whose components are not pieces of each other — an effect's frames, a
 * portrait's expressions, an icon family, a font's glyphs, a blend set's tiles — have no such pair,
 * so what has to hold is that the repeats agree, and those state it in the second frame. A clause
 * neither pattern reads fails rather than passing unchecked, which is the one way a check of this
 * shape can rot silently.
 *
 * **The agreement frame ends at `are`, and what agrees is the sheet's own business.** It was written
 * as `are drawn at the same size`, which is true of an icon grid and of a blend set and false of
 * every FONT sheet but the capitals: a full stop is not a digit's size, and a lower-case `l` is not
 * an `o`'s. Fixing the wording would have been worthless while the frame demanded the false claim,
 * so the frame asks only that the clause *assert an agreement* — it must carry the word `same` —
 * and each sheet says what it is that agrees.
 *
 * **What no version of this check reads is whether the claim is true.** It grounds the two pieces a
 * clause names and stops; the predicate is prose, and `landmarks.test.ts` says the same of itself.
 * That limit is why the three false FONT claims reached a shipped prompt with this suite green, and
 * it is not closable by widening the pattern — grounding ordinary English needs a stop-word list
 * long enough to admit anything.
 */
const SCALE_EXAMPLE_SHAPES = [
  // "a latch drawn beside the housing it fastens is in proportion to it" — the trailing relative
  // clause is optional and is the sentence's own scaffolding, not a third piece.
  /^an? (.+?) drawn beside (?:a|an|the) (.+?)(?: it .+?)? is in proportion to it$/,
  // "the first frame and the peak frame are the same effect drawn at the same scale"
  /^(?:a|an|the|one) (.+?) and (?:a|an|the|one) (.+?)(?: beside it)? are (?=.*\bsame\b).+$/,
];

/**
 * The words of a named piece that have to be grounded — the articles and conjunctions holding a
 * compound piece together are the clause's own scaffolding, not the sheet's vocabulary.
 */
const SCALE_SCAFFOLDING = new Set(['a', 'an', 'the', 'one', 'or', 'and']);

function scaleExamplePieces(example: string): readonly string[] {
  for (const shape of SCALE_EXAMPLE_SHAPES) {
    const match = shape.exec(example);
    // Discharged rather than defaulted: an empty piece would split into one empty word, which
    // grounds against anything and would report a piece as checked that was never read.
    if (match !== null) return [match[1], match[2]].flatMap((piece) => (piece === undefined ? [] : [piece]));
  }
  return [];
}

/**
 * The sheet as the reader who declines everything gets it — every entry an `absentOption` can take away
 * already removed.
 *
 * A plan's entries are unconditional except for the ones bound to a pool that offers an absence, and
 * two such absences are a category's own *default*: a reader who touches nothing gets a BACKGROUND
 * layer library with no atmosphere veil, no light shaft and no drifting particle, and a TERRAIN blend
 * set with no focal feature. So the plan as declared is the wrong corpus — a word naming a light shaft
 * grounds against the plan and is absent from the section 4 the default subject actually compiles,
 * which is the same prompt-disagrees-with-itself defect one field over. The leanest sheet is the only
 * one every reader receives, so it is what section 0's example and section 2's unit have to be true of.
 */
function leanestSheet(category: SubjectCategory, plan: SheetPlan): SheetPlan {
  return planAsDrawn(plan, category, decliningEverything(standardSubject(), category));
}

describe('section 0’s scale example names pieces the sheet in front of the reader draws', () => {
  /**
   * Every distinct sheet the app can compile, once each.
   *
   * `everySheetOf` regenerates the directional plans for each set it walks, so the same example is
   * reached many times over; the key is the plan's own name and example, which is what a failure
   * message has to name anyway.
   */
  function everyDistinctSheet(): readonly (readonly [SubjectCategory, SheetPlan])[] {
    const seen = new Set<string>();
    const sheets: (readonly [SubjectCategory, SheetPlan])[] = [];
    for (const category of SUBJECT_CATEGORIES) {
      for (const plan of everySheetOf(category)) {
        const key = `${category} / ${plan.name} / ${plan.scaleExample}`;
        if (seen.has(key)) continue;
        seen.add(key);
        sheets.push([category, plan]);
      }
    }
    return sheets;
  }

  it('grounds every piece it names in that sheet’s own inventory', () => {
    // The defect: the example was one string for the whole app — a hand against a torso, on a
    // vehicle sheet with neither — and the repair filed it by category, which is one level above
    // the fact. What a sheet draws is decided by the mode, the direction set and the sheet index as
    // well, so a CHARACTER directional core still priced a hand it does not draw against a torso,
    // two items above the paragraph telling the generator to draw this sheet's inventory and
    // nothing else. Grounded against the sheet's own prose rather than the category's, because the
    // category corpus is exactly what would pass the pairing this was wrong on.
    //
    // Matched with a leading boundary only, so a plan writing the plural grounds the singular.
    for (const [category, plan] of everyDistinctSheet()) {
      const where = `${category} / ${plan.name}`;
      const pieces = scaleExamplePieces(plan.scaleExample);
      const prose = planProseFor(leanestSheet(category, plan));

      expect(pieces.length, `${where}: the example is in a shape neither pattern reads`).toBe(2);

      for (const piece of pieces) {
        for (const word of piece.split(' ').filter((part) => !SCALE_SCAFFOLDING.has(part))) {
          // `String.raw`, because a plain template literal reads \b as a backspace: the regex then
          // matches nothing and every sheet fails at once, which is loud but for the wrong reason.
          const grounded = new RegExp(String.raw`\b${word}`, 'i').test(prose);
          expect(grounded, `${where}: “${word}” is a piece this sheet never lists`).toBe(true);
        }
      }
    }
  });

  it('reads on from the rule it illustrates, so it is a lower-case clause with no trailing stop', () => {
    // It completes "One consistent scale across every component: …" and the template supplies the
    // full stop, so a capital or a stop here lands one in the middle of the contract's fifth item.
    for (const [category, plan] of everyDistinctSheet()) {
      expect(plan.scaleExample, `${category} / ${plan.name}`).toMatch(/^[a-z]/);
      expect(plan.scaleExample.endsWith('.'), `${category} / ${plan.name}`).toBe(false);
    }
  });

  it('uses both shapes, so a table that has collapsed to one is not silently in force', () => {
    // The pair shape is the stronger claim and the agreement shape is the honest answer where no
    // pair exists. If every sheet ended up on one of them, the other pattern would be dead code
    // admitting anything written in its frame.
    const used = new Set(
      everyDistinctSheet().map(([, plan]) =>
        SCALE_EXAMPLE_SHAPES.findIndex((shape) => shape.test(plan.scaleExample)),
      ),
    );
    expect(used).toEqual(new Set([0, 1]));
  });

  it('gives no two categories the same example, which would be one written in the other’s pieces', () => {
    // Deliberately not per *sheet*: a category's own plans may honestly share a pair — CHARACTER's
    // pose library and its cut-out rig both draw a hand and a torso — and forcing a different
    // wording on each would be contrivance. Across categories it is the copy-paste this whole
    // family of defects is made of.
    const owners = new Map<string, SubjectCategory>();
    for (const [category, plan] of everyDistinctSheet()) {
      const owner = owners.get(plan.scaleExample);
      expect(owner ?? category, `“${plan.scaleExample}” is shared by ${String(owner)} and ${category}`).toBe(
        category,
      );
      owners.set(plan.scaleExample, category);
    }
  });
});

/**
 * Section 2's scale unit — what `RETRO_16_BIT` states a height of — and the granularity it is allowed.
 *
 * It was one noun per category, and BACKGROUND's was `one parallax band` on the layer library, a
 * sheet that draws a finished panel and no band (issue #275). The category corpus could not see that,
 * because the parallax set writes “band” nine times and the two plans were read as one. A *series* is
 * the finest granularity the unit can be grounded at: FONT's lower-case sheet draws no capital and is
 * set against the cap height its own series' capitals sheet draws.
 */
describe('section 2’s scale unit is a noun the series in front of the reader writes', () => {
  /**
   * The words of the unit phrase that have to be grounded — everything but the articles and the
   * quantifiers, which are the sentence's own scaffolding rather than the sheet's vocabulary.
   */
  const UNIT_SCAFFOLDING = new Set(['a', 'an', 'one', 'the', 'of', 'full', 'whole']);

  /**
   * What the sheet *is*, as opposed to what is on it.
   *
   * A unit is a thing the sheet draws or the subject it draws parts of, never the surface itself — and
   * every one of these words is written all over the plans, so the grounding check would pass a unit
   * reading `the whole sheet` without noticing. It is a rule rather than a list of rejected values:
   * the three nouns are the app's own names for the delivered image, from the template's `sheet`, the
   * aspect wording's `canvas` and `page`.
   */
  const THE_SURFACE = new Set(['sheet', 'canvas', 'page']);

  it('names one unit on every sheet of a series, because one profile is chosen for all of them', () => {
    // Every direction set, because the set decides how many sheets a series holds — an eight-compass
    // core is two sheets and an articulation sheet, and a unit written into one half of a generated
    // pair would be invisible to a check that only read the first.
    for (const category of SUBJECT_CATEGORIES) {
      for (const series of everySeriesOf(category)) {
        const units = new Set(series.map((plan) => plan.scaleUnit));
        expect([...units], `${category} / ${series.map((plan) => plan.name).join(', ')}`).toHaveLength(1);
      }
    }
  });

  it('grounds every series’ unit in that series’ own sheets and the category’s label', () => {
    // The label is in the corpus because `creature` and `building` are written nowhere else — see
    // `sheetsProseFor`. It cannot hide the defect this test is for: BACKGROUND's label is
    // `Background / Parallax Layer`, which grounds “parallax” and not “band”.
    //
    // Matched with a leading boundary only, so a plan writing the plural — `tiles`, `widgets` — still
    // grounds the singular the phrase is stated in.
    //
    // **FONT is the one category this cannot hold on its own, and the reason is worth knowing**: its
    // digit sheet writes "a column of figures", so `figure` grounds there in the *numeric* sense and
    // the old flat wording would survive this check on the very category it was reported against. No
    // word test can tell those two senses apart; what holds FONT is the literal assertion on the
    // compiled line in `promptCompiler.test.ts`, which names the sentence rather than the plan.
    for (const category of SUBJECT_CATEGORIES) {
      for (const series of everySeriesOf(category)) {
        const [unit] = new Set(series.map((plan) => plan.scaleUnit));
        const where = `${category} / ${series.map((plan) => plan.name).join(', ')}`;
        const prose = sheetsProseFor(
          category,
          series.map((plan) => leanestSheet(category, plan)),
        );
        const nouns = (unit ?? '').split(' ').filter((word) => !UNIT_SCAFFOLDING.has(word));
        // Without this the loop below asserts nothing on a unit built only of scaffolding — `the
        // whole` is two words and no noun, and would pass silently.
        expect(nouns.length, `${where}: the unit is all scaffolding and names nothing`).toBeGreaterThan(0);

        for (const noun of nouns) {
          expect(THE_SURFACE.has(noun), `${where}: “${noun}” is the sheet, not a thing on it`).toBe(false);
          // `String.raw`, because a plain template literal reads \b as a backspace: the regex then
          // matches nothing and every series fails at once, which is loud but for the wrong reason.
          const grounded = new RegExp(String.raw`\b${noun}`, 'i').test(prose);
          expect(grounded, `${where}: “${noun}” is a word this series never writes`).toBe(true);
        }
      }
    }
  });

  it('gives each unit a leading article, so it completes the sentence that carries it', () => {
    // The phrase completes "… is roughly 64–96 pixels tall", so it is a singular noun phrase carrying
    // its own article and nothing else — no leading capital, no trailing stop.
    for (const category of SUBJECT_CATEGORIES) {
      for (const plan of everySheetOf(category)) {
        expect(plan.scaleUnit, `${category} / ${plan.name}`).toMatch(/^(a|an|one|the) [a-z]/);
        expect(plan.scaleUnit.endsWith('.'), `${category} / ${plan.name}`).toBe(false);
      }
    }
  });

  it('gives no two categories the same unit, which would be one of them priced in the other’s words', () => {
    // Deliberately not per *sheet*: a category's own modes may honestly share a unit, and all but
    // BACKGROUND's do.
    const owners = new Map<string, SubjectCategory>();
    for (const category of SUBJECT_CATEGORIES) {
      for (const plan of everySheetOf(category)) {
        const owner = owners.get(plan.scaleUnit);
        expect(owner ?? category, `“${plan.scaleUnit}” is shared by ${String(owner)} and ${category}`).toBe(
          category,
        );
        owners.set(plan.scaleUnit, category);
      }
    }
  });
});

/**
 * A component this category's plans list, spelled as prose — `selected-ring` reads `selected ring`.
 *
 * The label rather than the entry's text, because a label is the identifier the manifest keys a file
 * by: lower-case, hyphen-separated and unique within its plan, which `sheetPlans.test.ts` already
 * holds. The prose is written for a generator and reads as a sentence, so searching an exclusion line
 * for it would match half of ordinary English.
 */
function componentPhrases(category: SubjectCategory): readonly string[] {
  const phrases = new Set<string>();
  for (const plan of everySheetOf(category)) {
    for (const group of plan.groups) {
      for (const entry of group.entries) phrases.add(entry.label.split('-').join(' '));
    }
  }
  return [...phrases];
}

describe('every sheet of one series states the same finished capability', () => {
  /**
   * The sentence section 6 opens with, and the block beneath it that says what the *series*
   * assembles into.
   *
   * Sliced off the compiled prompt rather than read off the plans, because the claim under test is
   * about what a reader is shown: the defect was a per-sheet answer relabelled as the deliverable's,
   * and a check reading `SheetPlan.assembly` could never see the label.
   */
  function capabilityOf(prompt: string): {
    readonly own: string;
    readonly series: string;
    readonly statesOne: boolean;
  } {
    const section = sectionOf(prompt, 'REQUIRED ASSEMBLY CAPABILITY');
    const own = /must assemble cleanly into: (.+)/.exec(section)?.[1] ?? '';
    const heading = '### The finished series’ capability';
    const at = section.indexOf(heading);
    // Bounded at the next sub-heading, because the sheet list follows it and carries the
    // *(this sheet)* marker — which moves with the sheet and would make every prompt's block
    // different for a reason that has nothing to do with the capability.
    const rest = at < 0 ? '' : section.slice(at + heading.length);
    const ends = rest.indexOf('\n### ');
    return {
      own,
      series: at < 0 ? '' : ends < 0 ? rest : rest.slice(0, ends),
      statesOne: section.includes('Every sheet of this series delivers that'),
    };
  }

  /**
   * Every series the app can compile, named and one case each — a subject's mode and direction set —
   * because the sweep as one test outgrew Vitest's five-second limit on a slow runner. ICON's
   * whole-catalogue rosters make its series the long ones; a case is one of them.
   */
  const SERIES_CASES = assemblyBaseCases().flatMap(([name, category, subject]) =>
    modesFor(category, subject).flatMap((mode) =>
      CATEGORY_DIRECTION_SETS[category].map(
        (directions) => [`${name} / ${mode} / ${directions}`, category, subject, mode, directions] as const,
      ),
    ),
  );

  it.each(SERIES_CASES)(
    'gives every sheet of a batch one answer about the deliverable, and its own share beside it: %s',
    (where, category, subject, mode, directions) => {
      // The reported defect, swept over every pairing the app can compile: on a `CHARACTER` /
      // `CORE_DIRECTIONAL_VARIANTS` / `EIGHT_COMPASS` series, sheet 1 told the reader the finished
      // ten-sheet deliverable was a trunk at four cardinal facings, sheet 2 that it was a trunk at
      // four diagonals, and sheets 3 to 10 that it was limbs at one facing and no trunk at all —
      // each of them two lines above a list of all ten sheets.
      const sheets = sheetSeriesFor(category, subject, mode, directions).map((_, sheetIndex) =>
        capabilityOf(sheetPrompt(category, subject, mode, directions, sheetIndex)),
      );
      if (sheets.length < 2) return;
      // One statement of the deliverable across the series, whichever sheet was compiled, and
      // one branch — a batch cannot be told both that every one of its sheets delivers the
      // answer and that this one is only a share of it.
      expect(new Set(sheets.map((sheet) => sheet.series)).size, where).toBe(1);
      expect(new Set(sheets.map((sheet) => sheet.statesOne)).size, where).toBe(1);

      const answers = new Set(sheets.map((sheet) => sheet.own));
      const [first] = sheets;
      if (first === undefined) throw new Error('narrowed by the length check above');

      if (first.statesOne) {
        // The branch claims every sheet delivers the same thing, so they had better all state
        // it — and the block below it stays silent, or it restates the sentence the branch has
        // just made. That pairing is the contradiction the two halves of `seriesCapability.ts`
        // produced while one compared plan objects and the other assembly sentences: four
        // categories' split cores took the share branch and then stated the series' capability
        // as the very sentence it had just set aside, verbatim, three lines on.
        expect(answers.size, `${where}: one claim, several answers`).toBe(1);
        expect(first.series, `${where}: the block restates the claim above it`).toBe('');
      } else {
        // The other branch says this sheet supplies a share, so the block has to name every
        // share — including this sheet's — or a sheet is told the deliverable omits its own
        // work.
        expect(first.series, `${where}: a share branch with nothing under it`).not.toBe('');
        expect(answers.size, `${where}: a share branch on a series with one answer`).toBeGreaterThan(1);
        for (const answer of answers) {
          expect(first.series, `${where}: a share the series statement omits`).toContain(
            answer.replace(/\.$/, ''),
          );
        }
      }
    },
  );

  it('finds some pairing whose series runs to more than one sheet', () => {
    // Without this the cases above pass on having found no series at all, which is exactly what a
    // plan table collapsed to one sheet per pairing would look like.
    const multiSheet = EVERY_SERIES.filter(
      ({ category, subject, mode, directions }) =>
        sheetSeriesFor(category, subject, mode, directions).length > 1,
    );
    expect(multiSheet.length, 'no pairing produces a series to check').toBeGreaterThan(0);
  });

  it('writes no assembly sentence whose meaning moves with the sheet reading it', () => {
    // The defect, and then its first repair, both turned on a referent the sentence does not carry
    // with it. “Seen at each of the directions listed above” resolves *above* to section 3 of the
    // prompt being compiled — four cardinal facings on sheet 1, four diagonals on sheet 2, one
    // facing wherever the series statement quotes it. Rewording that to “the directions the sheet
    // covers” moved the referent from section 3 to the sheet in front of the reader and changed
    // nothing: a bullet labelled **Sheets 3–10** read on sheet 1 still resolved “the sheet” to
    // sheet 1, and gave a plural label no antecedent to fall back on.
    //
    // So the rule is mechanical: a plan sentence may not point at *a* sheet at all. It says what
    // the pieces are and how they relate — “one head, one torso and one pelvis per facing”, “one
    // facing per sheet” — and the facings are the series list's job, which derives them per row.
    // The plural naming a *kind* of sheet is not a referent and stays: CHARACTER's articulation
    // fits its limbs to “the trunk drawn on the directional core sheets”, which is true from
    // anywhere.
    for (const category of SUBJECT_CATEGORIES) {
      for (const plan of everySheetOf(category)) {
        const where = `${category} / ${plan.name}`;
        expect(plan.assembly, `${where}: cites a section by position`).not.toMatch(/listed above/i);
        expect(plan.assembly, `${where}: points at one sheet`).not.toMatch(/\b(?:the|this) sheet\b/i);
      }
    }
  });
});

describe('no category’s exclusion line names a component of its own plans', () => {
  it('leaves the rescue to the inventory, which cannot be a proper subset of itself', () => {
    // The defect: ICON's section 8 bans "any lettering, numeral, stack count, timer or key name on a
    // component" and then rescued three of the sheet's four overlay families by name — a selected
    // ring, a highlight halo and a tier mark. The fourth is the cooldown sweep, which section 4
    // orders as `Cooldown sweep ×2` and which is the one the ban's own docblock says the word
    // `timer` was written for.
    //
    // **A word-level collision check would not have caught it**, and that is why this is the
    // assertion rather than the one the issue proposed: `timer` and `cooldown sweep` share no word,
    // so the collision is semantic and no derivation over the two texts finds it. What can be held
    // is the shape that made the omission possible — a list of the sheet's own pieces, three items
    // long against a plan of four. A line that names none cannot name all but one, and section 8
    // already has the general instrument: a reference to the inventory, which is what BACKGROUND's
    // and FONT's lines close with and what ICON's now does.
    //
    // **Two words or more**, because a one-word label is an ordinary English word before it is a
    // component: OBJECT lists a `base`, VEHICLE a `turret`, ITEM a `guard` and TERRAIN a `lip`, and
    // an exclusion line reaching for any of those is using the word rather than naming the entry.
    // Every piece the reported rescue named was a compound, which is what a piece of a sheet is
    // usually called.
    for (const category of SUBJECT_CATEGORIES) {
      // Every sheet's line, because the line is handed the sheet and BACKGROUND's differs between its two.
      const lines = [
        ...new Set(
          everySheetOf(category).map((plan) => CATEGORY_EXCLUSION_TEXT[category](plan).toLowerCase()),
        ),
      ];
      const named = componentPhrases(category).filter(
        (phrase) => phrase.includes(' ') && lines.some((line) => line.includes(phrase)),
      );
      expect(named, `${category}: section 8 names its own components rather than citing section 4`).toEqual(
        [],
      );
    }
  });

  it('rescues ICON’s overlay pieces by reference, the sweep among them', () => {
    // The compiled pair the issue reported, on every configuration ICON can reach — its one mode
    // against all five direction sets. Section 4 orders the sweep, section 8 bans a timer, and the
    // sentence between them now covers whatever the inventory lists rather than three named pieces.
    // On the overlay sheet, which lists the pieces and closes the series.
    for (const directions of CATEGORY_DIRECTION_SETS.ICON) {
      const subject = defaultSubjectFor('ICON');
      const prompt = generatePrompt('ICON', subject, {
        ...DEFAULT_OUTPUT_CONFIG,
        directions,
        sheetIndex:
          sheetSeriesFor('ICON', subject, DEFAULT_OUTPUT_CONFIG.directionalMode, directions).length - 1,
      });
      const inventory = sectionOf(prompt, 'COMPONENT INVENTORY');
      const exclusions = sectionOf(prompt, 'EXCLUSIONS');

      expect(inventory, directions).toContain('Cooldown sweep ×2');
      expect(exclusions, directions).toContain('timer or key name on a component');
      expect(exclusions, directions).toContain('is a component in its own right');
      // The list that could leave one out is gone, rather than a fourth item having been added to it.
      expect(exclusions, directions).not.toContain('A selected ring, a highlight halo and a tier mark');
    }
  });
});

describe('section 5’s Mirroring rule describes only the sets the sheet in front of the reader holds', () => {
  /**
   * The four categories that can be asked for a cut-out rig, and whether that rig draws any piece
   * twice — once a side.
   *
   * Written out rather than read off the plans, because an
   * expectation gathered from `planMirrorsPieces` would move with whatever the plans say and assert
   * nothing about which answer is right. CHARACTER and CREATURE's standard sheets draw a left and a
   * right of every limb, so one silhouette is the other reflected — a CREATURE base with no sided
   * limb, such as the serpent's, draws no pair at all, which the plan's own entries say. OBJECT's rig is a housing, a base, a panel, a
   * subassembly and two fittings, and has no sided piece at all. VEHICLE's *are* sided — a near-side
   * and a far-side drive unit — and are still not a mirror pair: under a fixed camera the near track
   * faces the viewer and the far one turns away, so neither is the other reflected, and producing
   * the far one by flipping the near one is exactly the failure the second wording forbids.
   */
  const RIG_MIRRORS: Readonly<Partial<Record<SubjectCategory, boolean>>> = {
    CHARACTER: true,
    CREATURE: true,
    OBJECT: false,
    VEHICLE: false,
  };

  it('answers from the plan’s own entries, on every rigged category', () => {
    const rigged = SUBJECT_CATEGORIES.filter((category) =>
      modesFor(category, standardSubjectOf(category)).includes('CUTOUT_RIG_SINGLE_DIRECTION'),
    );
    // A fifth category gaining a rig has to be answered here, which is the point: whether its pieces
    // mirror is a judgement about the drawing, and a new plan must not inherit an answer.
    expect(Object.keys(RIG_MIRRORS).sort()).toEqual([...rigged].sort());

    for (const category of rigged) {
      const [rig] = sheetSeriesFor(
        category,
        standardSubjectOf(category),
        'CUTOUT_RIG_SINGLE_DIRECTION',
        'SINGLE_FRONT',
      );
      expect(planMirrorsPieces(rig), category).toBe(RIG_MIRRORS[category]);
    }
  });

  it('emits the left-and-right wording only where the sheet draws both sides', () => {
    // The defect: the subsection was fixed text inside `[IF:RIG_MODE=CUTOUT_RIG]`, so it told an
    // OBJECT rig of six pieces and a VEHICLE rig of a near and a far drive unit what mirroring
    // “between the left and right sets” they permitted — sets neither of them holds.
    for (const category of SUBJECT_CATEGORIES) {
      const standard = standardSubjectOf(category);
      if (!modesFor(category, standard).includes('CUTOUT_RIG_SINGLE_DIRECTION')) continue;
      const rigSection = sectionOf(
        generatePrompt(category, standard, {
          ...DEFAULT_OUTPUT_CONFIG,
          directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION',
        }),
        'CUT-OUT RIG REQUIREMENTS',
      );

      // Whichever branch it takes, the rule about *directions* survives — that half is true of every
      // rig sheet and is the one clause the two wordings share.
      expect(rigSection, category).toContain('### Mirroring');
      expect(rigSection, category).toContain('forbids producing one by mirroring another');

      const paired = RIG_MIRRORS[category] === true;
      expect(rigSection.includes('between the left and right sets'), category).toBe(paired);
      expect(
        rigSection.includes('No piece on this sheet may be produced by mirroring another'),
        category,
      ).toBe(!paired);
    }
  });

  it('carries no claim about section 4 on the other sheets a stored rig mode reaches', () => {
    // The subsection is gated on `RIG_MODE`, not on the rig *plan*, and `offersRigMode` permits a
    // stored `CUTOUT_RIG` on any pairing with no `PER_POSITION` sheet — which includes OBJECT's and
    // VEHICLE's directional views. So the wording lands on sheets whose inventory is a different
    // shape from the rig's, and a sentence about what section 4 lists is a rig-sheet fact
    // generalised: the VEHICLE rig splits its drive into a near side and a far side, while the
    // directional sheet lists one `Drive unit` per yaw. It said “section 4 lists them separately”
    // and section 4 did not.
    for (const { category, subject, mode, directions } of EVERY_SERIES) {
      const rigSection = sectionOf(
        generatePrompt(category, subject, {
          ...DEFAULT_OUTPUT_CONFIG,
          directionalMode: mode,
          directions,
          rigMode: 'CUTOUT_RIG',
        }),
        'CUT-OUT RIG REQUIREMENTS',
      );
      if (rigSection === '') continue;

      const where = `${category} / ${subject.anatomy} / ${mode} / ${directions}`;
      expect(rigSection, where).toContain('### Mirroring');
      // The rule states what a generator may not do, and cites only the section that forbids
      // producing a direction by mirroring — never what this sheet's own inventory holds.
      expect(rigSection, where).not.toMatch(/lists them separately/);
    }
  });
});

describe('an EFFECT sheet does not forbid in section 8 what it requires in section 4', () => {
  // The same contradiction the BUILDING tileset had, arriving from the other direction: section 8's
  // *static* list banned "particle effects" outright, which was true while every category's subject
  // was a solid object and false the moment one of them could ask for a spark shower by name.
  const SPARKS = 'Trailing Spark Shower';

  function sectionsOf(subject: SubjectDefinition) {
    const prompt = generatePrompt('EFFECT', subject, {
      ...DEFAULT_OUTPUT_CONFIG,
      directionalMode: DEFAULT_MODE_FOR.EFFECT,
    });
    return {
      prompt,
      inventory: sectionOf(prompt, 'COMPONENT INVENTORY'),
      exclusions: sectionOf(prompt, 'EXCLUSIONS'),
    };
  }

  it('asks for the secondary layer the subject named', () => {
    const { prompt, inventory } = sectionsOf({ ...defaultSubjectFor('EFFECT'), clothing: SPARKS });

    // Section 1 carries the subject's own words; section 4 names the *role* rather than repeating
    // them, exactly as every other category's plan does — an inventory reading "spark shower" would
    // be inferring on the template's behalf for every frost nova and portal that has none. So the
    // contradiction is between what the subject asked for and what section 8 then banned, and both
    // halves have to be in the prompt for it to exist at all.
    expect(prompt).toContain(SPARKS);
    expect(inventory).toContain('Residue and clearing — 6');
    expect(inventory).toContain('whatever secondary\nlayer the subject named, painted into these frames');
    // Section 1 says every applied attribute is painted onto the component it sits on, excepting only
    // what the sheet's own plan draws separately — which on an EFFECT sheet is the additional
    // elements and nothing else. Breaking the subject's secondary layer out into six components of
    // its own would have made that sentence false — so the tail of the sequence is more frames,
    // never a second layer to composite.
    // Asserted positively rather than by banning the vocabulary: the plan *uses* both "composited"
    // and "a second layer" in the sentences that forbid them, so a negative on either would fail on
    // the disclaimer that makes the point.
    expect(inventory).toContain('painted into these frames');
    expect(inventory).toContain('This is a stretch of time, not a second layer to composite');
    expect(inventory).toContain('only makes sense composited over its neighbour is a failure');
  });

  it('bans only the particles the inventory did not name', () => {
    const { exclusions } = sectionsOf({ ...defaultSubjectFor('EFFECT'), clothing: SPARKS });
    expect(exclusions).toContain('or particle');
    // Section 1's own attributes are excepted too, so a motif the subject asks for is not cancelled by
    // the line meant to stop unasked-for glow (audit finding P7).
    expect(exclusions).toContain('that neither section 1 nor the inventory in section 4 names');
    // The unqualified form is what made the two sections contradict each other.
    expect(exclusions).not.toContain('silhouette, particle effects');
  });

  it('still bans the source the effect plays against, which is this category’s own hazard', () => {
    // Asked for a muzzle flash, a generator draws the gun; asked for an impact spark, the thing
    // being hit. Neither is scenery, so the environment ban the other categories carry misses both.
    //
    // Asserted as the relation plus the nouns rather than as one phrase, because the phrase is what
    // moved: the modifier used to trail all seven nouns and now leads them, so that four `Effect
    // Type` options named after one of those nouns are not read as being banned themselves. Which
    // options those are, and that the text names each, is `promptText/exclusions.test.ts`.
    const { exclusions } = sectionsOf(defaultSubjectFor('EFFECT'));
    expect(exclusions).toContain('whatever the effect issues from or lands on');
    expect(exclusions).toContain('weapon, muzzle, launcher, projectile or struck surface');
  });

  it('leaves the ban unqualified in substance for a category that names no particles', () => {
    // The repair may not have weakened section 8 for the six categories it was already right for:
    // a CHARACTER inventory names no particle effect, so nothing there is exempted by the clause.
    const prompt = generatePrompt('CHARACTER', defaultSubjectFor('CHARACTER'), DEFAULT_OUTPUT_CONFIG);
    const exclusions = sectionOf(prompt, 'EXCLUSIONS');
    const inventory = sectionOf(prompt, 'COMPONENT INVENTORY').toLowerCase();

    expect(exclusions).toContain('or particle');
    expect(inventory).not.toContain('particle');
    expect(inventory).not.toContain('spark');
  });
});

describe('no category calls the subject’s own additions an error in the specification', () => {
  /**
   * The §4-requires/§9-forbids contradiction, arriving from the field rather than from the plan.
   *
   * Section 4 appends whatever `additional_anatomy` holds to the inventory, counted and slotted like
   * every entry above it. The guard directly over that list says “every entry below is X” and then
   * tells the reader that an entry which does not belong “is an error in this specification, not an
   * instruction to follow”; the §9 audit is the same claim as a check they perform before
   * delivering. Unqualified, both condemn components §4 had just required.
   *
   * EFFECT carried the only carve-out, written on the reading that a character's extra horn is still
   * anatomy and a vehicle's extra pod is still a part. That is a judgement about two *options*, and
   * the pools hold `Floating Rune Sigil ×3`, `Empty Saddle ×1, Stirrup ×2, Rein Strap ×1` and
   * `Speaking Mouth Shapes ×4` — the last of which is the one that was reported. So the exemption is
   * available to every category, and this suite walks the pools rather than naming the categories it
   * believes need it: the judgement is what rots, and a pool that gains an option fails nothing.
   */
  const EXEMPTS = {
    guard: (label: string) => `, apart from the pieces named under ${label}`,
    audit: (label: string) => `, or one of the pieces named under ${label}`,
  } as const;

  /**
   * Written out rather than imported from `exclusions.ts`, whose two helpers are module-private on
   * purpose: importing them would compare each record with the thing that wrote it and pass whatever
   * either said. What is asserted here is the wording that reaches a prompt.
   */
  const labelFor = (category: SubjectCategory) => fieldLabelFor(category, 'additional_anatomy');

  /** Every value a reader reaches by picking rather than typing, with the category offering it. */
  const POOLED: readonly { category: SubjectCategory; option: string }[] = SUBJECT_CATEGORIES.flatMap(
    (category) =>
      (CATEGORY_OPTIONS[category].fields.find((field) => field.key === 'additional_anatomy')?.options ?? [])
        .filter((option) => option !== NO_ADDITIONAL_ANATOMY)
        .map((option) => ({ category, option })),
  );

  /** Every sheet that appends no block, so no sentence on it may except one. */
  // Asked with the pieces typed in, because ICON's overlay sheets list the ones the subject names.
  const APPENDS_NOTHING = SHEETS.filter(({ category, subject, mode, directions, sheetIndex }) => {
    const option = POOLED.find((row) => row.category === category)?.option ?? '';
    const typed = { ...subject, additional_anatomy: option };
    return !drawsAdditionalAnatomy(category, typed, mode, directions, sheetIndex);
  });

  it.each(SUBJECT_CATEGORIES)('%s splices the exemption into its opening claim', (category) => {
    const label = labelFor(category);
    // Every sheet, because each sentence opens with the sheet's own class (issue #278), and the join
    // has to hold behind every one of them.
    for (const [sentence, clause] of everySheetOf(category).flatMap((plan) => [
      [
        (additions: string | null) => CATEGORY_GUARD_TEXT[category](plan, additions),
        EXEMPTS.guard(label),
      ] as const,
      [
        (additions: string | null) => CATEGORY_AUDIT_TEXT[category](plan, additions),
        EXEMPTS.audit(label),
      ] as const,
    ])) {
      // Containment alone would pass on a clause that had drifted out of the opening claim into some
      // later sentence of the same entry, which is what the retired EFFECT-only test pinned with a
      // pair of negatives written against its own join. Take the clause back out and what is left
      // has to *open* with the sentence the record states without one — so the join is asserted,
      // without this suite having to restate thirteen prefixes it would then have to keep in step.
      //
      // `startsWith` rather than equality, because a category may also answer the exemption in its
      // own terms: PORTRAIT's audit ends by saying what an extra piece *is* held to, since the
      // sentence before it asks every component to be the same face at the same crop, and a sweat
      // drop is not. That addendum is the only thing this allows past the join.
      expect(sentence(null)).not.toContain('the pieces named under');
      expect(sentence(label)).toContain(clause);
      expect(sentence(label).replace(clause, '').startsWith(sentence(null))).toBe(true);
    }
  });

  it('has a pooled addition to walk under every category', () => {
    // The walk below is `it.each`, which asserts nothing at all for a category contributing no rows
    // — so a field that lost its pool would take its category out of this suite silently.
    expect(new Set(POOLED.map(({ category }) => category)).size).toBe(SUBJECT_CATEGORIES.length);
  });

  it.each(POOLED)(
    '$category / $option arrives counted, under a guard that admits it',
    ({ category, option }) => {
      const mode = DEFAULT_MODE_FOR[category];
      const label = labelFor(category);
      const pieces = parseAdditionalAnatomy(option);
      // The sheet that draws the pieces: the first of most series, and ICON's overlay sheet, which closes its own.
      const subject = { ...defaultSubjectFor(category), additional_anatomy: option };
      const { directions } = DEFAULT_OUTPUT_CONFIG;
      const { length } = sheetSeriesFor(category, subject, mode, directions);
      const sheetIndex =
        Array.from({ length }, (_, index) => index).find((index) =>
          drawsAdditionalAnatomy(category, subject, mode, directions, index),
        ) ?? 0;
      const prompt = promptFor(category, mode, option, sheetIndex);
      const inventory = sectionOf(prompt, 'COMPONENT INVENTORY');

      // The contradiction needs both halves in the prompt to exist at all: §4 has to be asking for
      // the pieces before the guard over them can be condemning anything. The count is derived
      // rather than written down, so a category whose appended block stopped being counted fails
      // here too.
      expect(inventory).toContain(`#### ${label} —`);
      for (const piece of pieces) {
        expect(inventory).toContain(`- ${formatAnatomyComponent(piece)}`);
      }
      expect(prompt).toContain(
        `Exactly ${String(componentCountFor(category, subject, mode, directions, sheetIndex, pieces, null))} components`,
      );

      // Sliced by section rather than searched for in the whole prompt: the guard's exemption has to
      // be over the inventory it exempts, and the audit's has to be in the list the reader works
      // through before delivering.
      expect(inventory).toContain(EXEMPTS.guard(label));
      expect(sectionOf(prompt, 'LAYOUT AND SELF-AUDIT')).toContain(EXEMPTS.audit(label));
    },
  );

  it.each(APPENDS_NOTHING)(
    'excepts nothing on $category / $mode / $directions / $sheet, which appends no block',
    ({ category, subject, mode, directions, sheetIndex }) => {
      // The other half of the rule, and the one an unconditional clause got wrong: these sheets omit
      // the block deliberately — a later sheet of a series draws the trunk's articulation, and a tail
      // beside it would hang on nothing — so §1's line is blanked and the count excludes the pieces.
      // A sentence excepting them there names a class the rest of the prompt never mentions.
      const option = POOLED.find((row) => row.category === category)?.option;
      expect(option).toBeDefined();

      const prompt = promptFor(category, mode, option, sheetIndex, directions, subject);
      expect(prompt).not.toContain('the pieces named under');
      expect(sectionOf(prompt, 'COMPONENT INVENTORY')).not.toContain(`#### ${labelFor(category)} —`);
    },
  );
});

describe('no category emits another category’s components', () => {
  it.each(SHEETS)(
    '$category / $mode / $directions / $sheet',
    ({ category, subject, mode, directions, sheetIndex }) => {
      const section = sectionOf(
        sheetPrompt(category, subject, mode, directions, sheetIndex),
        'COMPONENT INVENTORY',
      );
      expect(section).not.toBe('');

      // Neither half is a list of category names, and that is the fix rather than the tidy-up: the
      // limb half used to read `category === 'OBJECT' || category === 'ITEM'`, so VEHICLE — which
      // holds exactly OBJECT's `['structure', 'mechanism']` pair — joined this suite running only the
      // tile half. It passed, because the vehicle plans happen to name no limbs, and nothing said the
      // other half had stopped being asserted. A list of names cannot notice a seventh category; each
      // half has to be answered by something the seventh category is obliged to fill in.
      //
      // The two halves are derived from *different* things, and the reason is above each constant: a
      // category either admits anatomy or it does not, which the kinds table answers, while whether it
      // may draw an environment is what its own section 8 answers — and only that second one stopped
      // tracking the kinds table when INTERFACE took the tileset mode.
      //
      // `validateAllSheetPlans` does not make either redundant. `kind` is hand-assigned per entry, so
      // `{ text: 'Left leg ×1', kind: 'structure' }` satisfies the structural check and only the prose
      // net catches it — which is why the two run side by side.
      if (!PERMITTED_KINDS[category].includes('anatomy')) {
        expect(section).not.toMatch(LIMB_VOCABULARY);
      }
      if (BANS_AN_ENVIRONMENT.includes(category)) {
        expect(section).not.toMatch(ENVIRONMENT_VOCABULARY);
      }
    },
  );
});

describe('the reported failure: a CHARACTER asked for a tileset', () => {
  const CYBORG = 'Demon Horn ×2, Tail ×1';

  it('cannot be configured at all — the mode is not offered to a character', () => {
    const character = standardSubjectOf('CHARACTER');
    expect(supportsMode('CHARACTER', character, 'TILESET_MODULAR')).toBe(false);
    expect(
      directionalModeChoices('CHARACTER', character, DEFAULT_OUTPUT_CONFIG, []).map((choice) => choice.value),
    ).not.toContain('TILESET_MODULAR');
  });

  it('degrades to the category’s own sheet if such a pairing arrives from stored data', () => {
    // A preset or history row saved before the plans were split by category can still name it.
    expect(resolveMode('CHARACTER', standardSubjectOf('CHARACTER'), 'TILESET_MODULAR')).toBe(
      DEFAULT_MODE_FOR.CHARACTER,
    );
  });

  it('produces a humanoid sheet, not floors and walls', () => {
    const prompt = promptFor('CHARACTER', 'TILESET_MODULAR', CYBORG);

    // The exact strings from the malformed prompt.
    expect(prompt).not.toContain('Floor ×4');
    expect(prompt).not.toContain('Wall top');
    expect(prompt).not.toContain('Wall face');
    expect(prompt).not.toContain('Floor edge trim');
    expect(prompt).not.toContain('Every tile is seamless');
    expect(prompt).not.toContain('a continuous floor field');
    expect(prompt).not.toContain('a straight wall run');

    // And it is a character sheet instead.
    expect(prompt).toContain('Heads: front, front-three-quarter, right side, back-three-quarter, back');
    expect(prompt).toContain('Torsos: front, front-three-quarter, right side, back-three-quarter, back');
  });

  it('keeps the subject’s own additional anatomy, which was the only correct part of it', () => {
    // The degraded pairing is the five-view directional core, so the anatomy arrives the way that
    // sheet draws everything: each piece at each of the five facings, fifteen components in all.
    const prompt = promptFor('CHARACTER', 'TILESET_MODULAR', CYBORG);
    expect(prompt).toContain(
      '- Demon Horn ×2: front, front-three-quarter, right side, back-three-quarter, back.',
    );
    expect(prompt).toContain('- Tail ×1: front, front-three-quarter, right side, back-three-quarter, back.');
    expect(prompt).toContain('#### Additional Genuine Anatomy — 15');
  });
});

describe('an INTERFACE sheet may draw the frames it is made of', () => {
  /**
   * The second §4-requires/§8-forbids contradiction, found where the first one was fixed.
   *
   * Sections 0 and 8 both listed "frames, borders" among the things absent from the image entirely,
   * and this is the one category whose components *are* frames. Section 0's precedence rules did
   * answer it — section 4 outranks section 8, so the entry is still drawn — but the reading they
   * arrive at is a panel drawn with no edge, which is not a panel. Both bans now name a *placement*
   * rather than a shape, which is strictly more correct for the other six as well: a building's
   * window frame and an object's display cabinet were caught by the old wording too.
   */
  const flatten = (text: string): string => text.replace(/\s+/g, ' ');

  it('bans a frame drawn around the image or a component, not a frame that is one', () => {
    const prompt = promptFor('INTERFACE', 'SINGLE_DIRECTION_POSE_LIBRARY');
    expect(prompt).toContain('Panel or window frame ×1');

    const contract = sectionOf(prompt, 'NON-NEGOTIABLE OUTPUT CONTRACT');
    const exclusions = sectionOf(prompt, 'EXCLUSIONS');
    expect(flatten(contract)).toContain('no frame or border around the image or around a component');
    expect(flatten(exclusions)).toContain('frames or borders around the image or around a component');

    // The wording that shipped, in both sections. Named exactly, because a revert would otherwise
    // only surface as a sheet of panels with no edges.
    expect(flatten(prompt)).not.toContain('callouts, frames, borders');
  });

  it('says so in section 4, where the inventory is about to list one', () => {
    // Defence in depth, and the same argument as `CATEGORY_GUARD_TEXT` itself: the template wording
    // above is what makes the sheet possible, and this sentence is what makes the reasoning visible
    // at the point a reader meets the entry.
    expect(promptFor('INTERFACE', 'TILESET_MODULAR')).toContain(
      'are components — the subject of the sheet, not the annotation section 0 forbids',
    );
  });
});

describe('a BUILDING tileset is still a tileset', () => {
  it('keeps every tile the original inventory named', () => {
    const prompt = promptFor('BUILDING', 'TILESET_MODULAR');
    for (const tile of [
      'Floor ×4',
      'Wall top ×1, wall face ×1',
      'Wall top corners ×4',
      'Wall face corners ×4',
      'Floor edge trim ×2',
    ]) {
      expect(prompt).toContain(tile);
    }
    expect(prompt).toContain('a continuous floor field, a straight wall run');
  });

  it('no longer forbids in section 8 what it requires in section 4', () => {
    // The contradiction that shipped: the exclusion list was static, so a tileset was told to draw
    // floor tiles and then told floor tiles were absent from the image entirely.
    const prompt = promptFor('BUILDING', 'TILESET_MODULAR');
    const exclusions = sectionOf(prompt, 'EXCLUSIONS');

    expect(exclusions).not.toContain('floor tiles');
    expect(exclusions).toContain('Characters, creatures, vehicles');
  });

  it('still forbids scenery on a character sheet', () => {
    const exclusions = sectionOf(promptFor('CHARACTER', 'CORE_DIRECTIONAL_VARIANTS'), 'EXCLUSIONS');
    expect(exclusions).toContain('floor tiles');
  });
});

describe('the declared count is the inventory’s own length', () => {
  it.each(SHEETS)(
    '$category / $mode / $directions / $sheet',
    ({ category, subject, mode, directions, sheetIndex }) => {
      const prompt = promptFor(category, mode, 'Demon Horn ×2, Tail ×1', sheetIndex, directions, subject);
      // The pieces typed in, because ICON's overlay sheets list the ones the subject names — and three
      // after the library's fourteen are a second overlay sheet, so the name is read from that series.
      const typed = { ...subject, additional_anatomy: 'Demon Horn ×2, Tail ×1' };
      const sheet = sheetSeriesFor(category, typed, mode, directions)[sheetIndex]?.name;
      const expected = componentCountFor(
        category,
        typed,
        mode,
        directions,
        sheetIndex,
        [
          { name: 'Demon Horn', count: 2 },
          { name: 'Tail', count: 1 },
        ],
        null,
      );

      // Stated four times over; all four are the same sum or the sheet is silently wrong. The contract
      // agrees in number, since an icon set's last sheet can hold a single icon.
      expect(prompt).toContain(`Exactly ${componentTally(expected)}`);
      expect(prompt).toContain(`### Component inventory: ${sheet ?? ''} — ${String(expected)} in total`);
      expect(prompt).toContain(`Component count is exactly ${String(expected)}.`);
    },
  );
});

describe('every mode of the union is reachable from some category', () => {
  it('leaves no orphan mode that the studio can never produce', () => {
    // A mode in the union that no category claims would be dead weight in stored data and in the
    // parser that validates it.
    for (const mode of DIRECTIONAL_MODES) {
      const owners = SUBJECT_CATEGORIES.filter((category) =>
        modePlansOf(category).some((plans) => plans[mode] !== undefined),
      );
      expect(owners.length, `${mode} belongs to no category`).toBeGreaterThan(0);
    }
  });

  it('has a plan for every pairing it claims to support', () => {
    for (const category of SUBJECT_CATEGORIES) {
      for (const subject of assemblyBaseSubjectsOf(category)) {
        for (const mode of modesFor(category, subject)) {
          expect(plansFor(category, subject)[mode]).toBeDefined();
        }
      }
    }
  });
});

describe('every inventory line carries an identifier the manifest can use', () => {
  const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

  it('spells every label and every part name as a slug', () => {
    // Collected and asserted once rather than asserted per entry, so a failure lists every offender
    // and the sweep does not pay for thousands of passing assertions.
    const offenders = EVERY_PLAN.flatMap(({ category, mode, plan }) =>
      plan.groups
        .flatMap((group) => group.entries)
        .flatMap((entry) =>
          [entry.label, ...(entry.parts ?? [])]
            .filter((name) => !SLUG.test(name))
            .map((name) => `${category}/${mode}/${plan.name}: “${name}” in ${entry.text}`),
        ),
    );

    expect(offenders).toStrictEqual([]);
  });

  it('gives a line that names its parts exactly one name per component', () => {
    // `componentSlots` takes the names straight from `parts`, so a list of the wrong length makes the
    // name list a different length from the component count — which maps every sprite after the
    // divergence onto the wrong component, the failure the whole arrangement is arranged against.
    const offenders = EVERY_PLAN.flatMap(({ category, mode, plan }) =>
      plan.groups
        .flatMap((group) => group.entries)
        .filter((entry) => entry.parts !== undefined && entry.parts.length !== entry.count)
        .map((entry) => `${category}/${mode}/${plan.name}: ${entry.text}`),
    );

    expect(offenders).toStrictEqual([]);
  });

  it('never names two components of one plan the same thing', () => {
    // Stronger than the line-level check below, and it is the half `parts` made reachable: two lines
    // with distinct labels can still land on one name, and `componentSlots` would then rename the
    // second to `x-2` — a name that reads as the second copy of something rather than as the
    // collision it is.
    //
    // Asserted on `planSlots`, which is the expansion a pack writes *before* `uniqueSlotNames` runs.
    // Neither of the two nearer answers works: `componentSlots` applies that rename, so it guarantees the
    // property being checked here and the assertion could never fail; and walking `parts` alone
    // reaches 98 of the table's 418 entries, missing exactly the collision that is live — an
    // authored name landing on one another line *derives*, since the authoring convention puts
    // ordinals inside part names (`mounting-bracket-1`) and the derived branch produces that shape.
    for (const { category, mode, plan } of EVERY_PLAN) {
      const names = planSlots(plan);
      expect(new Set(names).size, `${category}/${mode}/${plan.name}: ${names.join(', ')}`).toBe(names.length);
    }
  });

  it('never names two lines of one plan the same thing', () => {
    // Within a plan a label is an identity: `componentSlots` suffixes it with a facing or an ordinal,
    // so two lines sharing one label produce two runs of the same names for different components.
    // Across plans they may repeat freely — a vehicle's `fittings` and an item's are not related.
    for (const { category, mode, plan } of EVERY_PLAN) {
      const labels = plan.groups.flatMap((group) => group.entries.map((entry) => entry.label));
      expect(new Set(labels).size, `${category}/${mode}/${plan.name}: ${labels.join(', ')}`).toBe(
        labels.length,
      );
    }
  });
});

/**
 * The counts a plan's prose states, checked against the entries those sentences describe.
 *
 * **The defect this exists for.** A plan's group intros and outros state figures its own entries
 * also state — `Fourteen tiles carrying the boundary`, `a sheet returning six fewer components`,
 * `The same eight variants as the left arm` — and every one of them was written out by hand beside
 * entries summing to the same number. Correct on the day, one edit from a prompt whose prose
 * contradicts its own inventory, and nothing read the words: the count assertion above checks the
 * three places the *compiler* writes the total and never looks at a sentence.
 *
 * The plans derive these now, so the drift is prevented rather than detected. What this suite adds
 * is the check that the derivation is still in place and still produces the figure the entries
 * carry, and it reaches that figure by a second path — summing the entries itself and spelling the
 * result from its own table. What that catches is a figure that *disagrees* with the entries — a
 * derivation replaced by a literal passes while the literal is still right, and fails on the next
 * count change, which is the moment the drift would otherwise reach a prompt.
 *
 * **The table is deliberately small and throws on a miss.** It holds the figures the plans actually
 * produce, so a count that changes to a value nobody has spelled stops the suite with a message
 * naming the number rather than quietly agreeing with whatever the plan now says.
 */
const FIGURE_WORDS: Readonly<Record<number, string>> = {
  1: 'one',
  2: 'two',
  3: 'three',
  4: 'four',
  5: 'five',
  6: 'six',
  7: 'seven',
  8: 'eight',
  9: 'nine',
  10: 'ten',
  11: 'eleven',
  12: 'twelve',
  13: 'thirteen',
  14: 'fourteen',
  15: 'fifteen',
  16: 'sixteen',
  21: 'twenty-one',
  26: 'twenty-six',
};

/** The figure as this suite spells it — its own table, so the check is not the plan's own arithmetic. */
function figureWord(count: number): string {
  const word = FIGURE_WORDS[count];
  if (word === undefined) {
    throw new Error(
      `No spelling for ${String(count)} — add it to FIGURE_WORDS and read the prose it lands in`,
    );
  }
  return word;
}

/** The same word opening a sentence. */
function figureWordCapitalised(count: number): string {
  const word = figureWord(count);
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/** Every standard sheet of one pairing, at the first direction set its category offers. */
function seriesOf(category: SubjectCategory, mode: DirectionalMode): readonly SheetPlan[] {
  const [directions] = CATEGORY_DIRECTION_SETS[category];
  return sheetSeriesFor(category, standardSubjectOf(category), mode, directions);
}

/** One sheet of a pairing, by the name its inventory heading carries. */
function sheetNamed(category: SubjectCategory, mode: DirectionalMode, name: string): SheetPlan {
  const plan = seriesOf(category, mode).find((sheet) => sheet.name === name);
  if (plan === undefined) throw new Error(`${category}/${mode} has no sheet named ${name}`);
  return plan;
}

/** One group of a sheet, by the heading it renders under. */
function groupNamed(plan: SheetPlan, heading: string | null): ComponentGroup {
  const group = plan.groups.find((candidate) => candidate.heading === heading);
  if (group === undefined) throw new Error(`${plan.name} has no group headed ${heading ?? '(none)'}`);
  return group;
}

/** What a group's entries are worth, summed here rather than taken from the app's own helper. */
function totalOf(group: ComponentGroup): number {
  return group.entries.reduce((total, entry) => total + entry.count, 0);
}

/** The one entry a group holds, where the group exists to carry a single mirrored line. */
function onlyEntryOf(group: ComponentGroup): ComponentEntry {
  const [entry] = group.entries;
  if (entry === undefined || group.entries.length !== 1) {
    throw new Error(
      `expected one entry under ${group.heading ?? '(none)'}, found ${String(group.entries.length)}`,
    );
  }
  return entry;
}

describe('no count in a plan’s prose contradicts the entries it describes', () => {
  it.each([
    { category: 'CHARACTER', mirrored: 'Right arm', from: 'Left arm', limb: 'the left arm' },
    { category: 'CHARACTER', mirrored: 'Right leg', from: 'Left leg', limb: 'the left leg' },
    {
      category: 'CREATURE',
      mirrored: 'Right forelimb',
      from: 'Left forelimb',
      limb: 'the left forelimb',
    },
    {
      category: 'CREATURE',
      mirrored: 'Right hindlimb',
      from: 'Left hindlimb',
      limb: 'the left hindlimb',
    },
  ] as const)('$category’s $mirrored states the total of $from', ({ category, mirrored, from, limb }) => {
    const plan = sheetNamed(category, 'CORE_DIRECTIONAL_VARIANTS', 'Articulation');
    const expected = totalOf(groupNamed(plan, from));
    const entry = onlyEntryOf(groupNamed(plan, mirrored));

    expect(entry.count).toBe(expected);
    expect(entry.text).toBe(
      `The same ${figureWord(expected)} variants as ${limb}, redrawn for the right side`,
    );
  });

  it('numbers EFFECT’s residue frames on from the length of its core run', () => {
    // The residue group continues the core group's own sequence, so the frame it opens on is the
    // core's length plus one. A frame added to the core and not carried here would tell the
    // generator to leave a gap in a run whose whole point is that it has none.
    const plan = sheetNamed('EFFECT', 'SINGLE_DIRECTION_POSE_LIBRARY', 'Frame sequence');
    const core = totalOf(groupNamed(plan, 'Core sequence'));
    const residue = groupNamed(plan, 'Residue and clearing');

    expect(residue.intro).toContain(`frame ${figureWord(core + 1)} follows frame ${figureWord(core)}`);
    expect(residue.outro).toContain(`returning ${figureWord(totalOf(residue))} fewer components`);
  });

  it('counts TERRAIN’s materials, its transition tiles, and the autotiler set they complete', () => {
    // Three sentences on this sheet count the same two lists, and the sixteen is the transitions plus
    // one primary per material — so a third material has to move all three together.
    const plan = sheetNamed('TERRAIN', 'TILESET_MODULAR', 'Blend set');
    const materials = groupNamed(plan, null);
    const transitions = groupNamed(plan, 'Transition set');
    const carried = totalOf(transitions);
    const joined = materials.entries.length;

    expect(materials.intro).toContain(`The ${figureWord(joined)} materials the set joins`);
    expect(transitions.intro).toContain(`${figureWordCapitalised(carried)} tiles carrying the boundary`);
    expect(transitions.intro).toContain(`complete the ${figureWord(carried + joined)} an autotiler indexes`);
    expect(transitions.outro).toContain(`The ${figureWord(joined)} pure tiles`);
  });

  it('states every ICON icon sheet’s grid from the icons it holds', () => {
    // The intro is the generator's map of the sheet — how many drawings, how many across and how many
    // down — so it is held to the entries under it on every icon sheet the starter set and the whole
    // catalogue build, a short last sheet included.
    for (const subject of [standardSubjectOf('ICON'), ...iconCatalogueSubjects()]) {
      // Every sheet but the overlay sheet, which closes the series.
      const iconSheets = sheetSeriesFor(
        'ICON',
        subject,
        'SINGLE_DIRECTION_POSE_LIBRARY',
        'SINGLE_FRONT',
      ).slice(0, -1);
      expect(iconSheets.length).toBeGreaterThan(0);
      for (const plan of iconSheets) {
        const icons = groupNamed(plan, null);
        const count = totalOf(icons);
        const across = Math.min(count, ICON_GRID_COLUMNS);
        const down = Math.ceil(count / ICON_GRID_COLUMNS);

        expect(count, plan.name).toBeLessThanOrEqual(ICONS_PER_SHEET);
        expect(icons.intro, plan.name).toContain(
          `${figureWordCapitalised(count)} ${count === 1 ? 'drawing' : 'drawings'}${count === 1 ? ', alone' : `, ${figureWord(across)} across and ${figureWord(down)} down`}`,
        );
      }
    }
  });

  it('states PORTRAIT’s expression count in the sentence a reader checks the delivery against', () => {
    const plan = sheetNamed('PORTRAIT', 'SINGLE_DIRECTION_POSE_LIBRARY', 'Expression set');
    const expressions = groupNamed(plan, null);

    expect(expressions.outro).toContain(
      `${figureWordCapitalised(totalOf(expressions))} competent portraits that are not recognisably one character`,
    );
  });

  it.each([
    { sheet: 'Capitals', heading: null, opens: 'Latin capitals, in this order' },
    { sheet: 'Lower case', heading: null, opens: 'Latin lower-case letters, in this order' },
    {
      sheet: 'Digits and sentence punctuation',
      heading: 'Digits',
      opens: 'Western Arabic digits, in this order',
    },
    {
      sheet: 'Digits and sentence punctuation',
      heading: 'Sentence punctuation',
      opens: 'marks a sentence is set with',
    },
    {
      sheet: 'Symbols and operators',
      heading: null,
      opens: 'printable ASCII characters the three sheets before this one do not carry',
    },
  ] as const)('counts the glyphs FONT’s $sheet sheet lists under $heading', ({ sheet, heading, opens }) => {
    const group = groupNamed(sheetNamed('FONT', 'SINGLE_DIRECTION_POSE_LIBRARY', sheet), heading);

    expect(group.intro).toContain(`The ${figureWord(totalOf(group))} ${opens}`);
  });
});

/**
 * Where a limb is drawn, as opposed to a trunk piece.
 *
 * Deliberately not `LIMB_VOCABULARY` above, which matches `pelvis` and `hindquarters` — both trunk
 * pieces, and both on the one sheet whose inventory has no limb at all. A probe that answered "yes"
 * there would make the property below vacuous exactly where the defect was.
 */
const LIMB_ENTRY = /\b(arms?|legs?|hands?|feet|foot|forelimbs?|hindlimbs?)\b/i;

describe('the trunk-termination paragraph is true on every sheet that carries it', () => {
  /** The three sheets a category emits it on, and its claim has to hold on all three. */
  const TRUNK_SHEETS = [
    { category: 'CHARACTER', mode: 'CORE_DIRECTIONAL_VARIANTS', sheet: 'Directional core' },
    { category: 'CHARACTER', mode: 'SINGLE_DIRECTION_POSE_LIBRARY', sheet: 'Pose library' },
    { category: 'CHARACTER', mode: 'CUTOUT_RIG_SINGLE_DIRECTION', sheet: 'Rig pieces' },
    { category: 'CREATURE', mode: 'CORE_DIRECTIONAL_VARIANTS', sheet: 'Directional core' },
    { category: 'CREATURE', mode: 'SINGLE_DIRECTION_POSE_LIBRARY', sheet: 'Pose library' },
    { category: 'CREATURE', mode: 'CUTOUT_RIG_SINGLE_DIRECTION', sheet: 'Rig pieces' },
  ] as const;

  /** Every group's `ends` on that sheet which is the paragraph, so a moved one fails rather than being skipped. */
  function terminationParagraphs(category: SubjectCategory, mode: DirectionalMode, sheet: string): string[] {
    return sheetNamed(category, mode, sheet)
      .groups.map((group) => group.ends ?? '')
      .filter((ends) => ends.includes('is a severed, isolated piece'));
  }

  it.each(TRUNK_SHEETS)('is emitted on $category’s $sheet sheet', ({ category, mode, sheet }) => {
    // The property below is vacuous if the paragraph has moved or been reworded out of recognition,
    // so its premise is asserted first rather than assumed.
    expect(terminationParagraphs(category, mode, sheet)).toHaveLength(1);
  });

  it.each(TRUNK_SHEETS)(
    'keeps every piece on $category’s $sheet sheet to its joins',
    ({ category, mode, sheet }) => {
      // The paragraph replaces section 4's generic one there (issue #402), and it names the trunk's joins
      // alone while the pose library and the rig list limb segments too, so its opening has to carry the
      // generic rule for every entry.
      for (const paragraph of terminationParagraphs(category, mode, sheet)) {
        expect(paragraph).toContain('never carrying a neighbouring piece past the join where the two meet');
      }
    },
  );

  it('has a sheet whose inventory lists no limb, which is what the old wording was false on', () => {
    // The reported defect: the paragraph read "has merged entries the inventory lists separately",
    // which is true of the pose library and the rig — both of which list the limbs — and false on
    // the directional core, whose inventory is the trunk alone. A real rule justified by a list that
    // sheet does not have. This pins the asymmetry, so the check below is answering something.
    const listsALimb = TRUNK_SHEETS.map(({ category, mode, sheet }) =>
      sheetNamed(category, mode, sheet)
        .groups.flatMap((group) => group.entries)
        .some((entry) => LIMB_ENTRY.test(entry.label) || LIMB_ENTRY.test(entry.text)),
    );

    expect(listsALimb).toStrictEqual([false, true, true, false, true, true]);
  });

  it.each(TRUNK_SHEETS)(
    'justifies the rule by the series rather than by $category’s $sheet own list',
    ({ category, mode, sheet }) => {
      for (const paragraph of terminationParagraphs(category, mode, sheet)) {
        expect(paragraph).toContain('on this sheet or on another of this series');
        expect(paragraph).not.toContain('the inventory lists separately');
      }
    },
  );
});

/**
 * The counts an entry's own line states, against the `count` beside it.
 *
 * `ComponentEntry.count` is carried rather than parsed back out of `text`, for the reason its own
 * docblock gives — a line reading `Wall top corners ×4` is one line and four components, and reading
 * the words to work that out is the arithmetic that used to be done twice. But the line still states
 * the figure, so the two can still disagree, and 117 of the 341 distinct lines state one this way
 * with nothing reading them — 111 with a `×N` marker, 10 with a bare integer, and 4 with both,
 * counted over every assembly base's plans as well as the standard ones. The group intros and outros
 * derive their counts now; an entry's text is authored, so this is what holds it to the number the
 * compiler will actually contract for.
 *
 * **Two notations, and both are checked.** A `×N` marker is the inventory's own, and where a line
 * carries several they enumerate its parts — `Fittings: handle ×1, latch or catch ×1, mounting
 * bracket ×2` is one line and four components — so they have to sum to the count. A bare integer is
 * the character and creature pose libraries' spelling, where a line either opens on its own total
 * (`8 left-arm articulation variants`) or lists its pieces (`1 head, 1 torso, 1 pelvis`), so either
 * the first equals the count or all of them sum to it.
 */
const CROSS_MARKER = /×(\d+)/g;

/**
 * A bare integer that is not a `×` marker and is followed by a space.
 *
 * The trailing `(?=\s)` is what keeps the codepoint lines out, and it is worth stating plainly
 * because the obvious reading of it is wrong: `Full stop — U+002E` is skipped because `002` is
 * followed by `E`, but `Exclamation mark — U+0021` and every `Digit 0`…`Digit 9` line are skipped
 * only because the figure ends the string. So the rule this encodes is **a figure at the end of a
 * line is never read**, and a line like `Wall segments 4` against a `count` of 5 would go unchecked.
 * None exists today; a new one would need this widened rather than trusted.
 */
const BARE_FIGURE = /(?:^|[^×\w])(\d+)(?=\s)/g;

/**
 * The one line whose `×` markers deliberately do not cover it, and why.
 *
 * `Slider track ×1, slider handle: at rest, held` is worth three components: one track, and a handle
 * drawn in two states. The marker prices the track alone and the handle is enumerated by naming its
 * states, which is how every unmarked line in the directory reads — so the markers sum to one where
 * the count is three, and the line is right. Adding `×2` to it would be rewriting prompt text to
 * suit a test rather than to say anything a generator does not already read off `at rest, held`.
 *
 * It buys the exemption at the cost of covering that line, which is the trade an exemption always
 * is. The guard below keeps it honest: an entry listed here that no longer needs it fails.
 */
const UNMARKED_REMAINDER = ['Slider track ×1, slider handle: at rest, held'];

/**
 * Every distinct inventory line the table produces, whatever pairing or direction set reaches it.
 *
 * Keyed on the text because the directional plans are functions of the chosen facings, so one
 * authored line arrives once per set — deduplicating keeps a failure report readable without
 * narrowing what is walked.
 */
function everyEntryText(): readonly ComponentEntry[] {
  const seen = new Map<string, ComponentEntry>();
  for (const { category, subject, mode, directions } of EVERY_SERIES) {
    for (const plan of sheetSeriesFor(category, subject, mode, directions)) {
      for (const entry of plan.groups.flatMap((group) => group.entries)) {
        if (!seen.has(entry.text)) seen.set(entry.text, entry);
      }
    }
  }
  return [...seen.values()];
}

/** The figures a line states in one notation. */
function figuresIn(text: string, pattern: RegExp): number[] {
  return [...text.matchAll(pattern)].map(([, digits]) => Number(digits));
}

/** Whether this line's `×` markers account for its count. */
function crossMarkersAgree(entry: ComponentEntry): boolean {
  const markers = figuresIn(entry.text, CROSS_MARKER);
  if (markers.length === 0) return true;
  return markers.reduce((total, marker) => total + marker, 0) === entry.count;
}

describe('an inventory line states the count the compiler contracts for', () => {
  it('reads a corpus rather than a handful', () => {
    // Every check below filters this list, so a walk that returned nothing would pass all of them
    // while reading no inventory at all.
    expect(everyEntryText().length).toBeGreaterThan(300);
  });

  it('sums every ×N marker on a line to that line’s own count', () => {
    const offenders = everyEntryText()
      .filter((entry) => !UNMARKED_REMAINDER.includes(entry.text))
      .filter((entry) => !crossMarkersAgree(entry))
      .map((entry) => `${entry.text} [count ${String(entry.count)}]`);

    expect(offenders).toStrictEqual([]);
  });

  it('reads every bare figure on a line as its total or as one of its pieces', () => {
    const offenders = everyEntryText()
      .filter((entry) => {
        const figures = figuresIn(entry.text, BARE_FIGURE);
        if (figures.length === 0) return false;
        const summed = figures.reduce((total, figure) => total + figure, 0);
        return summed !== entry.count && figures[0] !== entry.count;
      })
      .map((entry) => `${entry.text} [count ${String(entry.count)}]`);

    expect(offenders).toStrictEqual([]);
  });

  it('still has a line behind the exemption it grants', () => {
    // An exemption that has stopped suppressing anything is a hole: it reads as a standing
    // permission while covering nothing. Each entry earns its place by still being a line the rule
    // above would otherwise report.
    const exercised = UNMARKED_REMAINDER.filter((text) => {
      const entry = everyEntryText().find((candidate) => candidate.text === text);
      return entry !== undefined && !crossMarkersAgree(entry);
    });

    expect(exercised).toStrictEqual(UNMARKED_REMAINDER);
  });
});
