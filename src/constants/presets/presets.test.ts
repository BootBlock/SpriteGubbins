import { describe, expect, it } from 'vitest';
import { parseAdditionalAnatomy } from '../../utils/additionalAnatomy.ts';
import { componentCountFor, sheetCountFor } from '../../utils/componentSet.ts';
import { statesAssembledSize } from '../../utils/componentTargetSize.ts';
import { withCompanionOutputs } from '../../utils/imageConfig.ts';
import { generatePrompt } from '../../utils/promptCompiler.ts';
import type { PresetArchetype } from '../../types/preset.ts';
import { CATEGORY_OPTIONS } from '../categories/index.ts';
import { contradictionsIn } from '../categories/exclusionElements.ts';
import { letteringAskedFor } from '../categories/letteringMarks.ts';
import { modesAgreeingWith } from '../categories/modeBoundOptions.ts';
import { DEFAULT_OUTPUT_CONFIG } from '../output/index.ts';
import {
  lightingDescription,
  PRACTICAL_COMPONENT_CEILING,
  resolveCameraElevation,
} from '../promptText/index.ts';
import { PRESETS } from './index.ts';

/**
 * Every preset has to compile, and the Unsung Saviour three have to keep carrying the numbers the
 * game's own art contract fixes — this is the test that catches a preset drifting away from the
 * project it was written for.
 */

/**
 * What a preset compiles to in a studio nobody has touched.
 *
 * A preset holds the image alone, so the two companion outputs have to come from somewhere to
 * compile at all — and the studio's own defaults are the honest choice: they are what a reader who
 * loads this preset and copies the prompt actually gets.
 */
function promptFor(preset: PresetArchetype): string {
  return generatePrompt(
    preset.category,
    preset.subject,
    withCompanionOutputs(preset.output, DEFAULT_OUTPUT_CONFIG),
  );
}

/**
 * What a built-in's description has to be, mechanically.
 *
 * A floor rather than a target, on the same argument as the guidance in `constants/tooltips`: the
 * failure this catches is a preset added with `description: 'A knight'`, which looks covered from
 * the outside and says nothing the name did not.
 *
 * The ceiling is what `PresetCard`'s clamp was then set from — six lines of about forty characters
 * at the narrowest the card ever gets — so the two move together and in that order. A description
 * written past this one is not shown in full anywhere, which is worse than a shorter one.
 */
const SHORTEST_USEFUL_DESCRIPTION = 60;
const LONGEST_READABLE_DESCRIPTION = 220;

/**
 * The nouns a preset's target-size value uses for the quantity it is pricing, split by which quantity
 * that is.
 *
 * The value is free text, so nothing parses it in the app — but a preset author naming a quantity in
 * it is stating the same fact the preset's own sheet plan declares as `SheetPlan.targetQuantity`, and
 * two statements of one fact drift. `Platformer Side Runner` writing `32 × 48 px per frame cell` on a
 * sheet the app then told the generator was a component size is exactly that drift, and it is what
 * issue #149 was opened about.
 *
 * **The two lists divide on what the noun names, and the word *cell* is the tell.** A component-side
 * value names the component itself — a tile, a bay, a band, a badge, a portrait, an animation frame,
 * a button slice. An assembly-side value names the **cell one assembled subject occupies**: `per
 * cell` on an OBJECT part library whose entries are a housing, a base and a hatch, `per icon cell` on
 * an ITEM part library whose entries are a grip and a shaft, `per frame cell` on a character pose
 * library. None of those sheets draws anything a reader would price at the stated size; each draws
 * the pieces of the one thing that fills the cell. So the longer `… cell` phrase is matched before
 * the bare noun it ends in — `per frame cell` before `per frame`, `per icon cell` before `per cell`.
 *
 * A value that names a quantity and matches neither list fails as well, so a new wording has to be
 * classified rather than slipping through unchecked — which is the half a phrase list of this kind
 * loses first. A **bare** pair like `16 × 32 px` names no quantity at all and is left alone: seven of
 * the art-style presets carry one, and the studio's own label is what tells their reader which
 * quantity the box is asking for.
 */
const ASSEMBLED_NOUNS = ['assembled', 'per figure', 'per frame cell', 'per icon cell', 'per cell'];
const COMPONENT_NOUNS = [
  'per tile',
  'per bay',
  'per band',
  'per frame',
  'per badge',
  'per icon',
  'per button slice',
  'per portrait',
];

describe('every shipped preset', () => {
  it('has a unique id', () => {
    const ids = PRESETS.map((preset) => preset.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(PRESETS.filter((preset) => preset.output.spriteTargetSize !== ''))(
    '$name prices the quantity its own sheet states',
    (preset) => {
      const value = preset.output.spriteTargetSize.toLowerCase();
      if (!/assembled|\bper\s/u.test(value)) return;

      // `per frame cell` and `per icon cell` both end in a noun the other list also holds, so the
      // longer phrase is tested first and the shorter one only where it did not match.
      const assembled = ASSEMBLED_NOUNS.some((noun) => value.includes(noun));
      const component = !assembled && COMPONENT_NOUNS.some((noun) => value.includes(noun));
      expect(assembled || component, `no classified quantity in “${preset.output.spriteTargetSize}”`).toBe(
        true,
      );
      expect(
        statesAssembledSize(
          preset.category,
          preset.subject,
          preset.output.directionalMode,
          preset.output.directions,
          preset.output.sheetIndex,
        ),
      ).toBe(assembled);
    },
  );

  it.each(PRESETS)('$name describes itself at a length its card can carry', (preset) => {
    expect(preset.description.length).toBeGreaterThanOrEqual(SHORTEST_USEFUL_DESCRIPTION);
    expect(preset.description.length).toBeLessThanOrEqual(LONGEST_READABLE_DESCRIPTION);
  });

  it.each(PRESETS)('$name describes itself in prose, punctuated as the app is', (preset) => {
    // A sentence shown to a stranger, not a label — and set with the same typographic apostrophes
    // and quotes as every other string in the bundle. A straight one is the tell that a line was
    // pasted in from somewhere else rather than written here.
    expect(preset.description).toMatch(/^[A-Z“]/);
    expect(preset.description.endsWith('.')).toBe(true);
    expect(preset.description.trim()).toBe(preset.description);
    expect(preset.description).not.toMatch(/ {2}/);
    expect(preset.description).not.toContain("'");
    expect(preset.description).not.toContain('"');
  });

  it('never describes two presets with the same sentence', () => {
    // The copy-paste that leaves one preset describing another. It is invisible in review, because
    // each card reads correctly on its own — and the library is where a reader goes to tell fifty
    // similar configurations apart.
    const byDescription = new Map<string, string[]>();
    for (const preset of PRESETS) {
      byDescription.set(preset.description, [...(byDescription.get(preset.description) ?? []), preset.name]);
    }

    expect([...byDescription.values()].filter((names) => names.length > 1)).toEqual([]);
  });

  it.each(PRESETS)('$name spells a pooled value the way its pool spells it', (preset) => {
    // The gap this closes: re-casing an option pool leaves every preset that names the old spelling
    // behind, and nothing notices. The combo boxes are unfiltered, so the preset still loads and
    // still compiles — it just puts the retired spelling into section 1 verbatim, which is the exact
    // inconsistency the re-casing set out to remove. All eight of the options fixed for #43 were
    // pinned in a preset as well as offered in a pool.
    //
    // Case-insensitive equality is the whole test, and deliberately not membership: a preset may
    // legitimately carry free text no pool offers, and sixty-two of them do — `Domed lid over a
    // banded body` is a worked example's own wording, in sentence case because a user typed it
    // rather than chose it. A value that matches a pooled option in every respect *but* case is not
    // that; it is the pool's own value, misspelled.
    const fields = CATEGORY_OPTIONS[preset.category].fields;

    for (const field of fields) {
      const value = preset.subject[field.key];
      if (value === '' || field.options.includes(value)) continue;

      const pooled = field.options.find((option) => option.toLowerCase() === value.toLowerCase());
      expect(
        pooled,
        `${preset.name} writes ${field.key} as "${value}", where the pool offers "${String(pooled)}"`,
      ).toBeUndefined();
    }
  });

  it.each(PRESETS)('$name stands its camera where its own projection can stand', (preset) => {
    // A preset writes a projection and an elevation, which are two statements about one camera — and
    // all but the angled-overhead projection fix the elevation, so a hand-written pair can name a
    // camera that projection cannot be drawn at. Nothing would fail: `resolveCameraElevation` moves
    // the figure on the way to the prompt, and the preset would load showing one camera and compile
    // to another. Most of these read the figure straight off `DEFAULT_CAMERA_ELEVATIONS`, which
    // cannot be wrong; this is for the ones that write a number.
    const { projection, cameraElevation } = preset.output;
    expect(resolveCameraElevation(projection, cameraElevation), preset.name).toBe(cameraElevation);
  });

  it.each(PRESETS)('$name compiles with no leftover marker and no placeholder token', (preset) => {
    const prompt = promptFor(preset);
    expect(prompt).not.toMatch(/\[(?:DEFINE|OPTIONAL|IF):|\[\/IF\]|\[N\]/);
    expect(prompt).not.toContain('DEFINED');
    // The category is stated in the title of the specification, and in the first sentence of a Midjourney
    // brief and of an Ideogram caption.
    expect(prompt).toContain(
      preset.output.targetModel === 'MIDJOURNEY'
        ? `A sprite sheet of game assets, category ${preset.category.toLowerCase()}, drawn `
        : preset.output.targetModel === 'IDEOGRAM'
          ? `A sprite sheet of game assets, category ${preset.category.toLowerCase()}:`
          : `# MODULAR SPRITE-SHEET SPECIFICATION — ${preset.category}`,
    );
  });

  it.each(PRESETS)(
    '$name stays inside what one generation delivers, on every sheet it asks for',
    (preset) => {
      // The mode counts alone are checked in `promptCompiler.test.ts`; this checks the number a
      // preset *actually* asks for, which its additional anatomy adds to. A mode already at the
      // ceiling has no headroom, and 111 components was deleted outright for exactly this reason —
      // a request past the ceiling comes back as a plausible subset with the rest merged or dropped.
      //
      // **Every sheet of the series, not the one the preset names.** The ceiling bounds a single
      // generation and a pairing is more than one, so asking about `output.sheetIndex` alone — which
      // is nought for every built-in — left the rest of the deliverable unheld. The sheets it skipped
      // are not reliably the cheaper ones: an eight-compass core arrives as two chunks that *each*
      // carry the subject's anatomy, redrawn at their own four facings, and the second chunk is the
      // one nobody thinks to count.
      //
      // **The preset's own `clothing` too, for the same reason its anatomy is read.** Two shipped
      // presets pin the value their category offers for *the subject has none of this* — a bare
      // unclad gunship and a plain-trimmed mobile UI kit — and their sheets no longer draw the
      // entries that value declines. A `''` here would price a plan neither prompt asks for; the
      // direction happens to be conservative, so it could not have let a real overrun through, but
      // the assertion would have stopped measuring the preset.
      const anatomy = parseAdditionalAnatomy(preset.subject.additional_anatomy);
      const sheets = sheetCountFor(
        preset.category,
        preset.subject,
        preset.output.directionalMode,
        preset.output.directions,
      );

      for (let sheetIndex = 0; sheetIndex < sheets; sheetIndex += 1) {
        expect(
          componentCountFor(
            preset.category,
            preset.subject,
            preset.output.directionalMode,
            preset.output.directions,
            sheetIndex,
            anatomy,
            preset.output.rigContract,
          ),
          `${preset.name} exceeds the practical ceiling on sheet ${String(sheetIndex + 1)} of ${String(sheets)}`,
        ).toBeLessThanOrEqual(PRACTICAL_COMPONENT_CEILING);
      }
    },
  );

  it.each(PRESETS)('$name does not ban an element its own fields ask for', (preset) => {
    // Section 0 ranks the two and section 8 restates it, so a preset holding both halves of a
    // pairing does not read ambiguously — it reads as an instruction to draw the thing and then a
    // later one to remove it. Four shipped configurations did, the studio's own opening state among
    // them: a `Holstered Sidearm & Pouch` under `No weapons`, a `Cloak` under `No cape`, `Mounted
    // Energy Cannons` under `No weapons`, and a `Monocular Cyber Eye` under `No facial features`. A
    // fifth, a `Shared Backing` under a ban on the plate behind the icon, was answered at the pool
    // instead: ICON offers no layered backing now, because no sheet drew one (issue #292).
    //
    // None of them shared a word between its two halves — `sidearm` against `weapons`, `cloak`
    // against `cape` — which is why a bare sweep over the library reported nothing and all of them
    // had to be found by reading. `EXCLUDED_ELEMENTS` is where that reading is written down, and
    // `categories/exclusionElements.test.ts` is what holds it against the pools.
    const contradictions = contradictionsIn(preset.subject).map(
      ({ element, field, value, term }) => `${field} “${value}” asks for a ${element} (${term})`,
    );

    expect(contradictions, `${preset.name} cancels itself: “${preset.subject.exclusions}”`).toEqual([]);
  });

  it.each(PRESETS)('$name asks for no lettering its own contract forbids', (preset) => {
    // The neighbouring defect, one level up: section 0 bans text on every category but FONT, and
    // that ban is in the template rather than in any pool, so nothing connected it to the values a
    // preset pins. Six shipped presets named unit numbers, serial numbers, stencils or graffiti
    // under it — three vehicles, two machines and a rifle — and each compiled a prompt asking for a
    // marking its own opening section removed. `categories/letteringMarks.ts` is where the words are
    // written down, and its suite is what holds them against the pools these values are drawn from.
    const asking = letteringAskedFor(preset.category, preset.subject).map(
      ({ field, value, term }) => `${field} “${value}” asks for lettering (${term})`,
    );

    expect(asking, `${preset.name} asks for what section 0 bans`).toEqual([]);
  });

  it.each(PRESETS)('$name pins no value its own sheet mode contradicts', (preset) => {
    // The preset half of issue #280, for every field but the assembly base. A preset writes its subject
    // and its sheet mode side by side, so a value only some of its category's sheets agree with is a
    // claim about the mode as well — a BACKGROUND layer library built as `Short Repeat, One Screen Wide`
    // would be asked to repeat what that sheet draws once. `categories/modeBoundOptions.ts` is where
    // those ties are written down, and its suite holds them against the pools. A base's modes are its
    // plan table in `sheetPlans/assemblyBases.ts`, which `presetCoverage.test.ts` holds every preset to
    // through `supportsMode` — the check that now catches *Cyberpunk HUD State Library* asking a state
    // library, which cuts no slice, for a three-slice stretch.
    const mode = preset.output.directionalMode;
    const contradicted = CATEGORY_OPTIONS[preset.category].fields.flatMap((field) => {
      const value = preset.subject[field.key];
      const modes = modesAgreeingWith(preset.category, field.key, value);
      return modes === null || modes.includes(mode)
        ? []
        : [`${field.key} “${value}” agrees only with ${modes.join(' and ')}`];
    });

    expect(contradicted, `${preset.name} is a ${mode} sheet`).toEqual([]);
  });

  it.each(PRESETS)('$name leaves the companion outputs to the user', (preset) => {
    // The type says a preset holds the image alone, and structural typing means the type alone
    // cannot enforce it: a whole `OutputConfig` spread into `output` type-checks, and would ship an
    // archetype with an opinion about whether *this* reader wants a component map handed back.
    expect(Object.keys(preset.output)).not.toContain('emitComponentMap');
    expect(Object.keys(preset.output)).not.toContain('emitPromptFeedback');
  });
});

describe('the Unsung Saviour presets', () => {
  const characterRig = PRESETS.find((preset) => preset.id === 'us-character-rig');
  const creatureRig = PRESETS.find((preset) => preset.id === 'us-creature-rig');
  const tileset = PRESETS.find((preset) => preset.id === 'us-tileset-3q');

  it('carries the character rig’s contract into the prompt', () => {
    if (!characterRig) throw new Error('the Unsung Saviour character rig preset should ship.');
    const prompt = promptFor(characterRig);

    expect(prompt).toContain('48 × 96 px assembled');
    expect(prompt).toContain('- Camera elevation: 30° above the horizon');
    expect(prompt).toContain('flat magenta #FF00FF');
    expect(prompt).toContain('## 5. CUT-OUT RIG REQUIREMENTS');
    // Pinned exactly, because nothing in this repository can check it against its source: these are
    // that game's own gear slots, declared in `character_pool_manager.gd`, and the rig contract this
    // app imports carries body slots alone. Issue #303 found `hand_left, hand_right` here, naming
    // nothing that game has, and only a reader of both repositories caught it.
    expect(prompt).toContain('head, chest, back, hands, weapon_main, weapon_offhand');
    expect(prompt).toContain(
      `Exactly ${String(componentCountFor('CHARACTER', characterRig.subject, 'CUTOUT_RIG_SINGLE_DIRECTION', 'EIGHT_COMPASS', 0, [], null))} components`,
    );
  });

  it('keeps flat neutral albedo, which the game’s renderer depends on', () => {
    if (!characterRig) throw new Error('the Unsung Saviour character rig preset should ship.');
    // Load-bearing: the engine lights actors with CanvasModulate and Light2D and draws its own
    // shadows, so baked directional lighting would fight both.
    expect(characterRig.output.lightingModel).toBe('FLAT_NEUTRAL_ALBEDO');
    expect(promptFor(characterRig)).toContain(
      lightingDescription(characterRig.output.renderStyle, 'FLAT_NEUTRAL_ALBEDO', characterRig.category),
    );
  });

  it('gives the creature rig no sockets, because enemies do not wear player gear', () => {
    if (!creatureRig) throw new Error('the Unsung Saviour creature rig preset should ship.');
    expect(creatureRig.output.sockets).toBe('');
    expect(promptFor(creatureRig)).not.toContain('Attachment sockets');
  });

  it('carries the tileset’s contract into the prompt', () => {
    if (!tileset) throw new Error('the Unsung Saviour tileset preset should ship.');
    const prompt = promptFor(tileset);

    expect(prompt).toContain('48 × 48 px per tile');
    expect(prompt).toContain('Seamless tiling');
    expect(prompt).toContain(
      `Exactly ${String(componentCountFor('BUILDING', tileset.subject, 'TILESET_MODULAR', 'SINGLE_FRONT', 0, [], null))} components`,
    );
    // Not articulated, so neither rig section appears — named by their headings rather than by the
    // number, which the assembly capability takes once the rig section is dropped.
    expect(prompt).not.toContain('CUT-OUT RIG REQUIREMENTS');
    expect(prompt).not.toContain('RIGID SEGMENTS AND PIVOTS');
  });
});
