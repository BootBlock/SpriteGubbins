import { describe, expect, it } from 'vitest';
import { NO_ADDITIONAL_ANATOMY } from '../constants/anatomy.ts';
import { defaultSubjectFor } from '../constants/categories/index.ts';
import { HARDWARE_PROFILES } from '../constants/hardware/index.ts';
import { CATEGORY_DIRECTION_SETS } from '../constants/categoryDirectionSets.ts';
import { resolveAspectRatio } from '../constants/categoryAspectRatios.ts';
import { CATEGORY_PROJECTIONS } from '../constants/categoryProjections.ts';
import { DEFAULT_OUTPUT_CONFIG } from '../constants/output/index.ts';
import { PALETTES } from '../constants/palettes/index.ts';
import {
  modesFor,
  resolveMode,
  resolveRigMode,
  sheetPlanFor,
  sheetSeriesFor,
} from '../constants/sheetPlans/index.ts';
import { styleReferenceFor } from '../constants/styleReferences/index.ts';
import { TARGET_MODELS } from '../constants/models.ts';
import { DEFAULT_PRESET, PRESETS } from '../constants/presets/index.ts';
import { NATIVE_GRID_HEADING, ONE_SIDED_FEATURES_HEADING } from '../constants/promptTemplate.ts';
import * as promptText from '../constants/promptText/index.ts';
import { DEFAULT_CAMERA_ELEVATIONS } from '../constants/promptText/index.ts';
import { PROJECTIONS } from '../types/rendering.ts';
import {
  ASPECT_RATIOS,
  BACKGROUND_KEYS,
  DIRECTION_SETS,
  DIRECTIONAL_MODES,
  HARDWARE_PROFILE_IDS,
  PALETTE_IDS,
  RENDER_STYLES,
  RESOLUTION_PROFILES,
  RIG_MODES,
  STYLE_REFERENCE_IDS,
  SURFACE_DETAILS,
  TARGET_MODEL_IDS,
} from '../types/output.ts';
import type { AspectRatio, DirectionalMode, OutputConfig } from '../types/output.ts';
import type { DirectionSet } from '../types/rendering.ts';
import { assemblyBaseSubjectsOf, standardSubjectOf } from '../test/assemblyBaseSubjects.ts';
import { assemblyBaseCases } from '../test/assemblyBaseCases.ts';
import { renderContractOf, sectionOf } from '../test/promptSections.ts';
import { resolvedSheetAddress } from '../test/resolvedSheetAddress.ts';
import { sheetIndicesOf } from '../test/sheetIndicesOf.ts';
import { SPECIFICATION_TARGET_IDS } from '../test/specificationTargets.ts';
import { SUBJECT_CATEGORIES, SUBJECT_FIELD_KEYS } from '../types/subject.ts';
import type { SubjectCategory, SubjectDefinition, SubjectFieldKey } from '../types/subject.ts';
import { generatePrompt } from './promptCompiler.ts';
import { sheetFacts } from './promptFacts.ts';
import { countWords, estimateTokens } from './promptMetrics.ts';
import { sheetBatch } from './sheetBatch.ts';
import { sheetDirections } from './sheetDirections.ts';
import { sheetRuns } from './sheetRuns.ts';
import { styleReferencePatch } from './styleReferencePatch.ts';
import { BACKGROUND_KEY_COLORS } from '../constants/backgroundKeyColors.ts';
import { fromHex } from './imageData.ts';
import { keyReaches } from './keyReach.ts';
import { iconPickId } from './iconPickId.ts';
import { cataloguePicks } from '../constants/iconCatalogue/cataloguePicks.ts';

/** Two blank lines: what a block joined from a part that turned out to be empty leaves behind. */
const BLANK_PARAGRAPH = '\n\n\n';

/** Section 2's palette block, from its heading to the next heading or rule. */
function paletteBlock(prompt: string): string {
  const start = prompt.indexOf('### Palette — ');
  if (start === -1) return '';
  const rest = prompt.slice(start + 1);
  const end = rest.search(/\n(?:#{2,3} |---)/);
  return end === -1 ? rest : rest.slice(0, end);
}

/** The entries a palette block lists, in order — the lines made of nothing but hex. */
function listedEntries(block: string): readonly string[] {
  return block
    .split('\n')
    .filter((line) => /^#[0-9A-F]{6}(?: {2}#[0-9A-F]{6})*$/.test(line))
    .flatMap((line) => line.split('  '));
}

/**
 * The compiler is the app. Everything else is a way of choosing its arguments, so these tests assert
 * on what the generated prompt actually *says* — a check that it is merely a non-empty string would
 * pass for every way this can go wrong.
 *
 * Two responsibilities have their own files rather than living here, because this one had grown into
 * all three: `componentSet.test.ts` holds the component-count arithmetic and the five readers that
 * must agree on it, and `constants/promptTemplate.test.ts` holds the template document's own
 * integrity. What is left is what the compiler *says* for a given studio state.
 */

const SUBJECT = DEFAULT_PRESET.subject;
const OUTPUT = DEFAULT_OUTPUT_CONFIG;

function withOutput(overrides: Partial<OutputConfig>): OutputConfig {
  return { ...OUTPUT, ...overrides };
}

/**
 * Section 5's plural depth-order heading, which appears exactly when the body is a line per facing.
 *
 * Named once because two assertions read it and because the point of the check is the *pairing* with
 * `depthOrder`'s own answer, not the wording — a heading reworded in the template and here still has
 * to appear under the same conditions.
 */
const PER_DIRECTION_DEPTH_HEADING = '### Depth order for each direction this sheet covers';

/** Every field cleared — the case v1 filled with `DEFINED` tokens. */
const EMPTY_SUBJECT: SubjectDefinition = Object.fromEntries(
  SUBJECT_FIELD_KEYS.map((key) => [key, '']),
) as Record<SubjectFieldKey, string>;

/** Every marker the five template passes consume, none of which may survive into a compiled prompt. */
const MARKER = /\[(?:DEFINE|OPTIONAL|IF|SECTION|SEC):|\[\/IF\]|\[N\]/;

describe('generatePrompt — the subject', () => {
  it('writes every stated subject field into the prompt', () => {
    const prompt = generatePrompt('CHARACTER', SUBJECT, OUTPUT);
    for (const value of Object.values(SUBJECT)) {
      // `NONE` is the one value that deliberately does not reach the prompt: it states that there is
      // no additional anatomy, and the way to state that is to say nothing. See the block below.
      if (value === NO_ADDITIONAL_ANATOMY) continue;
      expect(prompt, `subject value "${value}" is missing from the prompt`).toContain(value);
    }
  });

  it('names the category in the heading and in the definition block', () => {
    const prompt = generatePrompt('BUILDING', SUBJECT, OUTPUT);
    expect(prompt).toContain('# MODULAR SPRITE-SHEET SPECIFICATION — BUILDING');
    expect(prompt).toContain('- Category: BUILDING');
  });

  it('omits a cleared field entirely rather than naming it as undecided', () => {
    // The defect this template was rewritten for. `DEFINED` is a content-shaped token in the
    // highest-weighted section: a generator reading `Species: DEFINED` either ignores the line or
    // treats "DEFINED" as a descriptor to satisfy. An absent line says "you decide" precisely.
    const prompt = generatePrompt('CHARACTER', { ...SUBJECT, species: '' }, OUTPUT);

    expect(prompt).not.toContain('Species / Archetype');
    expect(prompt).not.toContain('DEFINED');
    // The fields that are still set must survive the removal.
    expect(prompt).toContain(`- Role / Class: ${SUBJECT.role}`);
  });

  it('leaves no DEFINED token and no ragged blank lines for a wholly empty subject', () => {
    const prompt = generatePrompt('CHARACTER', EMPTY_SUBJECT, OUTPUT);

    expect(prompt).not.toContain('DEFINED');
    expect(prompt).toContain('- Category: CHARACTER');
    // Fifteen optional lines removed in a row is exactly where a ladder of blank lines appears, and
    // that is what makes a generated prompt look broken.
    expect(prompt).not.toMatch(/\n\n\n/);
  });

  it('leaves no ragged blank lines for a fully populated subject either', () => {
    expect(generatePrompt('CHARACTER', SUBJECT, OUTPUT)).not.toMatch(/\n\n\n/);
  });

  it('states outright that an absent attribute is the generator’s to choose', () => {
    // Absence has to be *declared*, or it is merely silent — and silence is what a model fills in.
    expect(generatePrompt('CHARACTER', EMPTY_SUBJECT, OUTPUT)).toContain(
      '**An attribute that is absent from this list is yours to decide**',
    );
  });

  it('names the separately-counted field by the label its own category gives it', () => {
    // Section 1's "painted onto the component it sits on" rule excepts what a paragraph below it
    // names, and each such paragraph has to name the line it excepts — otherwise a reader cannot
    // tell which of the fifteen attributes above section 4 counts separately. So the sentence takes
    // the same per-category label the line does: *Attached Modules* on a vehicle, not "anatomy".
    const vehicle = generatePrompt(
      'VEHICLE',
      { ...defaultSubjectFor('VEHICLE'), additional_anatomy: 'Missile Pod ×2' },
      OUTPUT,
    );

    expect(vehicle).toContain('- Attached Modules: Missile Pod ×2');
    expect(vehicle).toContain('**Attached Modules** is excepted');
    expect(vehicle).not.toContain('anatomical');
  });

  it('draws section 0’s scale example from components this sheet actually holds', () => {
    // "One consistent scale across every component" is abstract, and the clause after the colon is
    // what makes it land — so it was a hand and a torso for all six categories, telling a vehicle
    // sheet to keep in proportion two things it has neither of. Filing it by category left the same
    // defect one level down: a CHARACTER directional core draws heads, torsos and pelvises and was
    // still asked for a hand in proportion to a torso.
    //
    // Resolved here the way the compiler resolves it — through the pairing this configuration
    // actually reaches — exactly as the resolution-profile frame below is. An example written out
    // here instead would be a second copy of the plans rather than a claim about them.
    for (const category of SUBJECT_CATEGORIES) {
      const plan = sheetPlanFor(
        category,
        defaultSubjectFor(category),
        resolveMode(category, defaultSubjectFor(category), OUTPUT.directionalMode),
        OUTPUT.directions,
        OUTPUT.sheetIndex,
      );
      const prompt = generatePrompt(category, defaultSubjectFor(category), OUTPUT);
      expect(prompt, category).toContain(
        `One consistent scale across every component: ${plan.scaleExample}.`,
      );
    }

    // The reported instance, and the one a category key could not answer: the maintainer's own
    // primary configuration draws no hand on either kind of sheet its ten-sheet series holds, and
    // each of them now names a pair it does draw.
    const eightCompass = (sheetIndex: number) =>
      generatePrompt('CHARACTER', defaultSubjectFor('CHARACTER'), {
        ...OUTPUT,
        directions: 'EIGHT_COMPASS',
        sheetIndex,
      });

    expect(eightCompass(0)).toContain('a head drawn beside the torso it joins');
    expect(eightCompass(0)).not.toContain('a hand drawn beside');
    expect(eightCompass(2)).toContain('a hand drawn beside an upper leg');
    expect(eightCompass(2)).not.toContain('beside a torso');
  });

  it('prices section 2’s resolution profile in the unit this sheet is drawn in', () => {
    // The same defect one section further down, and the one section 0's example was fixed without:
    // all three scale-bearing profiles stated their range against "a full figure", so a FONT sheet of
    // twenty-six glyphs and a TERRAIN blend set of twenty-three tiles were each measured against a
    // subject they cannot hold. `RETRO_16_BIT` is the rung that still names the sheet's unit; the two
    // share rungs name the largest component, which every sheet has.
    //
    // Resolved through the pairing this configuration actually reaches, as section 0's example above
    // is — the unit is the sheet's, so a category key cannot say what it should be.
    for (const category of SUBJECT_CATEGORIES) {
      const plan = sheetPlanFor(
        category,
        defaultSubjectFor(category),
        resolveMode(category, defaultSubjectFor(category), OUTPUT.directionalMode),
        OUTPUT.directions,
        OUTPUT.sheetIndex,
      );
      for (const resolutionProfile of ['HIGH_RESOLUTION', 'MID_RESOLUTION', 'RETRO_16_BIT'] as const) {
        const prompt = generatePrompt(
          category,
          defaultSubjectFor(category),
          withOutput({ resolutionProfile }),
        );
        expect(prompt).toContain(
          `- Resolution profile: ${promptText.resolutionProfileDescription(resolutionProfile, false, plan.scaleUnit, plan.fit, plan.cellGrid)}`,
        );
      }
    }

    const font = (resolutionProfile: 'HIGH_RESOLUTION' | 'RETRO_16_BIT') =>
      generatePrompt('FONT', defaultSubjectFor('FONT'), withOutput({ resolutionProfile }));
    expect(font('RETRO_16_BIT')).toContain('- Resolution profile: 16-bit retro scale — one capital glyph');
    expect(font('HIGH_RESOLUTION')).not.toContain('a full figure');
  });

  it('states the share on a character’s directional core against a cell, never the sheet height', () => {
    // The reported instance of issue #245, and the maintainer's own primary configuration. The line
    // read “a full figure occupies 25–35% of the sheet height” beside an exploded grid of head, torso
    // and pelvis rows, and all eighteen character sheets measured drew the head and the pelvis alone
    // at 40–73% of the sheet height: the layout decided the figure before the line was read. Both
    // halves of the eight-compass core and the articulation sheet after them, because the figure was
    // stated on every sheet of the series.
    for (const sheetIndex of [0, 1, 2]) {
      const prompt = generatePrompt(
        'CHARACTER',
        defaultSubjectFor('CHARACTER'),
        withOutput({
          directionalMode: 'CORE_DIRECTIONAL_VARIANTS',
          directions: 'EIGHT_COMPASS',
          sheetIndex,
          resolutionProfile: 'HIGH_RESOLUTION',
        }),
      );
      expect(prompt, String(sheetIndex)).toContain(
        '- Resolution profile: High resolution — the largest component occupies 50–65% of its cell height in the exploded grid, and every other component is drawn to that same scale',
      );
      expect(prompt, String(sheetIndex)).not.toContain('of the sheet height');
    }
  });

  it('measures BACKGROUND’s layer library in a piece that sheet draws, never in a parallax band', () => {
    // The reported instance of issue #275. The unit was the category's, and BACKGROUND's was “one
    // parallax band” — true of the parallax set and of nothing on the layer library, which draws a
    // finished panel rather than a looping strip. Both lines that took a unit reached that sheet
    // carrying it, and the `CUSTOM` one sat directly above a target-size line stating a 640 × 360
    // backdrop with no band in it.
    const background = (overrides: Partial<OutputConfig>) =>
      generatePrompt('BACKGROUND', defaultSubjectFor('BACKGROUND'), withOutput(overrides));
    const profileLine = (prompt: string) => /^- Resolution profile: .*$/m.exec(prompt)?.[0] ?? '';
    const layers = { directionalMode: 'SINGLE_DIRECTION_POSE_LIBRARY' } as const;

    const retro = background({ ...layers, resolutionProfile: 'RETRO_16_BIT' });
    expect(profileLine(retro)).toBe(
      '- Resolution profile: 16-bit retro scale — one mid mass is roughly 64–96 pixels tall',
    );

    const custom = background({ ...layers, resolutionProfile: 'CUSTOM', spriteTargetSize: '640 × 360 px' });
    expect(profileLine(custom)).toBe(
      '- Resolution profile: Custom — work to the target assembled size stated below, drawing every component at the share of the assembled whole it occupies',
    );
    expect(custom).toContain(
      '- Target assembled size, for the complete subject once its pieces are put together: 640 × 360 px.',
    );

    // The parallax set keeps the band, which is on it nine times — the unit moved to the sheet so the
    // two could differ, not so either would change.
    const parallax = background({ directionalMode: 'TILESET_MODULAR', resolutionProfile: 'RETRO_16_BIT' });
    expect(profileLine(parallax)).toBe(
      '- Resolution profile: 16-bit retro scale — one parallax band is roughly 64–96 pixels tall',
    );
  });

  it('calls nothing on BACKGROUND’s layer library a band, and leaves the parallax set its bands', () => {
    // The reported instance of issue #278, the sibling of #275 above. The guard, the audit and the three
    // assembly forms were the category's, and all five named bands on a sheet that draws none: the
    // guard put every entry in a class of band or loose piece, above a sky, three masses and two edge
    // occluders. Sections 8 and 9 also closed on a seam rule for a band meant to loop, where nothing on
    // the sheet loops. The subject's own exclusions are emptied so every band left in these sections
    // is the app's — `No visible seam where the band repeats` is a pooled option a reader may pick.
    //
    // **Section 1 joined them with issue #280**, which is the subject rather than the sheet: the subject
    // a category switch installs labelled a field *Band Proportions & Repeat Length*, answered it with
    // `Short Repeat, One Screen Wide` and called the layer a `Sky & Cloud Band`.
    const sections = (directionalMode: OutputConfig['directionalMode']) => {
      const prompt = generatePrompt(
        'BACKGROUND',
        { ...defaultSubjectFor('BACKGROUND'), exclusions: '' },
        withOutput({ directionalMode }),
      );
      return (
        ['SUBJECT DEFINITION', 'COMPONENT INVENTORY', 'EXCLUSIONS', 'LAYOUT AND SELF-AUDIT'] as const
      ).map((heading) => sectionOf(prompt, heading).replaceAll(/\s+/g, ' '));
    };

    const [subjectSection = '', inventory = '', exclusions = '', audit = ''] = sections(
      'SINGLE_DIRECTION_POSE_LIBRARY',
    );
    expect(subjectSection).toContain('- Layer Type: Sky & Cloud Layer');
    // Up to the template's own paragraph after the list, which asks for “controlled value bands” in
    // the render style: a band of value, and every category's.
    const closing = 'Every fitted, applied and worn attribute';
    expect(subjectSection).toContain(closing);
    const subjectLines = subjectSection.slice(0, subjectSection.indexOf(closing));
    const layerClass = 'a piece of this one backdrop’s scene panel, or a piece laid over it';
    expect(inventory).toContain(`Every entry below is ${layerClass}. An entry describing anatomy`);
    expect(inventory).toContain(
      'Do not draw the pieces stacked into the finished scene anywhere on the sheet, including as a reference or key.',
    );
    expect(exclusions).toContain(
      'any pickup, door or interactive object; and interface, logo and lettering. A bird',
    );
    expect(exclusions).toContain(
      '- The pieces stacked into the finished scene, and any picture of the backdrop with the playfield in front of it.',
    );
    expect(audit).toContain(
      'attached, and nothing on the sheet is the finished scene with its pieces already stacked one behind another.',
    );
    expect(audit).toContain(
      `Every component is ${layerClass} — nothing drawn at the playfield’s own scale, no interface or lettering, and nothing a player could mistake for a platform, a ledge or a pickup.`,
    );
    for (const section of [subjectLines, inventory, exclusions, audit]) {
      expect(section).not.toMatch(/\bbands?\b/i);
    }

    // The parallax set keeps every one of them: the statements moved to the sheet so the two could
    // differ, not so the sheet that draws bands would stop saying so. Its section 1 lost the mirror
    // image of the layer library's, a `Single Non-Repeating Panel` on a sheet of looping bands.
    const [bandSubject = '', bandInventory = '', bandExclusions = '', bandAudit = ''] =
      sections('TILESET_MODULAR');
    expect(bandSubject).toContain('- Layer Assembly Base: Stacked Depth Layers');
    expect(bandSubject).not.toMatch(/\b(?:non-repeating|single [\w-]+ panel)\b/i);
    expect(bandInventory).toContain(
      'Every entry below is a band of this one backdrop, or a loose piece laid over one.',
    );
    expect(bandInventory).toContain('Do not draw the bands stacked into the finished scene');
    expect(bandExclusions).toContain(
      'interface, logo and lettering; and, on any band meant to loop, a visible join where it repeats',
    );
    expect(bandAudit).toContain('Every band meant to loop carries the same profile, materials and values');
  });

  it.each([
    [
      'BUILDING',
      'TILESET_MODULAR',
      'a floor or wall tile',
      'Do not draw the tiles laid together into a stretch of floor or wall anywhere on the sheet, including as a reference or key.',
    ],
    [
      'BUILDING',
      'SINGLE_DIRECTION_POSE_LIBRARY',
      'a structural piece',
      'Do not draw the building standing complete, or a run of its modules fitted together, anywhere on the sheet, including as a reference or key.',
    ],
    [
      'BUILDING',
      'CORE_DIRECTIONAL_VARIANTS',
      'a structural piece',
      'Do not draw the building standing complete, or a run of its modules fitted together, anywhere on the sheet, including as a reference or key.',
    ],
    [
      'TERRAIN',
      'TILESET_MODULAR',
      'a ground tile',
      'Do not draw the tiles laid together, or a landscape composed from them, anywhere on the sheet, including as a reference or key.',
    ],
    [
      'TERRAIN',
      'SINGLE_DIRECTION_POSE_LIBRARY',
      'a ground tile or a landform piece',
      'Do not draw the tiles laid together, or a landscape composed from them, anywhere on the sheet, including as a reference or key.',
    ],
    [
      'INTERFACE',
      'TILESET_MODULAR',
      'a piece of this one interface',
      'Do not draw the pieces fitted together into a finished panel, button or divider anywhere on the sheet, including as a reference or key.',
    ],
    [
      'INTERFACE',
      'SINGLE_DIRECTION_POSE_LIBRARY',
      'a piece of this one interface',
      'Do not draw the pieces fitted together into the assembled screen anywhere on the sheet, including as a reference or key.',
    ],
  ] as const)(
    'states %s / %s in its own class and its own failure',
    (category, directionalMode, componentClass, instruction) => {
      // The other three categories whose sheets took different words in issue #278. BUILDING's category
      // class and forms named tiles on its two sheets with none, INTERFACE's named only the screen its
      // nine-slice set never builds, and TERRAIN's class named a landform piece its blend set lacks. The
      // sweeps in `sheetPlans/sheetClaims.test.ts` say what a claim may not name; this is what holds the
      // wording, on the prompt the default subject compiles to.
      const prompt = generatePrompt(category, defaultSubjectFor(category), withOutput({ directionalMode }));
      const inventory = sectionOf(prompt, 'COMPONENT INVENTORY').replaceAll(/\s+/g, ' ');
      expect(inventory).toContain(`Every entry below is ${componentClass}. An entry describing`);
      expect(inventory).toContain(instruction);
    },
  );
});

describe('generatePrompt — conditional blocks', () => {
  it('includes the pixel-discipline block only for the pixel styles', () => {
    const pixel = generatePrompt('CHARACTER', SUBJECT, withOutput({ renderStyle: 'PIXEL_ART' }));
    expect(pixel).toContain('### Pixel discipline');
    expect(pixel).not.toContain('### Surface discipline');

    const painted = generatePrompt('CHARACTER', SUBJECT, withOutput({ renderStyle: 'PAINTED_2D' }));
    expect(painted).toContain('### Surface discipline');
    expect(painted).not.toContain('### Pixel discipline');
  });

  it('includes the cut-out rig section only for a cut-out rig', () => {
    // The cut-out rig is asked for on the sheet that is one. A character's directional pairing
    // delivers an articulation sheet of posed limbs, so `resolveRigMode` substitutes a pose library
    // there — which is what `rigModes.test.ts` is about, and not what this is testing.
    const rig = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ rigMode: 'CUTOUT_RIG', directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION' }),
    );
    expect(rig).toContain('## 5. CUT-OUT RIG REQUIREMENTS');
    expect(rig).toContain('### Depth order for this direction');

    const library = generatePrompt('CHARACTER', SUBJECT, withOutput({ rigMode: 'POSE_LIBRARY' }));
    expect(library).toContain('## 5. RIGID SEGMENTS AND PIVOTS');
    expect(library).not.toContain('CUT-OUT RIG REQUIREMENTS');

    const none = generatePrompt('CHARACTER', SUBJECT, withOutput({ rigMode: 'NONE' }));
    expect(none).not.toContain('CUT-OUT RIG REQUIREMENTS');
    expect(none).not.toContain('RIGID SEGMENTS AND PIVOTS');
    // And the number the rig section vacated goes to the section that follows it rather than being
    // left as a hole — the numbering is computed from the headings that survived.
    expect(none).toContain('## 5. REQUIRED ASSEMBLY CAPABILITY');
  });

  it('drops the socket block when a pose library carries a stale socket list', () => {
    // Sockets belong to a rig, and the template says so by nesting the socket block inside the
    // rig section: a leftover list from an earlier configuration is dropped with the section that
    // gives it meaning, rather than stranding an orphaned heading mid-sheet.
    const prompt = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ rigMode: 'POSE_LIBRARY', sockets: 'head, chest' }),
    );
    expect(prompt).not.toContain('Attachment sockets');
    expect(prompt).not.toContain('head, chest');
  });

  it('emits that same socket list once the rig section is the one being drawn', () => {
    // The other half of the nesting: dropping it for a pose library must not mean dropping it
    // everywhere, which a gate that never lets the block through would also satisfy.
    const prompt = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({
        rigMode: 'CUTOUT_RIG',
        sockets: 'head, chest',
        directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION',
      }),
    );
    expect(prompt).toContain('Attachment sockets');
    expect(prompt).toContain('head, chest');
  });

  it('includes the identity lock only when one is given', () => {
    const locked = generatePrompt('CHARACTER', SUBJECT, withOutput({ identityLock: 'Cyan visor' }));
    expect(locked).toContain('### Identity lock');
    expect(locked).toContain('Cyan visor');

    expect(generatePrompt('CHARACTER', SUBJECT, OUTPUT)).not.toContain('### Identity lock');
  });

  it('asks for a component map only from a target that can return one', () => {
    const sol = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ emitComponentMap: true, targetModel: 'CHATGPT' }),
    );
    expect(sol).toContain('## 10. COMPANION COMPONENT MAP');

    // Midjourney returns an image and nothing else, so the section would be an instruction it can
    // only drop.
    const midjourney = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ emitComponentMap: true, targetModel: 'MIDJOURNEY' }),
    );
    expect(midjourney).not.toContain('COMPANION COMPONENT MAP');
  });

  it('passes marker-shaped user text through instead of throwing', () => {
    // `generatePrompt` runs inside a `useMemo` during render with no error boundary above it, so a
    // throw here would unmount the whole app. A subject named `Robot [IF:X] guard` is an odd name,
    // not a broken template — the marker check therefore runs before substitution, not after.
    const odd = '[IF:X] Robot [/IF] [OPTIONAL:Y | z] [DEFINE:NOPE]';
    expect(() => generatePrompt('CHARACTER', { ...SUBJECT, species: odd }, OUTPUT)).not.toThrow();
    expect(generatePrompt('CHARACTER', { ...SUBJECT, species: odd }, OUTPUT)).toContain(odd);

    // The same for a free-text output field.
    expect(() =>
      generatePrompt('CHARACTER', SUBJECT, withOutput({ identityLock: 'visor [/IF]' })),
    ).not.toThrow();
  });

  // One case per target: every target in one test came within a few per cent of the one-second limit a
  // slow runner stands in for.
  it.each(TARGET_MODEL_IDS)(
    'never lets a template marker reach the output, across every branch, for %s',
    (targetModel) => {
      // Every combination of the switches the template branches on, so no block escapes being both
      // taken and skipped. The target is one of them: it decides the self-audit and section 0's
      // category tripwire, so pinning it to one model would leave half of each of those unrendered.
      for (const renderStyle of RENDER_STYLES) {
        for (const rigMode of RIG_MODES) {
          for (const emitComponentMap of [true, false]) {
            for (const emitPromptFeedback of [true, false]) {
              const prompt = generatePrompt(
                'CHARACTER',
                SUBJECT,
                withOutput({ renderStyle, rigMode, emitComponentMap, emitPromptFeedback, targetModel }),
              );
              const branch = `${targetModel}/${renderStyle}/${rigMode}/${String(emitComponentMap)}/${String(emitPromptFeedback)}`;
              expect(prompt, branch).not.toMatch(MARKER);
            }
          }
        }
      }
    },
  );

  it('never lets one reach it from a value either, under any category or sheet', () => {
    // The branch sweep above pins one category, and the markers that arrive through a *value* are
    // per-category: the exclusions and the inventory guard are keyed by it, and the sheet plans'
    // prose is keyed by the category, the assembly base, the mode, the direction set and the sheet
    // index together. Those citations are consumed by `resolveCitations` as the compiler authors each
    // value rather than by `applySectionNumbers`, so `assertBlocksResolved` — which runs before
    // substitution — cannot see them. This is what does.
    for (const category of SUBJECT_CATEGORIES) {
      // Every plan table the category can be drawn from, each compiled with the subject that selects
      // it, because a declared base draws sheets of its own (issue #283) — the default subject alone
      // would leave OBJECT's part library and rig sheet, or a rigid object's views, unswept.
      for (const base of assemblyBaseSubjectsOf(category)) {
        // Named anatomy, because `componentBreakdownFor` returns early without it — and the prose it
        // composes *past* that early return is app-authored, so it is exactly the text a stray marker
        // could hide in. A default subject names none, so every sweep in this file used to stop short
        // of that half of the one value the compiler treats specially.
        const subject = { ...base, additional_anatomy: 'Sensor Vane ×2' };
        // ICON compiles each resolved address once, as `resolvedSheetAddress` says why.
        const compiled = new Set<string>();
        for (const directionalMode of DIRECTIONAL_MODES) {
          for (const directions of DIRECTION_SETS) {
            for (const sheetIndex of sheetIndicesOf(category, subject, directionalMode, directions)) {
              const address = resolvedSheetAddress(
                category,
                subject,
                directionalMode,
                directions,
                sheetIndex,
              );
              if (category === 'ICON' && compiled.has(address)) continue;
              compiled.add(address);
              const prompt = generatePrompt(
                category,
                subject,
                withOutput({ directionalMode, directions, sheetIndex }),
              );
              const where = `${category}/${base.anatomy}/${directionalMode}/${directions}/${String(sheetIndex)}`;
              expect(prompt, where).not.toMatch(MARKER);
            }
          }
        }
      }
      const subject = { ...defaultSubjectFor(category), additional_anatomy: 'Sensor Vane ×2' };
      // Section 2's palette paragraph cites two sections and no preset ever selects a palette, so it
      // reaches no other sweep in this file.
      for (const palette of PALETTE_IDS) {
        expect(generatePrompt(category, subject, withOutput({ palette })), palette).not.toMatch(MARKER);
      }
      // The target is crossed with the category for the reason the punctuation sweep crosses them: a
      // wrapper is not the self-contained prose it looks like. `wrapForModel` is handed
      // `CATEGORY_ASSEMBLY`, `FRAME_IS_A_COMPONENT` and `LIMBS_ARE_COMPONENTS` — all category-keyed,
      // all app-authored, and all reaching the model *after* `substitute`, so a marker written into
      // one of them would ship literally rather than being cited over on the value path.
      for (const targetModel of TARGET_MODEL_IDS) {
        expect(
          generatePrompt(category, subject, withOutput({ targetModel })),
          `${category}/${targetModel}`,
        ).not.toMatch(MARKER);
      }
      // And the background key, which is the one wrapper input no other sweep varies: `BACKGROUND_KEY_TEXT`
      // reaches Flux's wrapper by the same uncited route, so only its default entry was ever checked.
      for (const backgroundKey of BACKGROUND_KEYS) {
        expect(
          generatePrompt(category, subject, withOutput({ backgroundKey, targetModel: 'FLUX' })),
          `${category}/${backgroundKey}`,
        ).not.toMatch(MARKER);
      }
    }
    // Every declared base table is swept, so this grows with each category that declares one, as the
    // punctuation sweep below does.
  }, 30_000);
});

describe('generatePrompt — numbered lists', () => {
  /**
   * Every run of `N. ` items in the prompt, split at the blank lines that separate one list from the
   * next — the same rule `applyNumbering` counts by, read back off the finished text.
   */
  function numberedRuns(prompt: string): number[][] {
    const runs: number[][] = [];
    let current: number[] = [];

    for (const line of prompt.split('\n')) {
      const item = /^[ \t]*(\d+)\. /.exec(line);
      if (item) current.push(Number(item[1]));
      else if (line.trim() === '' && current.length > 0) {
        runs.push(current);
        current = [];
      }
    }
    if (current.length > 0) runs.push(current);

    return runs;
  }

  // One case per target: every target in one test passed the one-second limit a slow runner stands in for.
  it.each(SPECIFICATION_TARGET_IDS)(
    'numbers every list consecutively from one, whichever items the sheet drops, for %s',
    (targetModel) => {
      // The defect: section 9's rig check and pixel-art check are conditional and independent, so a
      // pixel-art sheet in POSE_LIBRARY mode used to emit "…6. 8." — a checklist whose seventh check
      // appears to have gone missing, in the section meant to be worked through item by item.
      // The background key joined the sweep when section 9 gained a check that is conditional on it:
      // the audit's key-colour reservation and its alpha-channel check are each other's `[IF]` and
      // `[IF:…!=yes]`, so exactly one of the two is emitted and the count does not move today. Nothing
      // holds them that way — a future rule conditional on the key alone would land in the same list —
      // and this sweep is the guard that would see it.
      for (const renderStyle of RENDER_STYLES) {
        for (const rigMode of RIG_MODES) {
          for (const backgroundKey of BACKGROUND_KEYS) {
            const prompt = generatePrompt(
              'CHARACTER',
              SUBJECT,
              withOutput({ renderStyle, rigMode, targetModel, backgroundKey }),
            );
            const branch = `${targetModel}/${renderStyle}/${rigMode}/${backgroundKey}`;

            for (const run of numberedRuns(prompt)) {
              expect(run, `${branch}: ${run.join(', ')}`).toStrictEqual(run.map((_item, index) => index + 1));
            }
          }
        }
      }
    },
  );

  it('is checking lists that are actually there', () => {
    // Guards the sweep above, which passes vacuously if the prompt stops carrying numbered lists at
    // all. Section 0's contract and section 9's audit are both present on this configuration.
    const prompt = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ targetModel: 'CHATGPT', renderStyle: 'PIXEL_ART', rigMode: 'POSE_LIBRARY' }),
    );

    expect(numberedRuns(prompt)).toHaveLength(3);
    // Nine in the contract — seven fixed, the pixel-grid rule and the turn clause — nine in the audit, which is the
    // run that used to end at 8 with no 7 above it and now carries the component-boundary check, and
    // three in the closing invariants, which this configuration reaches because it is multi-facing.
    // The contract's fixed items went from five to six when the text ban split off the annotation
    // ban beside it: only the first half is conditional on `LETTERING_IS_A_COMPONENT`, and one item
    // carrying both could not be made conditional at all. Each list then gained the canvas shape as
    // its second entry, which is why both figures moved together. The audit is ten now because the
    // key colour's reservation is checked beside the background item; in the contract that
    // reservation continues the background item rather than numbering one of its own. The contract
    // is nine because the clause that a multi-facing component turns became its last item.
    expect(numberedRuns(prompt).map((run) => run.length)).toStrictEqual([9, 10, 3]);
  });
});

describe('generatePrompt — section 0’s category tripwire, per target', () => {
  const TRIPWIRE = 'this specification is malformed. Say so rather than resolving';

  it('is sent only to a target with a channel to say so through', () => {
    for (const target of ['GENERIC', 'CHATGPT', 'GEMINI_NANO_BANANA', 'GEMINI_PRO_IMAGE'] as const) {
      const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: target }));
      expect(prompt, target).toContain(TRIPWIRE);
    }
  });

  it('is dropped for every target that returns an image and nothing else', () => {
    // SEEDREAM is the case that makes this a separate question from the self-audit: it reasons over
    // the brief, so it could notice — and it returns JPEG or PNG, so it could not tell anyone.
    for (const target of [
      'SEEDREAM',
      'QWEN_IMAGE',
      'MIDJOURNEY',
      'STABLE_DIFFUSION',
      'FLUX',
      'FLUX_API',
      'GPT_IMAGE',
    ] as const) {
      const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: target }));
      expect(prompt, target).not.toContain(TRIPWIRE);
    }
  });

  it('leaves the rest of section 0 in place when it goes', () => {
    // Only the paragraph that asks for a reply is conditional. The contract itself describes the
    // image, and the precedence order settles conflicts the generator can act on either way.
    const output = withOutput({ targetModel: 'GPT_IMAGE' });
    const prompt = generatePrompt('CHARACTER', SUBJECT, output);

    expect(prompt).toContain('## 0. NON-NEGOTIABLE OUTPUT CONTRACT');
    expect(prompt).toContain('Satisfy this section before any aesthetic consideration.');
    expect(prompt).toContain('**Where two instructions pull against each other**');
    // The category guard proper lives in section 4 and states what the components *are*, which is
    // conditioning every target can use.
    // `null`, because the default subject names no additional anatomy — so the sheet appends no
    // block and the guard carries no exemption for one.
    expect(prompt).toContain(
      promptText.CATEGORY_GUARD_TEXT.CHARACTER(sheetFacts('CHARACTER', SUBJECT, output).plan, null),
    );
  });

  it('never leaves the precedence list carrying an exception the prompt has dropped', () => {
    // The trap this gate walked into. The precedence order and the tripwire were written in one
    // change, and the ranking carried the carve-out — "…without contradicting the category" — that
    // handed the category case to the tripwire instead of ranking it. Gating the tripwire alone left
    // seven targets reading an exception clause for a rule they were never given, and left section
    // 4's guard ("an error in this specification, not an instruction to follow") unreconciled with a
    // ranking that puts the inventory above subject identity. The carve-out now lives in the gated
    // block, so the two cannot be separated again.
    for (const targetModel of SPECIFICATION_TARGET_IDS) {
      const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel }));

      expect(prompt, targetModel).toContain('**Where two instructions pull against each other**');
      expect(prompt, targetModel).not.toContain('without contradicting the category');
      // The clause that says a category disagreement is not ranked travels with the tripwire it
      // defers to — present together, absent together, never one without the other.
      expect(prompt.includes('never a conflict to rank'), targetModel).toBe(prompt.includes(TRIPWIRE));
    }
  });

  /**
   * The article each identifier takes, written out rather than read back from `CATEGORY_OPTIONS`.
   * Taking it from the record the compiler takes it from would assert only that one value was
   * copied twice, and would pass on a category authored `an CHARACTER` as readily as on `a EFFECT`.
   */
  const EXPECTED_ARTICLE: Readonly<Record<SubjectCategory, string>> = {
    CHARACTER: 'a',
    CREATURE: 'a',
    OBJECT: 'an',
    ITEM: 'an',
    BUILDING: 'a',
    VEHICLE: 'a',
    EFFECT: 'an',
    INTERFACE: 'an',
    TERRAIN: 'a',
    PORTRAIT: 'a',
    ICON: 'an',
    BACKGROUND: 'a',
    FONT: 'a',
  };

  it('gives every category the indefinite article its own identifier takes', () => {
    // The template used to fix `a` in this sentence, so four of the nine identifiers arrived as
    // `a EFFECT`, `a INTERFACE`, `a ITEM` and `a OBJECT` — in the one paragraph written for the four
    // targets that can quote it back. The article now comes from the category, so this walks every
    // category rather than the one the fixture happens to use.
    for (const category of SUBJECT_CATEGORIES) {
      const output = withOutput({ targetModel: 'GENERIC' });
      const contract = sectionOf(
        generatePrompt(category, defaultSubjectFor(category), output),
        'NON-NEGOTIABLE OUTPUT CONTRACT',
      ).replaceAll('\n', ' ');
      const wrong = EXPECTED_ARTICLE[category] === 'a' ? 'an' : 'a';

      expect(contract, category).toContain(`do not belong to ${EXPECTED_ARTICLE[category]} ${category}`);
      // Both directions, because only one of them is what a first-letter test would catch — and a
      // spelling test is the thing the written-down article exists instead of.
      expect(contract, category).not.toContain(`do not belong to ${wrong} ${category}`);
    }
  });
});

describe('generatePrompt — section 0’s render contract, as the image model receives it', () => {
  /**
   * Every gate that adds a numbered item or a paragraph to section 0, each switched on once. The
   * pixel-art sheet with a parseable custom size is the one that emits the native grid, and a clay
   * render is a validation pass.
   */
  const VARIANTS = [
    {},
    { palette: 'NES' },
    { renderStyle: 'PIXEL_ART', resolutionProfile: 'CUSTOM', spriteTargetSize: '16 × 32 px' },
    { renderStyle: 'CLAY_RENDER' },
    { directionalMode: 'CORE_DIRECTIONAL_VARIANTS' },
  ] as const satisfies readonly Partial<OutputConfig>[];

  function numberedItems(prompt: string): string {
    return renderContractOf(prompt).replaceAll(/\s+/g, ' ');
  }

  it('cites no section by number in the items, and keeps every rule for the reader below them', () => {
    // The defect (issue #403): Sol was told to forward all of section 0 "as written", and the
    // section cited other sections eight times and ended in a tripwire asking for a reply in text.
    // The image model receives only what Sol forwards, so a citation there points at nothing.
    const seen = new Set<string>();
    for (const category of SUBJECT_CATEGORIES) {
      for (const targetModel of SPECIFICATION_TARGET_IDS) {
        for (const variant of VARIANTS) {
          const prompt = generatePrompt(
            category,
            defaultSubjectFor(category),
            withOutput({ ...variant, targetModel }),
          );
          const items = numberedItems(prompt);
          const where = `${category} / ${targetModel} / ${JSON.stringify(variant)}`;

          expect(items, where).not.toMatch(/section \d/i);
          for (const [gate, text] of [
            ['series', '** The other sheets are generated separately'],
            ['tripwire', 'Say so rather than resolving'],
            ['precedence', 'Where two instructions pull against each other'],
            ['validation pass', 'This sheet’s render style is a validation pass'],
            ['exclusions', 'outranks every attribute that asks for the same visible element'],
          ] as const) {
            expect(items, `${where}: ${gate}`).not.toContain(text);
            if (prompt.includes(text)) seen.add(gate);
          }
          for (const [gate, text] of [
            ['native grid', `“${NATIVE_GRID_HEADING}” states the grid`],
            ['palette', 'comes from the palette this specification fixes'],
            ['turns', 'is one component, drawn once per direction'],
            ['lettering', 'are the **only** lettering'],
          ] as const) {
            if (items.includes(text)) seen.add(gate);
          }
        }
      }
    }
    // Guards the sweep against passing vacuously: every gate it exists to cover was reached.
    expect([...seen].sort()).toStrictEqual(
      [
        'exclusions',
        'lettering',
        'native grid',
        'palette',
        'precedence',
        'series',
        'tripwire',
        'turns',
        'validation pass',
      ].sort(),
    );
  });
});

describe('generatePrompt — the exclusion precedence, stated at both ends', () => {
  /**
   * The prompt with its wrapping removed, so an assertion can quote a whole sentence rather than
   * the fragment that happens to fall between two of the template's line breaks — which would make
   * a rewrap look like a deleted rule.
   */
  function unwrapped(prompt: string): string {
    return prompt.replaceAll('\n', ' ');
  }

  const OUTRANKS =
    'An exclusion in section 8 outranks every attribute that asks for the same visible element.';
  const NO_COMPROMISE = 'never satisfy both by drawing a reduced, integrated or decorative version of it';
  const NOT_THE_INVENTORY = 'draw the entry, because the count and inventory rank first';

  it('ranks section 8 above the attributes that name the same element, for every target it is sent to', () => {
    // Reported from a delivered sheet: section 1 named an integrated worn item that a later
    // exclusion in section 8 prohibited, and with the exclusions outside the precedence order there
    // was nothing to settle the two — leaving the compromise, where the excluded element is drawn in
    // a reduced or integrated form and both instructions are counted as honoured. Unlike the
    // category tripwire above, this needs no channel to report through, so every target gets it: a
    // diffusion model meets the same contradiction and simply cannot tell anyone it did. Midjourney is
    // sent no section 8: its brief states an exclusion once, in a sentence or in the flags.
    for (const targetModel of SPECIFICATION_TARGET_IDS) {
      const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel }));
      // Sliced rather than searched whole, because section 8 now carries the compromise ban too: an
      // assertion against the entire prompt would go on passing with section 0's copy deleted.
      const contract = unwrapped(sectionOf(prompt, 'NON-NEGOTIABLE OUTPUT CONTRACT'));

      expect(contract, targetModel).toContain(OUTRANKS);
      expect(contract, targetModel).toContain(NO_COMPROMISE);
    }
  });

  it('stops the rule short of the inventory, which outranks it in turn', () => {
    // The half that keeps the ranking coherent. The count and inventory head the same list, and
    // section 4's placement rule makes grid position the only identity map — so a component dropped
    // to honour an exclusion would mis-map every component after it. An exclusion decides what a
    // component shows; it never deletes an entry.
    const contract = unwrapped(
      sectionOf(generatePrompt('CHARACTER', SUBJECT, OUTPUT), 'NON-NEGOTIABLE OUTPUT CONTRACT'),
    );

    expect(contract).toContain(NOT_THE_INVENTORY);
  });

  it('carries the rule for a subject that actually states the contradiction', () => {
    // Why it is generic rather than a quirk of one sheet: `worn_details` and `exclusions` are two of
    // the same sixteen free-text fields, so any configuration can request an element and prohibit it.
    // Both lines reach the prompt — nothing compares them — which is what leaves section 0 to settle.
    const subject = { ...SUBJECT, worn_details: 'Brass shoulder pauldron', exclusions: 'No pauldrons' };
    const prompt = unwrapped(generatePrompt('CHARACTER', subject, OUTPUT));

    expect(prompt).toContain('- Integrated Worn Details: Brass shoulder pauldron');
    expect(prompt).toContain('- Subject-specific: No pauldrons');
    expect(prompt).toContain(OUTRANKS);
  });

  const ALREADY_OVERRULED =
    'An attribute anywhere above that asks for one of these elements is already overruled';
  /**
   * The ranking, with the section number left out.
   *
   * `OUTRANKS` above names section 8, which is right for the four categories that also carry a rig
   * section and wrong for the five that put their exclusions at 7 — so it can be asserted for one
   * category at a time and never across the set. The clause without the citation is what every
   * category's section 0 carries, which is what makes the per-category walk below possible at all.
   */
  const RANKING = 'outranks every attribute that asks for the same visible element';
  /**
   * The boundary both copies state, and the reason it is a shared constant rather than two.
   *
   * It is the sentence that keeps the exception from swallowing the rule: every object drawn on the
   * sheet is a component, so an exception phrased as a *class* — "components are the exception" —
   * exempts the whole image to a reader who stops at the emphasis. Phrased as a boundary it says
   * only that the ranking governs what a component shows. The two copies differ by one word (`That`
   * against `This`), so the shared fragment starts after it, and what discriminates the copies is
   * the section each assertion slices rather than the wording.
   */
  const SHOWS_NOT_EXISTS = 'decides what a component *shows*, not which components exist';

  it('states the same ranking again in the exclusions section itself, for every target it is sent to', () => {
    // The reported failure was not a missing rule, it was a distant one. Section 0 settles the
    // precedence order at the top of the document; the list that triggers it is at the other end,
    // and a delivered sheet came back wearing the excluded item with the model reporting the pair as
    // a conflict it had had to resolve — rather than one the specification had already decided. So
    // the answer is restated beside the question. Every target that gets the specification, for the reason section 0's own copy
    // is: a diffusion model meets the same contradiction and cannot say that it did.
    for (const targetModel of SPECIFICATION_TARGET_IDS) {
      const exclusions = unwrapped(
        sectionOf(generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel })), 'EXCLUSIONS'),
      );

      expect(exclusions, targetModel).toContain(ALREADY_OVERRULED);
      expect(exclusions, targetModel).toContain(NO_COMPROMISE);
    }
  });

  it('gives both copies the ranking, the compromise ban and the boundary, under every category', () => {
    // What stops the restatement from being a new contradiction rather than a cure for one. A copy
    // missing the boundary would have section 8 telling a reader to drop a component section 4
    // requires; a copy missing the compromise ban would leave the reduced, integrated or decorative
    // version that the delivered sheet actually came back with. The categories are where a half goes
    // missing unevenly, because each has its own exclusion list and its own inventory — and they are
    // also the two arrangements of the numbering, since a category with no rig at all puts
    // exclusions at 7 where a rigged one puts it at 8.
    for (const category of SUBJECT_CATEGORIES) {
      const prompt = generatePrompt(category, defaultSubjectFor(category), OUTPUT);
      const contract = unwrapped(sectionOf(prompt, 'NON-NEGOTIABLE OUTPUT CONTRACT'));
      const exclusions = unwrapped(sectionOf(prompt, 'EXCLUSIONS'));

      // The ranking is the one half the copies word differently — section 0 states it as a place in
      // the precedence order, section 8 as a verdict already reached — so each is matched by its own
      // opening. The other two halves are shared text, and the slice is what says which copy carries
      // them.
      for (const [section, text, ranking] of [
        ['section 0', contract, RANKING],
        ['section 8', exclusions, ALREADY_OVERRULED],
      ] as const) {
        const where = `${category} / ${section}`;
        expect(text, where).toContain(ranking);
        expect(text, where).toContain(NO_COMPROMISE);
        expect(text, where).toContain(SHOWS_NOT_EXISTS);
      }
    }
  });

  it('keeps each copy in its own section rather than emitting one of them twice', () => {
    // Guards the placement rather than the words. The three sentences above are deliberately shared
    // between the copies, so the loop that walks them cannot tell where either one sits — what tells
    // them apart is the opening each section carries, and this is what pins those two openings to a
    // section each. Section 0 keeps the ranking with its number; section 8 keeps the reminder.
    const prompt = generatePrompt('CHARACTER', SUBJECT, OUTPUT);
    const contract = unwrapped(sectionOf(prompt, 'NON-NEGOTIABLE OUTPUT CONTRACT'));
    const exclusions = unwrapped(sectionOf(prompt, 'EXCLUSIONS'));

    expect(contract).toContain(OUTRANKS);
    expect(contract).not.toContain(ALREADY_OVERRULED);
    expect(exclusions).toContain(ALREADY_OVERRULED);
    expect(exclusions).not.toContain(OUTRANKS);
  });
});

describe('generatePrompt — the assembled whole, named in the sheet’s own words', () => {
  /**
   * Sections 4, 8 and 9 each state that this sheet must not show its parts drawn as one finished
   * thing, and all three said it in a figure's vocabulary on every category — so a TERRAIN prompt
   * carried "Do not draw an assembled figure" three times over and never once named the composed
   * landscape it actually comes back as. The category's own words then proved one level too coarse:
   * BACKGROUND's layer library was told not to stack the bands only its parallax set draws (issue
   * #278), so the forms are the sheet's, and every mode a category offers is compiled here — under
   * every assembly base that draws its own sheets, each with the subject that selects it (issue #283).
   *
   * Asserted per section rather than against the whole prompt, because the failure this replaced was
   * a *placement* one as much as a wording one: one form spliced into all three would satisfy a
   * `toContain` on the prompt while leaving section 9 with an instruction instead of a check.
   */
  // Every whitespace run to one space, not just the newlines: section 9's check is a numbered item,
  // so its continuation line carries the list's own three-space indent as well as the break.
  function unwrapped(prompt: string): string {
    return prompt.replaceAll(/\s+/g, ' ');
  }

  it.each(SUBJECT_CATEGORIES)(
    'gives every %s sheet its own wording in each of the three sections',
    (category) => {
      for (const subject of assemblyBaseSubjectsOf(category)) {
        for (const directionalMode of modesFor(category, subject)) {
          const output = withOutput({ directionalMode });
          const prompt = generatePrompt(category, subject, output);
          // The plan the compiler itself resolved, rather than one looked up beside it.
          const { assemblyFailure, extent } = sheetFacts(category, subject, output).plan;
          const where = `${category} / ${subject.anatomy} / ${directionalMode}`;

          expect(unwrapped(sectionOf(prompt, 'COMPONENT INVENTORY')), where).toContain(
            assemblyFailure.instruction,
          );
          expect(unwrapped(sectionOf(prompt, 'EXCLUSIONS')), where).toContain(
            `- ${assemblyFailure.exclusion}`,
          );
          // The clause completes the joins check on a sheet of pieces and the complete-drawing check on a
          // sheet of whole drawings, which section 9 states in its place (issue #402).
          const lead = extent === 'WHOLE' ? 'apart from every other, and' : 'attached, and';
          expect(unwrapped(sectionOf(prompt, 'LAYOUT AND SELF-AUDIT')), where).toContain(
            `${lead} ${assemblyFailure.audit}.`,
          );
        }
      }
    },
  );

  it('leaves the figure vocabulary to the two categories that are figures', () => {
    // The defect itself, stated as the thing that must not come back. `defaultSubjectFor` is what
    // makes this honest for the seven: their own `exclusions` pools are free text and a preset may
    // legitimately write "no assembled figure" into section 8 by hand, so what is checked is the
    // wording the *template* contributes.
    for (const category of SUBJECT_CATEGORIES) {
      const prompt = unwrapped(generatePrompt(category, defaultSubjectFor(category), OUTPUT));
      const isFigure = category === 'CHARACTER' || category === 'CREATURE';

      expect(prompt.includes('assembled figure'), category).toBe(isFigure);
      expect(prompt.includes('Assembled or posed complete figures'), category).toBe(isFigure);
      expect(prompt.includes('assembled or part-assembled figure'), category).toBe(isFigure);
    }
  });
});

describe('generatePrompt — a render style that withholds the surface', () => {
  /**
   * The two styles that are validation passes rather than finished looks, and the eight that are not.
   *
   * Both lists are derived from `validationPassFor` rather than written out, so a third pass added to
   * that record is checked by every assertion below on the day it is added — which is the half a
   * hand-written pair of lists would quietly stop covering.
   */
  const PASSES = RENDER_STYLES.filter((style) => promptText.validationPassFor(style) !== null);
  const FINISHED = RENDER_STYLES.filter((style) => promptText.validationPassFor(style) === null);

  it('has both kinds of style to compare, so nothing below is vacuous', () => {
    // Every assertion in this suite loops over one of those two lists, and an empty list passes a
    // loop silently — which would leave the whole section green while checking nothing at all. The
    // partition is asserted whole rather than by count, so a style that fell out of both is caught
    // as well as a list that emptied.
    expect(PASSES.length).toBeGreaterThan(0);
    expect(FINISHED.length).toBeGreaterThan(0);
    expect(PASSES.length + FINISHED.length).toBe(RENDER_STYLES.length);
  });

  /**
   * Section 0's clause, quoted whole and with the template's own typographic apostrophes.
   *
   * The prompt is line-wrapped, so it is compared against a prompt with its breaks flattened — a
   * rewrap would otherwise read as a deleted rule.
   */
  const OUTRANKS_THE_COLOURS =
    'This sheet’s render style is a validation pass, and what it states about the surface ' +
    'outranks the colour and material attributes of the subject and of every inventory entry.';

  /** The lines section 2 prints for a style that describes a surface rather than withholding one. */
  const SURFACE_DETAIL = '- Surface-detail intensity: ';
  const BUDGET = '- Palette strategy: ';
  const OUTLINE = '- Edge / outline treatment: ';
  const LIGHTING = '- Lighting model: ';

  function withStyle(renderStyle: (typeof RENDER_STYLES)[number]): string {
    return generatePrompt('CHARACTER', SUBJECT, withOutput({ renderStyle }));
  }

  it('drops the three lines that describe a surface it is not drawing', () => {
    // The defect this whole feature answers, and every one of the three was reachable from a shipped
    // preset. `STRICT_32_COLOR` is a *floor* of sixteen colours, so it contradicted "solid
    // single-colour silhouettes" outright and no tighter setting existed to reach for; the
    // surface-detail line asked for interior blocking on a pass defined by having none; and the
    // outline line promised that "forms separate by value and hue contrast alone" on a sheet holding
    // one value and one hue.
    for (const style of PASSES) {
      const prompt = withStyle(style);

      expect(prompt, style).not.toContain(SURFACE_DETAIL);
      expect(prompt, style).not.toContain(BUDGET);
      expect(prompt, style).not.toContain(OUTLINE);
      // And the block that says the same thing in prose. "Detail serves silhouette and material
      // read" is an instruction about a surface, on a sheet that has none.
      expect(prompt, style).not.toContain('### Surface discipline');
    }
  });

  it('states what it withholds in their place, rather than leaving section 2 silent', () => {
    // Dropping the lines alone would leave the style name to carry the whole meaning, and a
    // generator's prior for "clay render" includes exactly the material read the pass exists to
    // remove. Each pass therefore says outright what is not drawn.
    for (const style of PASSES) {
      const pass = promptText.validationPassFor(style);
      if (pass === null) throw new Error(`${style} should be a validation pass.`);

      // The pass cites the inventory, whose number the compiler resolves on the sheet it is on.
      const prompt = withStyle(style);
      const inventory = /^## (\d+)\. COMPONENT INVENTORY$/m.exec(prompt)?.[1];
      if (inventory === undefined) throw new Error('the prompt should carry an inventory section.');
      expect(prompt, style).toContain(pass.text.replaceAll('[SEC:INVENTORY]', inventory));
    }
  });

  it('keeps every one of those lines for a style that does describe a surface', () => {
    // The other half, and the failure a gate written one level too high would produce: eight styles
    // whose settings still have to reach the prompt exactly as they always did.
    for (const style of FINISHED) {
      const prompt = withStyle(style);

      expect(prompt, style).toContain(SURFACE_DETAIL);
      expect(prompt, style).toContain(BUDGET);
      expect(prompt, style).toContain(OUTLINE);
      expect(prompt, style).toContain(LIGHTING);
      expect(prompt, style).not.toContain('This render style is a validation pass');
    }
  });

  it('takes the light only from the pass that has nowhere to put it', () => {
    // The narrower of the two axes. A clay render is *read* by the way light falls across it, so
    // taking the key light away would leave the volumes this pass is run to judge invisible — while
    // every lighting option describes light on a surface, and a flat fill of one colour has none.
    for (const style of PASSES) {
      const prompt = withStyle(style);
      if (promptText.RENDER_STYLE_TRAITS[style].shading === null) {
        expect(prompt, style).not.toContain(LIGHTING);
      } else expect(prompt, style).toContain(LIGHTING);
    }
    // Pinned rather than left to the derivation above, because "no pass states the light" would
    // satisfy the loop while losing the distinction it is written to hold.
    expect(withStyle('CLAY_RENDER')).toContain(LIGHTING);
    expect(withStyle('SILHOUETTE_ONLY')).not.toContain(LIGHTING);
  });

  it('outranks the subject’s colours in section 0, where the order is stated', () => {
    // The half the dropped lines cannot reach. Section 0 ranks subject identity *above* the render
    // style, so a clay pass compiled beside `Deep Obsidian & Gold`, `Molten Copper` and
    // `Etched Obsidian Plate` told the model in as many words that the finish outranked the
    // untextured study it was being stripped out for — inverting what the pass is for.
    const subject = {
      ...SUBJECT,
      primary_colours: 'Deep Obsidian & Gold',
      materials: 'Etched Obsidian Plate',
    };

    for (const style of PASSES) {
      const prompt = generatePrompt('CHARACTER', subject, withOutput({ renderStyle: style })).replaceAll(
        '\n',
        ' ',
      );

      expect(prompt, style).toContain('Deep Obsidian & Gold');
      expect(prompt, style).toContain(OUTRANKS_THE_COLOURS);
    }

    for (const style of FINISHED) {
      const prompt = generatePrompt('CHARACTER', subject, withOutput({ renderStyle: style }));
      expect(prompt, style).not.toContain('is a validation pass, and what it states');
    }
  });

  it('lets a pinned palette stand, because the two supersessions stack rather than collide', () => {
    // A pinned palette says which colours exist; a pass says how much of a surface is drawn. One
    // material or one fill takes its colour from the list like anything else does, so the palette
    // block survives — while the budget line, which both of them supersede, is gone either way.
    for (const style of PASSES) {
      const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ renderStyle: style, palette: 'NES' }));

      expect(prompt, style).toContain('### Palette — ');
      expect(prompt, style).not.toContain(BUDGET);
    }
  });

  it('leaves the prompt free of ragged blank lines and unresolved markers', () => {
    // Four conditionals were added across two sections, and a block whose blank line lands outside
    // it is how a prompt grows a gap nobody wrote. Same check the series suite applies for the same
    // reason.
    for (const style of RENDER_STYLES) {
      const prompt = withStyle(style);

      expect(prompt, style).not.toMatch(/\n{3}/);
      expect(prompt, style).not.toMatch(MARKER);
    }
  });
});

describe('generatePrompt — the adherence report', () => {
  /** Every capability the report needs, so only the flag under test is deciding anything. */
  const CAPABLE = { emitPromptFeedback: true, targetModel: 'CHATGPT' } as const;

  it('is absent until it is asked for', () => {
    expect(generatePrompt('CHARACTER', SUBJECT, OUTPUT)).not.toContain('ADHERENCE REPORT');
  });

  it('asks the target to audit what it delivered and write back about the prompt', () => {
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput(CAPABLE));

    expect(prompt).toContain('ADHERENCE REPORT');
    // The two halves the feature is: audit the pixels, then critique the wording that produced
    // them. A section carrying only the first is the self-audit section 9 already has.
    expect(prompt).toContain('write the report from the delivered pixels');
    expect(prompt).toContain('its wording\nis what needs to change');
    expect(prompt).toContain('three backticks, then the');
  });

  it('tells the target its feedback changes a whole tool rather than this one sheet', () => {
    // The instruction the issue behind this feature turns on: without it a model writes "redraw the
    // rear torso", which is useless to someone editing a template that composes every prompt.
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput(CAPABLE));

    expect(prompt).toContain('one rendering of a template shared by all of them');
    expect(prompt).toContain('Write nothing specific to this subject');
  });

  it('cites section 9 rather than restating its checks', () => {
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput(CAPABLE));

    expect(prompt).toContain('Work section 9’s checks');
    // Section 9's own numbered list appears exactly once. A second copy of it inside the report is
    // the diluting third statement of the same rules that `modelWrapperText/sol.ts` warns against.
    expect(prompt.match(/Component count is exactly/g)).toHaveLength(1);
  });

  it('never emits the report onto a prompt whose section 9 has no checks to cite', () => {
    // The implication the report's wording depends on: it says "Work section 9’s checks", and
    // section 9 is a bare `## 9. LAYOUT` heading on a target that does not deliberate. Asserted
    // across the whole target list against the *compiled prompt*, because that is where the two
    // gates actually meet — `EMIT_PROMPT_FEEDBACK` and `DELIBERATES` are computed separately in the
    // compiler, and loosening either one is what would ship a citation of a section that is not
    // there. Gating the report on `returnsText` alone, for instance, breaks this on Seedream.
    for (const target of TARGET_MODEL_IDS) {
      const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ ...CAPABLE, targetModel: target }));
      if (!prompt.includes('ADHERENCE REPORT')) continue;

      expect(prompt, target).toContain('## 9. LAYOUT AND SELF-AUDIT');
      expect(prompt, target).toContain('Component count is exactly');
    }
  });

  it('is withheld from a target that cannot both re-read and answer back', () => {
    // Seedream plans its layout before rendering, so it could audit the sheet — and returns nothing
    // but an image, so it has nowhere to put the answer. Being half-capable is not capable.
    const seedream = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ emitPromptFeedback: true, targetModel: 'SEEDREAM' }),
    );
    expect(seedream).not.toContain('ADHERENCE REPORT');

    const midjourney = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ emitPromptFeedback: true, targetModel: 'MIDJOURNEY' }),
    );
    expect(midjourney).not.toContain('ADHERENCE REPORT');
  });

  it('numbers itself by what precedes it, so the sections never skip a number', () => {
    // A "## 11." with no 10 above it reads as an authoring error — and the report's own text cites
    // sections back, so a reader who cannot trust the numbering cannot follow the citation either.
    // The closing invariants section follows the report and takes whatever number is left, which is
    // what makes the pair worth checking together: two conditional sections in a row.
    const withoutMap = generatePrompt('CHARACTER', SUBJECT, withOutput(CAPABLE));
    expect(withoutMap).toContain('## 10. ADHERENCE REPORT');
    expect(withoutMap).toContain('## 11. RENDER-CRITICAL INVARIANTS');
    expect(withoutMap).not.toContain('## 12.');

    const withMap = generatePrompt('CHARACTER', SUBJECT, withOutput({ ...CAPABLE, emitComponentMap: true }));
    expect(withMap).toContain('## 10. COMPANION COMPONENT MAP');
    expect(withMap).toContain('## 11. ADHERENCE REPORT');
    expect(withMap).toContain('## 12. RENDER-CRITICAL INVARIANTS');
    expect(withMap).not.toContain('## 13.');
  });

  it.each([
    [false, false, 'Generate the sheet now.'],
    [
      true,
      false,
      'Generate the sheet now.\n\nThen write the component map — after the image has been delivered, never in place of it.',
    ],
    [
      false,
      true,
      'Generate the sheet now.\n\nThen write the adherence report — after the image has been delivered, never in place of it.',
    ],
    [
      true,
      true,
      'Generate the sheet now.\n\nThen write the component map and then the adherence report, in that order — both after the image\nhas been delivered, never in place of it.',
    ],
  ])('closes with every deliverable that is on, in order (map %s, report %s)', (map, report, closing) => {
    // Last-position attention is strong, and "Generate the sheet now." as the final word is what a
    // model acts on. Each companion is written *after* that instruction, so the closing lines name
    // every one that is on — and put the map before the report, because the report closes the reply
    // and says nothing follows it, so a map written after it breaks the report's own rule.
    const prompt = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ ...CAPABLE, emitComponentMap: map, emitPromptFeedback: report }),
    );

    expect(prompt.trimEnd().endsWith(closing)).toBe(true);
    expect(prompt.match(/Generate the sheet now\./g)).toHaveLength(1);
  });

  it('ends the report on a pass without forbidding what the closing lines ask for', () => {
    // "Write nothing further" read as the end of the reply, which with the component map on could
    // forbid the map. The pass sentence is scoped to the report it ends.
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ ...CAPABLE, emitComponentMap: true }));

    expect(prompt).toContain('If every check holds, say so, and the report ends there.');
    expect(prompt).not.toContain('write nothing further');
  });
});

describe('generatePrompt — the facing the sheet is for', () => {
  it('carries the pinned facing into the assembly direction and the depth order', () => {
    // `sheetDirections.test.ts` covers the resolution itself; this is the seam — that the resolved
    // facing reaches *both* places the prompt states it. Depth order is a property of facing, so a
    // pinned run that moved one and not the other would render its near-side pieces behind the body.
    const prompt = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({
        directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION',
        rigMode: 'CUTOUT_RIG',
        directions: 'EIGHT_COMPASS',
        primaryDirection: 'north-west',
      }),
    );

    expect(prompt).toContain('- Primary assembly direction: North-west');
    expect(prompt).toContain('- Directions required: North-west');
    expect(prompt).toContain(promptText.DEPTH_ORDER_TEXT['north-west']);
  });

  it('states the depth order for every facing a cut-out rig sheet covers', () => {
    // The reported failure: `resolveRigMode` lets a cut-out rig reach a multi-view directional core,
    // where section 3 lists five object yaws and section 4 draws every trunk piece at each of them —
    // and section 5 stated the assembly facing's depth order alone, which is false for the four the
    // sheet has turned away from. OBJECT and VEHICLE are the two categories that reach it today, and
    // the pairing is walked rather than named so a third cannot arrive unchecked.
    //
    // Every plan table the category can be drawn from, each compiled with the subject that selects it,
    // because the assembly base decides whether a rig sheet exists at all (issue #283): OBJECT's
    // default subject is a rigid object, which resolves every rig to `NONE`, so a walk of the default
    // alone skips OBJECT's articulated sheets entirely. Every sheet of every direction set the category
    // offers, because the eight-compass core splits into two sheets covering different facings — and
    // every projection, because the camera outranks the coverage: directly overhead there is no near
    // side, so the answer collapses to one paragraph however many facings the sheet draws.
    let sheetsChecked = 0;
    const reached = new Set<SubjectCategory>();

    for (const category of SUBJECT_CATEGORIES) {
      for (const subject of assemblyBaseSubjectsOf(category)) {
        for (const directions of CATEGORY_DIRECTION_SETS[category]) {
          const series = sheetSeriesFor(category, subject, DEFAULT_OUTPUT_CONFIG.directionalMode, directions);
          if (resolveRigMode(category, subject, series, 'CUTOUT_RIG') !== 'CUTOUT_RIG') continue;

          for (const projection of CATEGORY_PROJECTIONS[category]) {
            const output = withOutput({
              directions,
              rigMode: 'CUTOUT_RIG',
              projection,
              cameraElevation: DEFAULT_CAMERA_ELEVATIONS[projection],
            });

            for (const run of sheetRuns(category, subject, output)) {
              const where = `${category} ${subject.anatomy} ${directions} ${projection} ${run.plan.name}`;
              const order = promptText.depthOrder(
                run.covered,
                promptText.resolveCameraElevation(projection, output.cameraElevation),
              );

              // The heading and the body are two statements about one shape, and before this they were
              // decided by two different predicates: the heading counted the facings while the body
              // asked the camera first, so a plan-view core promised a line per direction over a single
              // paragraph. Asserted as a pairing rather than against a literal per case, so the check
              // cannot restate whichever predicate the template happens to use.
              expect(run.promptText.includes(PER_DIRECTION_DEPTH_HEADING), where).toBe(order.perFacing);
              expect(run.promptText.match(/^### Depth order .*$/gm)?.length, where).toBe(1);

              if (order.perFacing) {
                for (const facing of run.covered) {
                  expect(run.promptText, `${where} ${facing}`).toContain(promptText.DEPTH_ORDER_TEXT[facing]);
                }
              } else {
                expect(run.promptText, where).toContain(order.text);
              }

              sheetsChecked += 1;
              reached.add(category);
            }
          }
        }
      }
    }

    // Most categories reach no cut-out rig on a directional pairing, so most of the walk asserts
    // nothing — which is right, and useless on its own. Without these lines a regression in
    // `resolveRigMode` that stopped answering `CUTOUT_RIG` anywhere would leave the case green having
    // executed no assertion at all, and the defect this exists for would be back. A count alone was not
    // enough: VEHICLE on its own clears it, so a walk that lost OBJECT to its rigid default base stayed
    // green. So each category known to reach the pairing is named as well — a floor rather than the
    // exact set, so a category gaining the pairing does not fail a test about what the prompt says.
    expect([...reached], 'a category known to reach a cut-out rig core was never checked').toEqual(
      expect.arrayContaining(['OBJECT', 'VEHICLE']),
    );
    expect(sheetsChecked).toBeGreaterThan(1);
  });
});

/**
 * A sheet out of a batch used to describe itself as the whole deliverable. Section 0 opened with a
 * component count and ranked it above everything else, section 4 said not to omit an entry, and
 * section 6 stated an assembly capability the *series* reaches — so sheet three of eight arrived
 * claiming a count and a capability belonging to something else, with nothing anywhere saying it was
 * one of eight. The only cross-sheet sentence in the template was the identity lock's, and that is
 * conditional on the user having filled a field in.
 */
describe('generatePrompt — a sheet that is one of a series', () => {
  /** An eight-facing cut-out rig: one inventory, eight sheets, split along the facing axis. */
  const RIG = withOutput({
    directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION',
    rigMode: 'CUTOUT_RIG',
    directions: 'EIGHT_COMPASS',
  });

  /** The other axis: a character's five-view core and its limbs, two sheets on one facing. */
  const SERIES = withOutput({ directionalMode: 'CORE_DIRECTIONAL_VARIANTS' });

  /** One whole deliverable in one generation, which is the case that must not change at all. */
  const ALONE = withOutput({
    directionalMode: 'SINGLE_DIRECTION_POSE_LIBRARY',
    directions: 'SINGLE_FRONT',
  });

  it('says which sheet it is, and of how many, where the count is stated', () => {
    const prompt = generatePrompt('CHARACTER', SUBJECT, { ...RIG, primaryDirection: 'west' });
    const contract = prompt.slice(
      prompt.indexOf('## 0. NON-NEGOTIABLE OUTPUT CONTRACT'),
      prompt.indexOf('## 1. SUBJECT DEFINITION'),
    );

    // In section 0 rather than further down, because that is where the count it qualifies is: the
    // precedence order ranks the count and inventory first, so a reader told the number is the
    // deliverable's works the ranking against the batch.
    expect(contract).toMatch(
      /\*\*This is sheet 3 of 8 of one deliverable, and the count\s+above is this sheet’s own\.\*\*/,
    );
    expect(contract).toContain('never add a component because the set looks incomplete');
  });

  it('lists what every other sheet carries, and marks which one this is', () => {
    // The failure this guards against is a run quietly adding the pieces it can see are missing. A
    // sheet that can read the others' inventories has no gap to fill.
    const prompt = generatePrompt('CHARACTER', SUBJECT, { ...SERIES, sheetIndex: 1 });

    expect(prompt).toContain('### The sheets in this series');
    expect(prompt).toContain(
      '- **Sheet 1 — Directional core**: 15 components, covering front, front-three-quarter, right side, back-three-quarter, back.',
    );
    expect(prompt).toContain(
      '- **Sheet 2 — Articulation** *(this sheet)*: 34 components, drawn towards front.',
    );
  });

  it('says the assembly sentence is the whole series’ only where every sheet delivers it', () => {
    // Section 6 states what the component set assembles into, and that sentence is declared on the
    // *plan* — so it can only ever answer for one sheet. The paragraph beneath it called it "the
    // finished series' capability" on every series, which is true of one batch shape and false of
    // the other.
    //
    // A rig run is one plan expanded once per facing, so every sheet holds the same inventory and
    // delivers the same capability at a facing of its own.
    const rig = generatePrompt('CHARACTER', SUBJECT, RIG);

    expect(rig).toContain('**Every sheet of this series delivers that, each over the facings it covers.**');
    // The other branch's heading, spelled as the template spells it — an assertion naming a string
    // the template never carries would pass on every prompt and check nothing.
    expect(rig).not.toContain('### The finished series’ capability');
  });

  it('derives the series’ own capability where the sheets do not share one', () => {
    // The reported defect: `CORE_DIRECTIONAL_VARIANTS` on the eight-compass set is two directional
    // cores and eight articulation sheets — three inventories and two different answers — and each
    // sheet presented its own as the finished series'. Sheet 1 claimed the series delivered a trunk
    // at four facings, sheet 3 that it delivered limbs at one and no trunk at all, and two lines
    // later each listed all ten sheets.
    const series = { ...SERIES, directions: 'EIGHT_COMPASS' } as const;
    const core = generatePrompt('CHARACTER', SUBJECT, { ...series, sheetIndex: 0 });
    const articulation = generatePrompt('CHARACTER', SUBJECT, { ...series, sheetIndex: 2 });

    for (const prompt of [core, articulation]) {
      expect(prompt).toContain(
        '**That is this sheet’s own share of the deliverable, and not the finished series’ capability.**',
      );
      expect(prompt).toContain('### The finished series’ capability');
      // Both answers, on both sheets, grouped from the batch rather than written down — which is
      // what makes the two prompts agree about the deliverable while differing about their share.
      expect(prompt).toContain('- **Sheets 1–2**: one head, one torso and one pelvis per facing');
      expect(prompt).toContain('- **Sheets 3–10**: the limbs of a neutral standing pose');
    }

    // And the deixis is gone from the quoted sentences, which is what makes quoting them honest:
    // "above" resolves to section 3 of the prompt being compiled, so the core's answer read inside
    // the articulation sheet would have claimed the core covered this sheet's one facing. Scoped to
    // section 6, because section 1's paint rule legitimately says "listed above" about its own
    // bullets three lines up.
    expect(sectionOf(articulation, 'REQUIRED ASSEMBLY CAPABILITY')).not.toContain('listed above');
  });

  it('extends identity consistency across the series, and cites the lock when there is one', () => {
    const locked = generatePrompt('CHARACTER', SUBJECT, { ...RIG, identityLock: 'Cyan visor' });
    const unlocked = generatePrompt('CHARACTER', SUBJECT, RIG);

    for (const prompt of [locked, unlocked]) {
      expect(prompt).toContain('**That list holds across the whole series, not only across this sheet.**');
    }
    // The citation goes only where section 1 actually has the block to cite — the lock is optional,
    // and pointing at an absent one is the dangling cross-reference this gate exists to avoid.
    expect(locked).toContain('The identity lock in section 1 is the record of what the other sheets');
    expect(unlocked).not.toContain('The identity lock in section 1');
  });

  it('says nothing at all when the configuration is a single sheet', () => {
    // The whole point of gating it: a configuration that is one generation has no series to describe,
    // and a "sheet 1 of 1" would be words spent telling the reader nothing.
    const prompt = generatePrompt('CHARACTER', SUBJECT, ALONE);

    expect(prompt).not.toContain('of one deliverable');
    expect(prompt).not.toContain('The sheets in this series');
    expect(prompt).not.toContain('the whole series');
    expect(prompt).not.toContain('*(this sheet)*');
    // And section 6 keeps the plain claim it has always made.
    expect(prompt).toContain('The component set must assemble cleanly into: ');
  });

  it('counts the facing axis in the order the direction set lists it', () => {
    for (const [index, facing] of promptText.DIRECTION_LISTS.EIGHT_COMPASS.entries()) {
      const prompt = generatePrompt('CHARACTER', SUBJECT, { ...RIG, primaryDirection: facing });
      expect(prompt, facing).toContain(`**This is sheet ${String(index + 1)} of 8 of one deliverable`);
    }
  });

  it('leaves the prompt free of ragged blank lines and unresolved markers', () => {
    // The block is four conditionals in three sections, and a stray blank line at any of their
    // seams is what makes a generated prompt look broken.
    for (const output of [RIG, SERIES, { ...SERIES, sheetIndex: 1 }, ALONE]) {
      const prompt = generatePrompt('CHARACTER', SUBJECT, output);
      expect(prompt).not.toMatch(/\n\n\n/);
      expect(prompt).not.toMatch(MARKER);
    }
  });
});

describe('generatePrompt — camera azimuth versus object yaw', () => {
  /**
   * The defect: a sheet asking for a front-three-quarter, a right-side and a back-three-quarter head
   * came back with three heads at effectively the same angle. Section 3 said "one camera … azimuth …
   * identical across all of them", which reads as *every component faces the same way*, and a
   * generator resolving that against its own preference for three-quarter views resolves it wrongly.
   */
  const CORE = withOutput({ directionalMode: 'CORE_DIRECTIONAL_VARIANTS', directions: 'FIVE_CLASSIC' });

  it('fixes the camera and turns the component, and says which is which', () => {
    const prompt = generatePrompt('CREATURE', SUBJECT, CORE);

    // Matched across the template's own line wrapping, so re-flowing a paragraph does not fail a
    // test about what the paragraph says.
    expect(prompt).toMatch(/\*\*Camera azimuth is fixed; object yaw\s+is what varies\.\*\*/);
    expect(prompt).toContain('**A direction is never produced by moving the camera.**');
    // The old wording, which is what a generator was reading as "keep every component facing the
    // same way". It must not survive anywhere in the prompt.
    expect(prompt).not.toMatch(/A component drawn at a different\s+angle from its neighbours is a defect/);
  });

  it('states each required facing as an object yaw with its own occlusions', () => {
    const prompt = generatePrompt('CREATURE', SUBJECT, CORE);

    expect(prompt).toContain('**Front-three-quarter — object yaw 45°.**');
    expect(prompt).toContain('**Right side — object yaw 90°.**');
    expect(prompt).toContain('**Back-three-quarter — object yaw 135°.**');
  });

  it('names the front and rear landmarks of the category being drawn', () => {
    // Rotation can only be checked against something that points forward, and "front" is a different
    // landmark for a creature, a building and a pistol.
    expect(generatePrompt('CREATURE', SUBJECT, CORE)).toContain('the jaws, beak, muzzle or mandibles');
    expect(generatePrompt('BUILDING', SUBJECT, CORE)).toContain('the entrance façade');
    expect(generatePrompt('ITEM', SUBJECT, CORE)).toContain('the blade, the muzzle, the face of the dial');
  });

  it('forbids the substitutions that pass for a rotation', () => {
    const prompt = generatePrompt('CHARACTER', SUBJECT, CORE);

    expect(prompt).toContain('**A mirrored copy is not a rotation.**');
    expect(prompt).toContain('**Rotation never swaps the subject’s own left and right.**');
    expect(prompt).toContain('a “side” view that is a three-quarter view with');
    expect(prompt).toContain('### Directional audit');
  });

  it('names the opposite-turn pair a cardinal sheet holds, in section 3 and in the audit', () => {
    // The counterfeit the yaw fix cannot catch: a `west` view flipped is a counterfeit `east`,
    // facing exactly where the audit's other checks require — the reported failure being side
    // views that came back as mirror images, with the subject's one-sided features on both sides.
    // Only a sheet holding both members of such a pair can be cheated this way, so the rule names
    // the pair it carries.
    //
    // **It names them as opposite turns and never as reflections**, which is the second half of the
    // same report: the old wording opened "this sheet pairs views that are each other's reflection"
    // and then spent five lines forbidding the substitution it had just affirmed. Every surviving
    // mention of reflecting is a prohibition, so the affirmative form is asserted absent.
    const cardinals = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ directionalMode: 'CORE_DIRECTIONAL_VARIANTS', directions: 'FOUR_CARDINAL' }),
    );

    expect(cardinals).toContain(
      '**This sheet holds both members of an opposite-turn pair** — west and east —',
    );
    expect(cardinals).toContain('- Neither member of a pair — west and east — is the other reflected');
    expect(cardinals).not.toMatch(/views that are each other’s reflection|are each other's reflection/);
  });

  it('names both diagonal pairs on the diagonal half of the eight-compass core', () => {
    const diagonals = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({
        directionalMode: 'CORE_DIRECTIONAL_VARIANTS',
        directions: 'EIGHT_COMPASS',
        sheetIndex: 1,
      }),
    );

    expect(diagonals).toContain('— south-west and south-east; north-west and north-east —');
  });

  it('keeps the pair rules off the classic sets, which hold no reflection pair', () => {
    // FIVE_CLASSIC runs 0° to 180° with every view right-leading, so there is no view on the sheet
    // a reflection could counterfeit — the rule would be instruction about views the sheet does
    // not hold, which is the same reasoning that gates MULTI_DIRECTION.
    const prompt = generatePrompt('CHARACTER', SUBJECT, CORE);

    expect(prompt).not.toContain('Neither member of a pair');
    expect(prompt).not.toContain('holds both members of an opposite-turn pair');
  });

  it('settles the subject’s own left and right whatever the sheet covers', () => {
    // The root of the reported failure, and the reason this half is ungated: the specification said
    // an asymmetric feature must stay on the side it belongs to, and never established a side for it
    // to stay on. A one-facing run sheet needs it as much as a directional one — a series of eight
    // runs is eight separate generations, and an undercut nobody assigned a side lands wherever each
    // of them found convenient.
    const single = generatePrompt('CHARACTER', SUBJECT, withOutput({ directions: 'SINGLE_FRONT' }));

    expect(single).toContain('### The subject’s own left and right');
    expect(single).toContain('quarter turn clockwise from its front axis seen from above');
    // Kept to a phrase the template does not wrap across a line, since the assertion is about the
    // rule reaching the prompt rather than about where the paragraph happens to break.
    expect(single).toContain('never resolve it by giving the subject a matching copy on the other side');
    // And the half that is about *this* sheet's turns, which a one-facing sheet has none of.
    expect(single).not.toContain('### One turntable, not several drawings');
    expect(single).not.toContain('RENDER-CRITICAL INVARIANTS');
  });

  it('relates each directional cell to the one before it rather than listing them', () => {
    // Section 3's yaw list is four independent descriptions, and a generator reads four independent
    // pictures — which is how a sheet comes back with its asymmetries re-decided in every cell, each
    // view facing correctly and none of them the same object. The chain says the thing the list
    // cannot: cell N + 1 is cell N after a stated turn.
    const diagonals = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({
        directionalMode: 'CORE_DIRECTIONAL_VARIANTS',
        directions: 'EIGHT_COMPASS',
        sheetIndex: 1,
      }),
    );

    expect(diagonals).toContain('### One turntable, not several drawings');
    expect(diagonals).toContain('- Start at **south-west**, object yaw 45°.');
    expect(diagonals).toContain('- Turn that same object a further 90° for **north-west**, object yaw 135°.');
    expect(diagonals).toContain('- Turn it a further 90° for **south-east**, object yaw 315°.');
  });

  it('names which side each yaw brings towards the camera', () => {
    // The mechanical half of the same fix. Naming the near side per facing is what turns "an
    // asymmetric feature must stay put" into something checkable: the feature is exposed while its
    // own side leads and reduced once it does not, and equal prominence in two opposite turns is the
    // reflection the prompt had no way to catch.
    const cardinals = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ directionalMode: 'CORE_DIRECTIONAL_VARIANTS', directions: 'FOUR_CARDINAL' }),
    );

    expect(cardinals).toContain('### Which side each turn brings towards the camera');
    expect(cardinals).toContain('- **west** — the subject’s **left** side is the near one');
    expect(cardinals).toContain('- **east** — the subject’s **right** side is the near one');
    expect(cardinals).toContain('- **south** — neither side leads');
  });

  it('never asks a plan-view sheet for an occlusion its own camera cannot produce', () => {
    // The defect, reachable in one click from the studio's own defaults: `PURE_TOPDOWN` writes 90°,
    // and from the vertical the same top surface faces the camera at every yaw. Section 3 went on
    // promising that the rear view hid what the front presented, and section 9 audited for it — so a
    // model that honoured the camera failed the audit and one that honoured the audit abandoned the
    // camera. Both are a wrong sheet, and which arrived was not something the user chose.
    const overhead = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({
        directionalMode: 'CORE_DIRECTIONAL_VARIANTS',
        directions: 'FOUR_CARDINAL',
        projection: 'PURE_TOPDOWN',
        cameraElevation: 90,
      }),
    );

    expect(overhead).toContain('- Camera elevation: 90° above the horizon');
    expect(overhead).toContain('### Directional audit');
    expect(overhead).not.toContain('the front is fully presented');
    expect(overhead).not.toContain('hides the front surfaces the front view presented');
    expect(overhead).not.toContain('A side view occludes the far side');
    // And what it asks for instead: the turn is real, it is just in the image plane.
    expect(overhead).toContain('so a turn hides nothing and reveals nothing');
    expect(overhead).toContain('The rear view is the same top surface turned end for end');

    // The near-side ledger is the same claim one section up, and it goes for the same reason: from
    // the vertical there is no near side to name. What survives is the chirality the plan view still
    // has — the side a feature belongs to, and the witness traced through the frame rather than
    // through occlusion.
    expect(overhead).not.toContain('### Which side each turn brings towards the camera');
    expect(overhead).not.toContain('is the near one');
    expect(overhead).not.toContain('Equal prominence in two views leading with opposite');
    expect(overhead).toContain('### The subject’s own left and right');
    expect(overhead).toContain('### One turntable, not several drawings');
    // The one-sided ledger keeps its naming sentence overhead and loses its per-facing list, for the
    // same reason: the side a feature belongs to is what a plan view can still get wrong, and how
    // much of it a turn hides is what that camera cannot vary.
    expect(overhead).toContain('on its left, and nowhere on its right');
    expect(overhead).not.toContain('its own side squarely faces the camera');

    // And the closing invariants, which are the same claim a third time in the highest-weighted
    // position in the document — the last block before "Generate the sheet now". The ledger and the
    // witness check were gated here from the start; the invariant restating them was not, so it
    // reached every overhead sheet asking for a change in visibility this camera cannot produce.
    // Sliced rather than searched whole, because section 9's own chirality check words the same
    // claim: the assertion below used to match that copy instead, and passed whichever of the two
    // the template happened to carry.
    const invariants = sectionOf(overhead, 'RENDER-CRITICAL INVARIANTS');
    expect(invariants).not.toBe('');
    expect(invariants).not.toContain('changes how much of it shows');
    expect(invariants).toContain('follows from that side and the view’s own yaw');
  });

  it('settles an unstated side the same way on every sheet rather than leaving it to be chosen', () => {
    // Section 3 telling each sheet to "choose a side" and section 6 telling every sheet in a series
    // to agree is a pair of instructions nothing can satisfy: the sheets are separate generations
    // that share only this text, and the text fixed no side. A default is what makes the second
    // instruction checkable — any fixed side would do, and what matters is that it is stated rather
    // than chosen.
    const single = generatePrompt('CHARACTER', SUBJECT, withOutput({ directions: 'SINGLE_FRONT' }));

    expect(single).toContain('**put it on the subject’s left**');
    expect(single).not.toContain('choose a side once');
  });

  it('keeps the occlusion contract everywhere below the vertical', () => {
    // One degree short, the camera still has a horizontal component: the yaw hides exactly the
    // surfaces it hides at eye level, however foreshortened they are. Dropping the contract there
    // would give up a check the sheet can still be held to.
    const angled = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({
        directionalMode: 'CORE_DIRECTIONAL_VARIANTS',
        directions: 'FOUR_CARDINAL',
        projection: 'THREE_QUARTER_TOPDOWN',
        cameraElevation: 89,
      }),
    );

    expect(angled).toContain('- Camera elevation: 89° above the horizon');
    expect(angled).toContain('the front is fully presented');
    expect(angled).toContain('hides the front surfaces the front view presented');
    expect(angled).not.toContain('so a turn hides nothing and reveals nothing');
  });

  it('states one camera rather than two that disagree', () => {
    // The projection and the elevation are adjacent lines of section 3 and both say where the camera
    // stands, so a stored pairing the projection cannot be drawn at is a prompt contradicting itself.
    const flat = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ projection: 'ORTHOGRAPHIC_SIDE', cameraElevation: 90 }),
    );

    expect(flat).toContain(`- Projection: ${promptText.PROJECTION_TEXT.ORTHOGRAPHIC_SIDE}`);
    expect(flat).toContain('- Camera elevation: 0° above the horizon');
    expect(flat).not.toContain('90° above the horizon');
  });

  it('states no elevation for an oblique drawing, and one for every other projection', () => {
    // “Camera elevation: 0° above the horizon” stood beneath “depth projected at 45°”, and a camera at
    // 0° sees neither of the faces that depth draws (issue #409).
    for (const projection of PROJECTIONS) {
      const prompt = generatePrompt(
        'CHARACTER',
        SUBJECT,
        withOutput({ projection, cameraElevation: DEFAULT_CAMERA_ELEVATIONS[projection] }),
      );
      expect(prompt, projection).toContain(`- Projection: ${promptText.PROJECTION_TEXT[projection]}`);
      expect(prompt.includes('- Camera elevation:'), projection).toBe(projection !== 'OBLIQUE_45');
      expect(prompt.includes('above the horizon'), projection).toBe(projection !== 'OBLIQUE_45');
    }
  });

  it('never states a camera the category cannot be drawn under', () => {
    // The fourth setting a category can refuse, and the last one nothing narrowed: an INTERFACE
    // holding the studio's opening camera compiled `Angled overhead … the vertical screen axis
    // carries both height and depth` above an inventory of button states. The sweep is over every
    // category and every projection rather than over the reported pair, because what is being pinned
    // is the property — section 3 names a camera `CATEGORY_PROJECTIONS` offers, whatever arrives.
    for (const category of SUBJECT_CATEGORIES) {
      for (const projection of PROJECTIONS) {
        const prompt = generatePrompt(
          category,
          defaultSubjectFor(category),
          withOutput({ projection, cameraElevation: DEFAULT_CAMERA_ELEVATIONS[projection] }),
        );
        const named = CATEGORY_PROJECTIONS[category].filter((offered) =>
          prompt.includes(`- Projection: ${promptText.PROJECTION_TEXT[offered]}`),
        );
        // A sheet of flat pieces — ICON's overlay sheet — names no camera at all, which is the other
        // answer that never names one the category refuses.
        const flat = prompt.includes('no projection or camera angle applies to it.');
        expect(named, `${category} / ${projection} names no camera it is offered`).toHaveLength(flat ? 0 : 1);
      }
    }
  });

  it('degrades the elevation with the camera, so the two lines agree after narrowing', () => {
    // The reported failure, exactly: a widget under a 35° overhead camera. Both lines have to move,
    // because the elevation is resolved against the projection and would otherwise be the half left
    // describing the camera that was discarded.
    const widget = generatePrompt(
      'INTERFACE',
      defaultSubjectFor('INTERFACE'),
      withOutput({ projection: 'THREE_QUARTER_TOPDOWN', cameraElevation: 35 }),
    );

    expect(widget).toContain(`- Projection: ${promptText.PROJECTION_TEXT.ORTHOGRAPHIC_FRONT}`);
    expect(widget).toContain('- Camera elevation: 0° above the horizon');
    expect(widget).not.toContain('35° above the horizon');
    expect(widget).not.toContain('the vertical screen axis carries both height and depth');
  });

  it('never carries an art direction reference whose camera the category cannot be drawn under', () => {
    // The projection's second door, and the one narrowing the select alone leaves open: a reference
    // writes the projection *and* states it again in prose that reaches section 2 verbatim. Under
    // INTERFACE the dimetric camera is degraded, so the measurement describing it must go with it —
    // otherwise the prompt asks for one camera as a measurement and another as the projection.
    const widget = generatePrompt(
      'INTERFACE',
      defaultSubjectFor('INTERFACE'),
      withOutput({ styleReference: 'DIABLO_II', projection: 'DIMETRIC_2_1', cameraElevation: 30 }),
    );

    expect(widget).toContain(`- Projection: ${promptText.PROJECTION_TEXT.ORTHOGRAPHIC_FRONT}`);
    expect(widget).not.toContain('two pixels sideways for every one it drops');
    expect(widget).not.toContain('Art direction reference');

    // And still carried wherever the subject can be drawn under that camera, which is the other
    // eight categories — dropping it everywhere would delete the control rather than scope it.
    const ground = generatePrompt(
      'TERRAIN',
      defaultSubjectFor('TERRAIN'),
      withOutput({ styleReference: 'DIABLO_II', projection: 'DIMETRIC_2_1', cameraElevation: 30 }),
    );

    expect(ground).toContain('two pixels sideways for every one it drops');
  });

  it('leaves a landform its side-on camera, which is what the cliff preset draws', () => {
    // The category that looks bound and is not. TERRAIN is pinned to `SINGLE_FRONT` for its facings
    // because a tile has no front to turn away from — the camera is a separate question, and an
    // exposed rock face is exactly what a flat field has nowhere to put.
    const cliff = generatePrompt(
      'TERRAIN',
      defaultSubjectFor('TERRAIN'),
      withOutput({ projection: 'ORTHOGRAPHIC_SIDE', cameraElevation: 0 }),
    );

    expect(cliff).toContain(`- Projection: ${promptText.PROJECTION_TEXT.ORTHOGRAPHIC_SIDE}`);
  });

  it('settles a plan-view rig’s depth order by height rather than by facing', () => {
    // The same defect one section further down: which pieces render in front of the body is a
    // near/far question, and directly overhead there is no near side to answer it with.
    const rig = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({
        directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION',
        rigMode: 'CUTOUT_RIG',
        directions: 'FOUR_CARDINAL',
        primaryDirection: 'south',
        projection: 'PURE_TOPDOWN',
        cameraElevation: 90,
      }),
    );

    expect(rig).toContain(promptText.PLAN_DEPTH_ORDER_TEXT);
    expect(rig).not.toContain(promptText.DEPTH_ORDER_TEXT.south);
  });

  it('stops the primary assembly direction overriding a stated one', () => {
    // "Primary assembly direction: front-three-quarter" is the instruction that biased every
    // component back towards the one view the model already preferred.
    expect(generatePrompt('CHARACTER', SUBJECT, CORE)).toMatch(
      /\*\*Wherever section 4\s+names a direction for a component, that direction wins outright\*\*/,
    );
  });

  it('drops the comparison rules from a sheet that carries one facing', () => {
    // Forty lines about views disagreeing, on a sheet with a single view, is instruction the
    // generator cannot act on — it has nothing to compare. The yaw itself still gets stated.
    const rig = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION', directions: 'FOUR_CARDINAL' }),
    );

    expect(rig).toContain('**South — object yaw 0°.**');
    expect(rig).toContain('never this sheet mirrored');
    expect(rig).not.toContain('### Directional audit');
    expect(rig).not.toContain('### Rotation, not redesign');
  });

  it('names another yaw on a single-facing sheet only where its batch draws one', () => {
    // The sentence used to be unconditional, so the icon, terrain and font defaults all described a
    // sheet of their series at a different yaw that no batch of theirs contains. Asked of every
    // single-facing sheet every category's default batch holds, under every direction set it offers.
    for (const category of SUBJECT_CATEGORIES) {
      const subject = defaultSubjectFor(category);
      for (const directions of CATEGORY_DIRECTION_SETS[category]) {
        const { sheets } = sheetBatch(category, subject, withOutput({ directions }));
        for (const sheet of sheets) {
          const [only, ...others] = sheet.covered;
          if (others.length > 0) continue;
          const yaw = promptText.OBJECT_YAW[only];
          const elsewhere = sheets.some((other) =>
            other.covered.some((facing) => promptText.OBJECT_YAW[facing] !== yaw),
          );

          expect(
            generatePrompt(category, subject, sheet.output).includes('never this sheet mirrored'),
            `${category} ${directions} ${sheet.plan.name} ${only}`,
          ).toBe(elsewhere);
        }
      }
    }
  });

  it('makes the inventory demand one geometry rather than several designs', () => {
    expect(generatePrompt('CREATURE', SUBJECT, CORE)).toMatch(
      /the same piece of\s+geometry drawn at each object yaw section 3 lists/,
    );
  });

  it('orders the rules so aesthetics cannot outrank a stated direction', () => {
    expect(generatePrompt('CHARACTER', SUBJECT, CORE)).toContain('Nothing later overrides anything earlier');
  });

  it('states the requirement in section 0 as well, where attention is strongest', () => {
    // Section 0 is the contract and section 9 audits it, but *that the turns happen at all* was
    // stated in neither — it lived only in section 3, a quarter of the way down a prompt several
    // thousand tokens long.
    // This is the hoist, not a third copy: section 3 still owns how far each turn goes.
    // It is a numbered item rather than a paragraph after them, because the numbered items are the
    // part of section 0 Sol forwards to the image tool, and this is the clause the renderer needs.
    const prompt = generatePrompt('CHARACTER', SUBJECT, CORE);
    const contract = renderContractOf(prompt).replaceAll(/\s+/g, ' ');

    expect(contract).toMatch(
      /\d+\. A component the inventory lists in more than one direction is one component/,
    );
    expect(contract).toContain('never one view repeated, never a mirrored copy');
  });

  it('leaves that clause out of a single-facing sheet, which has no turns to contract for', () => {
    const rig = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION', directions: 'FOUR_CARDINAL' }),
    );
    expect(rig).not.toContain('A component the inventory lists in more than one direction');
  });
});

describe('generatePrompt — the subject’s one-sided features, named rather than delegated', () => {
  /**
   * The configuration the pack measured, and the two attributes it measured failing on.
   *
   * `S1-cardinals` ran a CHARACTER directional core carrying `Neon Visor & Undercut` and
   * `Holstered Sidearm & Pouch`. Every opposite-turn pair on every readable sheet came back a
   * horizontal reflection — 12 of 12 across the pack — and what distinguished a sheet the earlier
   * by-eye reading called compliant from one it called broken was only which feature the *model*
   * happened to name for itself. Section 9 asked it to pick one; it picked the holster; the head
   * went on reflecting.
   */
  const BOTH = withOutput({ directionalMode: 'CORE_DIRECTIONAL_VARIANTS', directions: 'FOUR_CARDINAL' });

  /** The same sheet for a subject whose two one-sided fields are free text no pool declares. */
  const TYPED: SubjectDefinition = {
    ...defaultSubjectFor('CHARACTER'),
    face_head: 'A neon visor with the hair shaved back on one side',
    worn_details: 'A holstered sidearm on the left hip',
  };

  it('enumerates every declared feature per facing, rather than asking for one witness', () => {
    const prompt = generatePrompt('CHARACTER', defaultSubjectFor('CHARACTER'), BOTH);
    const camera = sectionOf(prompt, 'PROJECTION, CAMERA AND OBJECT ORIENTATION');

    expect(camera).toContain(`### ${ONE_SIDED_FEATURES_HEADING}`);
    for (const feature of ['undercut', 'holstered sidearm and pouch']) {
      expect(camera, feature).toContain(
        `**The subject carries the ${feature} on its left, and nowhere on its right.**`,
      );
    }
    // Four facings for each of the two, which is the half the delegation could never produce: it
    // asked for one feature and the second was left unconstrained however well the first was traced.
    // Counted inside this subsection alone — the leading-side ledger elsewhere in this section is a
    // list of the same shape, and a count over the whole section would pass on either of them.
    const subsection = camera.slice(camera.indexOf(`### ${ONE_SIDED_FEATURES_HEADING}`));
    const lines = subsection.slice(0, subsection.indexOf('\n### ', 1)).split('\n');
    expect(lines.filter((line) => line.startsWith('- **'))).toHaveLength(8);
  });

  it('replaces section 9’s witness bullet where it has something to name', () => {
    const audit = sectionOf(
      generatePrompt('CHARACTER', defaultSubjectFor('CHARACTER'), BOTH),
      'LAYOUT AND SELF-AUDIT',
    );

    expect(audit).toContain('Trace **every** feature section 3 lists as one-sided');
    expect(audit).not.toContain('**chirality witness**');
  });

  it('keeps the witness bullet where the subject is free text it cannot read', () => {
    // The bound, and the reason the delegation is not deleted. Every subject field is an unfiltered
    // combo box, so a reader can describe a one-sided feature in their own words — and a sheet whose
    // compiler derived nothing would otherwise lose the chirality check altogether.
    const prompt = generatePrompt('CHARACTER', TYPED, BOTH);

    expect(sectionOf(prompt, 'LAYOUT AND SELF-AUDIT')).toContain('**chirality witness**');
    expect(sectionOf(prompt, 'PROJECTION, CAMERA AND OBJECT ORIENTATION')).not.toContain(
      ONE_SIDED_FEATURES_HEADING,
    );
  });

  it('pairs the ledger with the audit wherever there is a second view to compare', () => {
    // The pairing is what makes the sheet checkable: section 3 says what each view holds and section
    // 9 asks for it to be traced. They part company in exactly one place and it is deliberate — the
    // directional audit is gated on the sheet holding more than one facing, and the ledger is not,
    // because a single-facing sheet still has to be told which attribute is one-sided. `S3-cutout-rig`
    // is why: it failed two runs of three by duplicating the holster onto both thighs and by
    // splitting the sidearm and the pouch one to each flank, on a sheet with nothing to compare.
    for (const directions of DIRECTION_SETS) {
      for (const subject of [defaultSubjectFor('CHARACTER'), TYPED]) {
        const prompt = generatePrompt('CHARACTER', subject, withOutput({ ...BOTH, directions }));
        const named = sectionOf(prompt, 'PROJECTION, CAMERA AND OBJECT ORIENTATION').includes(
          ONE_SIDED_FEATURES_HEADING,
        );
        const audit = sectionOf(prompt, 'LAYOUT AND SELF-AUDIT');
        const traced = audit.includes('Trace **every** feature section 3 lists as one-sided');
        const where = `${directions}: ledger ${String(named)}, audit ${String(traced)}`;

        // Declared or free text decides the ledger, and it decides which of section 9's two
        // chirality bullets appears — never neither, wherever there is a directional audit at all.
        expect(named, where).toBe(subject !== TYPED);
        if (audit.includes('### Directional audit')) {
          expect(traced, where).toBe(named);
          expect(audit.includes('**chirality witness**'), where).toBe(!named);
        } else {
          expect(traced, where).toBe(false);
        }
      }
    }
  });

  it('yields to an identity lock, which is the one route by which a side is already settled', () => {
    // The self-contradiction this closes. Section 3's own default applies "where section 1 names
    // such a feature without saying which side carries it", and section 7 says that where the lock
    // fixes a side "this sheet does not choose one" — so a block stating the left flatly produced
    // one prompt whose section 7 said right, whose section 3 said left, and whose section 9 audited
    // against the left. No pool value names a side, so the survey behind `oneSidedOptions` cannot
    // reach this; the lock is free text and can.
    const locked = generatePrompt(
      'CHARACTER',
      defaultSubjectFor('CHARACTER'),
      withOutput({ ...BOTH, identityLock: 'The undercut is shaved on the subject’s right side.' }),
    );
    const camera = sectionOf(locked, 'PROJECTION, CAMERA AND OBJECT ORIENTATION');

    expect(camera).toContain('the lock wins and this');
    expect(camera).toContain('read with its two flanks exchanged');
  });

  it('says nothing about the lock on the twelve sheets in thirteen that carry none', () => {
    const camera = sectionOf(
      generatePrompt('CHARACTER', defaultSubjectFor('CHARACTER'), BOTH),
      'PROJECTION, CAMERA AND OBJECT ORIENTATION',
    );

    expect(camera).toContain(ONE_SIDED_FEATURES_HEADING);
    expect(camera).not.toContain('the lock wins');
  });

  it('compares a view with its opposite only where the sheet holds such a pair', () => {
    // `MIRROR_PAIRS` rather than `MULTI_DIRECTION`, for the reason `promptConditions.ts` gives about
    // that flag: the classic sets turn one way only, so no view there leads with the flank another
    // leads with, and the sentence would be instruction about a comparison the sheet cannot make.
    // The two instructions beside it — do not rotate it into shot, do not draw a second copy — are
    // what a sheet with one facing needs most, so they are not gated with it.
    const OPPOSITE = 'reads at the same prominence as the view opposite';
    const subject = defaultSubjectFor('CHARACTER');

    const seen = new Set<boolean>();
    for (const directions of DIRECTION_SETS) {
      const camera = sectionOf(
        generatePrompt('CHARACTER', subject, withOutput({ ...BOTH, directions })),
        'PROJECTION, CAMERA AND OBJECT ORIENTATION',
      );
      const holdsPair = camera.includes('This sheet holds both members of an opposite-turn pair');
      seen.add(holdsPair);

      expect(camera.includes(OPPOSITE), `${directions}: pair ${String(holdsPair)}`).toBe(holdsPair);
      expect(camera, directions).toContain('do not draw a second copy on the other flank');
    }
    // Both sides of the gate reached, or the assertion above is agreeing with itself: every set
    // holding a pair would make it a check that the sentence is always there, and none holding one
    // would make it a check that it never is.
    expect(seen, 'the sweep reached only one side of the gate').toEqual(new Set([true, false]));
  });

  it('drops the per-facing visibility overhead and keeps the side, which that camera can still lose', () => {
    // From the vertical a turn hides nothing, so there is no visibility to enumerate — and the
    // mirrored copy section 3's plan-view bullet forbids is precisely the one that moves a left-sided
    // feature onto the subject's right, so naming it still matters.
    const overhead = generatePrompt(
      'CHARACTER',
      defaultSubjectFor('CHARACTER'),
      withOutput({ ...BOTH, projection: 'PURE_TOPDOWN', cameraElevation: 90 }),
    );
    const camera = sectionOf(overhead, 'PROJECTION, CAMERA AND OBJECT ORIENTATION');

    expect(camera).toContain('**The subject carries the undercut on its left, and nowhere on its right.**');
    expect(camera).not.toContain('its own side squarely faces the camera');
  });

  it('still states the side on a sheet with one facing, which is where it was measured failing', () => {
    // Deliberately not gated on `MULTI_DIRECTION`, unlike the leading-side ledger beside it: a
    // single-facing sheet has no pair to compare and still has to be told which attribute is
    // one-sided. `S3-cutout-rig` is why — it draws one facing and failed the same rule two runs of
    // three, once by duplicating the holster onto both thighs and once by splitting the sidearm and
    // the pouch one to each flank. The list is one line long there, and that line is the answer.
    const single = generatePrompt(
      'CHARACTER',
      defaultSubjectFor('CHARACTER'),
      withOutput({ directions: 'SINGLE_FRONT' }),
    );
    const camera = sectionOf(single, 'PROJECTION, CAMERA AND OBJECT ORIENTATION');

    expect(camera).toContain('**The subject carries the undercut on its left, and nowhere on its right.**');
    expect(camera).toContain('- **front** — both flanks are edge-on');
  });
});

/** One stored sheet address, as the facing sweep compiles it. */
interface FacingAddress {
  readonly directionalMode: DirectionalMode;
  readonly directions: DirectionSet;
  readonly sheetIndex: number;
}

/** One case of the facing sweep: its name, the subject and the addresses it compiles. */
type FacingCase = readonly [
  name: string,
  category: SubjectCategory,
  subject: SubjectDefinition,
  addresses: readonly FacingAddress[],
];

describe('generatePrompt — section 3 on a sheet that covers one facing', () => {
  /**
   * The defect: section 3 told a single-facing sheet that “one camera” *never* means every component
   * faces the same way, thirteen lines above the yaw block telling it that every component on the
   * sheet is drawn at one orientation. Both sentences were in the same section, and the second was
   * the true one — the first is written for a sheet with several facings, and was emitted
   * unconditionally.
   *
   * Only some of section 3 was gated, so this sweeps the whole of it rather than pinning the one
   * clause that was found by reading a compiled prompt.
   */
  const SECTION = 'PROJECTION, CAMERA AND OBJECT ORIENTATION';

  /**
   * Every clause in section 3 that is written for a sheet holding more than one facing.
   *
   * Kept as a list rather than as a rule about the prose because there is no rule to write: what
   * makes a sentence multi-facing is what it claims, not how it is spelled. The list is held honest
   * from the other end instead — the second test below fails if one of these stops appearing on a
   * multi-facing sheet, so an entry cannot rot into a phrase nobody emits.
   */
  const MULTI_FACING_CLAUSES = [
    // First, so a regression fails naming the reported defect rather than a heading beside it.
    'never means that every component faces the same way',
    'components that turn beneath it',
    '### The object yaws this sheet requires',
    '### Rotation, not redesign',
    '### One turntable, not several drawings',
    '### Landmarks are the evidence that it rotated',
    '### Silhouette and rotation carry the direction',
    // Kept to a fragment the template does not wrap across a line, and one that names no section
    // number: either would fail this test on a reflow or an inserted section rather than on the
    // clause reaching a sheet that has no second facing to prefer.
    'names a direction for a component, that direction wins outright',
  ];

  // Every plan table each category can be drawn from, each compiled with the subject that selects it:
  // an assembly base draws sheets of its own (issue #283), so the default subject alone never compiles
  // OBJECT's standard sheets. One case per subject and stored mode, and one per sheet of an ICON
  // subject, keeps each within the one-second limit a slow runner stands in for: an ICON roster's
  // sheets in one test passed it. ICON alone compiles each resolved address once
  // (`resolvedSheetAddress`), and `promptCompilerIconSkip*.test.ts` hold its skipped pairings to the
  // prompt their resolution names.
  const FACING_BASES = assemblyBaseCases();
  const FACING_CASES = FACING_BASES.flatMap(([name, category, subject]): FacingCase[] => {
    const addresses = DIRECTIONAL_MODES.flatMap((directionalMode) =>
      DIRECTION_SETS.flatMap((directions) =>
        sheetIndicesOf(category, subject, directionalMode, directions).map((sheetIndex) => ({
          directionalMode,
          directions,
          sheetIndex,
        })),
      ),
    );
    if (category !== 'ICON') {
      return DIRECTIONAL_MODES.map((mode) => [
        `${name}, ${mode}`,
        category,
        subject,
        addresses.filter(({ directionalMode }) => directionalMode === mode),
      ]);
    }
    const seen = new Set<string>();
    return addresses.flatMap((at): FacingCase[] => {
      const address = resolvedSheetAddress(
        category,
        subject,
        at.directionalMode,
        at.directions,
        at.sheetIndex,
      );
      if (seen.has(address)) return [];
      seen.add(address);
      return [[`${name}, sheet ${String(at.sheetIndex + 1)}`, category, subject, [at]]];
    });
  });

  it.each(FACING_CASES)(
    'carries no clause written for several facings, on %s',
    (_name, category, subject, addresses) => {
      for (const { directionalMode, directions, sheetIndex } of addresses) {
        const output = withOutput({ directionalMode, directions, sheetIndex });
        // Asked of the *resolved* sheet, because a category narrows both the mode and the set — an
        // interface widget compiles one facing whatever the two controls say. `sheetPlanFor` and
        // `sheetDirections` each resolve for themselves, so the stored values go in raw.
        const plan = sheetPlanFor(category, subject, directionalMode, directions, sheetIndex);
        if (sheetDirections(category, output, plan).covered.length > 1) continue;

        const section = sectionOf(generatePrompt(category, subject, output), SECTION);
        const where = `${category}/${subject.anatomy}/${directionalMode}/${directions}/${String(sheetIndex)}`;
        for (const clause of MULTI_FACING_CLAUSES) {
          expect(section, `${where} carries "${clause}"`).not.toContain(clause);
        }
      }
    },
  );

  it('splits the facing sweep over every assembly-base case, ICON’s rosters sheet by sheet', () => {
    const covered = new Set(FACING_CASES.map(([, , subject]) => subject));
    expect(FACING_BASES.every(([, , subject]) => covered.has(subject))).toBe(true);
    expect(FACING_CASES.some(([, , , addresses]) => addresses.length > 0)).toBe(true);
  });

  it('still emits every one of those clauses where the sheet does hold several facings', () => {
    // What stops the list above rotting into a set of phrases the template no longer writes, which
    // would leave the sweep passing while checking nothing.
    const section = sectionOf(
      generatePrompt(
        'CHARACTER',
        SUBJECT,
        withOutput({ directionalMode: 'CORE_DIRECTIONAL_VARIANTS', directions: 'FIVE_CLASSIC' }),
      ),
      SECTION,
    );
    for (const clause of MULTI_FACING_CLAUSES) {
      expect(section, `no multi-facing sheet writes "${clause}" any more`).toContain(clause);
    }
  });

  it('defines the primary assembly direction it names', () => {
    // The second half of the same defect: the field is printed unconditionally and the paragraph
    // saying what it means sat inside the multi-facing block, so a single-facing prompt named the
    // term that decides what an undirected component faces and never said what it was. Section 4
    // cites it — “in the primary direction” — so the term is load-bearing on this sheet too.
    const single = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ directionalMode: 'SINGLE_DIRECTION_POSE_LIBRARY' }),
    );
    const section = sectionOf(single, SECTION);

    expect(section).toContain('### What “primary assembly direction” means');
    expect(section).toContain('On this sheet it is the single object yaw stated above');
    expect(single).toContain('in the primary direction');
  });

  it('prints the one facing the same way in both bullets that state it', () => {
    // `DIRECTIONS_DESCRIPTION` and `PRIMARY_DIRECTION` are the same facing on a single-facing sheet,
    // printed two lines apart — and they disagreed about capitalisation, which reads as two
    // different things. Derived from the compiled text rather than written out, so the assertion is
    // that the two agree rather than that either says `Front`.
    const section = sectionOf(
      generatePrompt('CHARACTER', SUBJECT, withOutput({ directions: 'SINGLE_FRONT' })),
      SECTION,
    );
    const required = /^- Directions required: (.+)$/m.exec(section)?.[1];
    const primary = /^- Primary assembly direction: (.+)$/m.exec(section)?.[1];

    expect(required).toBeDefined();
    expect(primary).toBe(required);
  });
});

describe('generatePrompt — technical settings in prose', () => {
  it('states the resolution profile and surface detail as prose, not as identifiers', () => {
    // v1 interpolated the enum raw, so the prompt read "Selected profile: HIGH_RESOLUTION_PIXEL_ART".
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ resolutionProfile: 'HIGH_RESOLUTION' }));
    expect(prompt).toContain('- Resolution profile: High resolution');
    expect(prompt).not.toContain('HIGH_RESOLUTION');
  });

  it('scales the pixel-discipline minimum to the component size a custom profile states', () => {
    // The two statements of scale in section 2 have to agree, and `CUSTOM` is the one profile whose
    // scale lives in the target-size field rather than in the profile itself. A 16 × 16 icon whose
    // smallest permitted feature was 2 × 2 asked for a sprite drawn in sixteenths of itself, and the
    // generator resolved that by discarding one half of the instruction.
    // An ICON symbol set, because the component wording is the one a sheet of whole units takes and
    // no CHARACTER sheet is one — every plan that category has draws parts of a figure.
    const icon = generatePrompt(
      'ICON',
      defaultSubjectFor('ICON'),
      withOutput({
        renderStyle: 'RETRO_PIXEL_ART',
        resolutionProfile: 'CUSTOM',
        spriteTargetSize: '16 × 16 px',
      }),
    );
    expect(icon).toContain('- Target component size: 16 × 16 px');
    expect(icon).toContain('No feature smaller than 1 × 1 native pixels.');

    const large = generatePrompt(
      'ICON',
      defaultSubjectFor('ICON'),
      withOutput({
        renderStyle: 'RETRO_PIXEL_ART',
        resolutionProfile: 'CUSTOM',
        spriteTargetSize: '512 × 512 px',
      }),
    );
    // *Delivered* rather than *native*, and the pair above is what shows the unit tracking the gate
    // rather than the figure: a 512-pixel component fills its share of the canvas already, so
    // `nativeGridScale` finds nothing to enlarge and section 2 emits no block defining a native
    // pixel. The 16 × 16 icon does have one, so it counts in native pixels.
    expect(large).toContain('No feature smaller than 3 × 3 delivered pixels.');
  });

  it('names the quantity the target size actually states, which the sheet decides', () => {
    // The defect: one line reading `- Target component size: 48 × 96 px assembled`, a label and a
    // value contradicting each other, on the sheet whose components are a head, a torso, a pelvis
    // and twelve limb segments. None of them is 48 × 96; the largest is a torso.
    const rig = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({
        directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION',
        rigMode: 'CUTOUT_RIG',
        resolutionProfile: 'CUSTOM',
        spriteTargetSize: '48 × 96 px assembled (2 metres tall at 48 px per metre)',
      }),
    );
    expect(rig).toContain(
      '- Target assembled size, for the complete subject once its pieces are put together:',
    );
    expect(rig).toContain('48 × 96 px assembled (2 metres tall at 48 px per metre)');
    expect(rig).not.toContain('- Target component size:');

    // The same words on a sheet that states a size per unit keep the component wording, so the split
    // is about which sheet is drawn rather than about the text in the field. A CHARACTER pose library
    // is *not* that contrast — it draws a head, a torso, a pelvis and limb variants, so it states an
    // assembly like the rig does. An ICON symbol set is, because its components are whole icons.
    const icons = generatePrompt(
      'ICON',
      defaultSubjectFor('ICON'),
      withOutput({
        directionalMode: 'SINGLE_DIRECTION_POSE_LIBRARY',
        resolutionProfile: 'CUSTOM',
        spriteTargetSize: '48 × 96 px assembled (2 metres tall at 48 px per metre)',
      }),
    );
    expect(icons).toContain('- Target component size: 48 × 96 px assembled');
    expect(icons).not.toContain('Target assembled size');

    // And the pose library takes the assembled wording, which is the widening this test is named
    // for: before it, a sheet of parts was told a size it draws nothing at.
    const poses = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({
        directionalMode: 'SINGLE_DIRECTION_POSE_LIBRARY',
        resolutionProfile: 'CUSTOM',
        spriteTargetSize: '48 × 96 px assembled (2 metres tall at 48 px per metre)',
      }),
    );
    expect(poses).toContain('- Target assembled size, for the complete subject once its pieces are put');
    expect(poses).not.toContain('- Target component size:');
  });

  it('never points the profile line at a target-size line that is not there', () => {
    // The assembled wording says "stated below", and the target-size line is an `[OPTIONAL:…]` that
    // drops on an empty field — so keying it on the *sheet* left a rig sheet with an empty box
    // telling the generator to work to a size the prompt does not carry. It keys on the field
    // instead, and the base wording covers the empty case as it always did, by saying *where one is
    // stated*.
    const blank = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({
        directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION',
        rigMode: 'CUTOUT_RIG',
        resolutionProfile: 'CUSTOM',
        spriteTargetSize: '',
      }),
    );
    expect(blank).not.toContain('Target assembled size');
    expect(blank).not.toContain('- Target component size:');
    expect(blank).not.toContain('target assembled size stated below');
    expect(blank).toContain(
      '- Resolution profile: Custom — work to the target component size where one is stated',
    );
  });

  it('reads the rig sheet’s assembled figure as no component size at all', () => {
    // Three of section 2's features are about one component, and each of them keyed off a figure no
    // component has. `CUSTOM` is the gate all three share, so this is the configuration where the
    // old behaviour was visible: a 24 × 24 assembled figure put a 1 × 1 minimum feature and the
    // sprite-scale bullets on a sheet of pieces, and derived a native-grid enlargement from a canvas
    // priced for fifteen whole characters.
    const rig = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({
        directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION',
        rigMode: 'CUTOUT_RIG',
        renderStyle: 'RETRO_PIXEL_ART',
        resolutionProfile: 'CUSTOM',
        spriteTargetSize: '24 × 24 px assembled',
      }),
    );
    // The finest rung, in delivered pixels because no native grid was derived either. Not the
    // unstated middle rung: a floor keyed off a figure no component has can only be too coarse, and
    // too coarse forbids detail a limb segment legitimately needs.
    expect(rig).toContain('No feature smaller than 1 × 1 delivered pixels.');
    // And the profile line above it no longer promises a component size the sheet does not state.
    expect(rig).toContain('- Resolution profile: Custom — work to the target assembled size stated below');
    expect(rig).not.toContain('every component is designed silhouette-first');
    expect(rig).not.toContain(NATIVE_GRID_HEADING);

    // The identical size on an ICON symbol set, where the components are what it measures, still
    // reaches all three — which is what shows the withdrawal is the sheet's doing.
    const icons = generatePrompt(
      'ICON',
      defaultSubjectFor('ICON'),
      withOutput({
        directionalMode: 'SINGLE_DIRECTION_POSE_LIBRARY',
        renderStyle: 'RETRO_PIXEL_ART',
        resolutionProfile: 'CUSTOM',
        spriteTargetSize: '24 × 24 px assembled',
      }),
    );
    expect(icons).toContain('No feature smaller than 1 × 1 native pixels.');
    expect(icons).toContain('every component is designed silhouette-first');
    expect(icons).toContain(NATIVE_GRID_HEADING);
  });

  it('adds the sprite-scale bullets only where the target is sprite-sized and the style is pixel', () => {
    const spriteScale = withOutput({
      renderStyle: 'RETRO_PIXEL_ART',
      resolutionProfile: 'CUSTOM',
      spriteTargetSize: '16 × 16 px',
    });

    // At sprite scale the pixel-discipline section grows the silhouette-first rules, beside the
    // target-size line the bullets refer back to.
    const icon = generatePrompt('ICON', defaultSubjectFor('ICON'), spriteScale);
    expect(icon).toContain('- Target component size: 16 × 16 px');
    expect(icon).toContain('every component is designed silhouette-first');

    // A larger target keeps the generic discipline alone — no bullet, and no blank line where the
    // optional was, which is what the OPTIONAL marker exists to guarantee. The subject states no
    // display size here, since a smaller one is what the next case is about.
    const large = generatePrompt(
      'ICON',
      { ...defaultSubjectFor('ICON'), role: '' },
      withOutput({ ...spriteScale, spriteTargetSize: '128 × 128 px' }),
    );
    expect(large).not.toContain('silhouette-first');

    // The same large drawing shown at the default 24 px is sprite-sized where it is seen, so the
    // bullets fire on the display size and say so (audit finding P6).
    const shownSmall = generatePrompt(
      'ICON',
      defaultSubjectFor('ICON'),
      withOutput({ ...spriteScale, spriteTargetSize: '128 × 128 px' }),
    );
    expect(shownSmall).toContain('- The smallest display size above is sprite scale');

    // A painted sheet drops the whole pixel-discipline block, sprite-sized target or not — these
    // are pixel rules, and a painted 16 px icon is a different discipline this section does not
    // claim to state.
    const painted = generatePrompt(
      'ICON',
      defaultSubjectFor('ICON'),
      withOutput({ ...spriteScale, renderStyle: 'PAINTED_2D' }),
    );
    expect(painted).not.toContain('silhouette-first');
    expect(painted).not.toContain('Pixel discipline');
  });

  it('states the native grid and the scale it is delivered at, in all three places at once', () => {
    // The defect: section 0 forbade upscaling a smaller canvas while section 2 stated a component
    // size a sheet over a thousand pixels wide can only satisfy by enlarging one — so the size was
    // read as a mood, and a sheet came back carrying far more interior detail than the grid it named
    // could hold. Nothing here re-derives the figure; `nativeGridScale.test.ts` pins the arithmetic.
    // A FONT's capitals, because a native grid is derived from a *component* size and no CHARACTER
    // sheet states one — every plan that category has draws parts of a figure — and because the sheet
    // can be drawn wide, where ICON's grid is held square.
    const prompt = generatePrompt(
      'FONT',
      defaultSubjectFor('FONT'),
      withOutput({
        renderStyle: 'PIXEL_ART',
        resolutionProfile: 'CUSTOM',
        spriteTargetSize: '16 × 32 px',
      }),
    );

    // Section 0 no longer forbids the one enlargement pixel art is made of.
    expect(prompt).toContain('What that forbids is **resampling**');
    expect(prompt).toContain(
      'A native pixel grid presented at a whole-number multiple\n   does none of that',
    );

    // Section 2 says which of the two things the size is, and states the multiple as a figure.
    expect(prompt).toContain('### The native grid, and the scale it is delivered at');
    expect(prompt).toContain('**The target component size above is a native pixel grid');
    // Twenty-six components at a 16 × 32 grid, each given half its own size of clearance, seat
    // 10 × 3 on the nominal 1024 × 576 sheet at 4× and 8 × 2 at 5× — ten short. The count is
    // asserted beside it so a change to the sheet plan fails here naming its own cause rather than
    // the figure.
    expect(prompt).toContain('Exactly 26 components');
    expect(prompt).toContain('**4× or more**');
    // And the enlargement is the one that adds nothing, which is what the report's sheet failed.
    expect(prompt).toContain('The enlargement adds nothing');

    // Section 9 audits what the delivered sheet holds against that grid.
    expect(prompt).toContain('Nothing on any component is finer than one native pixel');
  });

  it('derives that scale from this sheet’s own shape and its own component count', () => {
    // The two arguments the compiler has to pass and could pass wrongly without any test noticing:
    // the sheet's aspect ratio and how many components it asks for. Both change the answer, so both
    // are pinned by a second configuration that differs in one of them.
    const grid = {
      renderStyle: 'PIXEL_ART',
      resolutionProfile: 'CUSTOM',
      spriteTargetSize: '16 × 32 px',
    } as const;

    // A square sheet is 1024 × 1024 rather than 1024 × 576, so the same twenty-six capitals fit at
    // 5× — 8 × 4 seats them, and 6× seats 7 × 3.
    const square = generatePrompt(
      'FONT',
      defaultSubjectFor('FONT'),
      withOutput({ ...grid, aspectRatio: 'SQUARE_1_1' }),
    );
    expect(square).toContain('Exactly 26 components');
    expect(square).toContain('**5× or more**');

    // And a sheet asking for fewer of them on the same canvas is enlarged more: a PORTRAIT
    // expression set is twelve, which 7 × 2 seats at 6×.
    const sparse = generatePrompt(
      'PORTRAIT',
      defaultSubjectFor('PORTRAIT'),
      withOutput({ ...grid, aspectRatio: 'WIDE_16_9' }),
    );
    expect(sparse).toContain('Exactly 12 components');
    expect(sparse).toContain('**6× or more**');
  });

  it('leaves section 0’s rule unqualified where there is no native grid', () => {
    const grid = {
      renderStyle: 'PIXEL_ART',
      resolutionProfile: 'CUSTOM',
      spriteTargetSize: '16 × 32 px',
    } as const;

    // A painted sheet has no grid of placed pixels to multiply, so the carve-out would be permission
    // to enlarge nothing in particular.
    const painted = generatePrompt(
      'ICON',
      defaultSubjectFor('ICON'),
      withOutput({ ...grid, renderStyle: 'PAINTED_2D' }),
    );
    expect(painted).toContain('do not upscale a smaller one');
    expect(painted).not.toContain('The native grid, and the scale');
    // Item 5 is word for word what it was, the scoping sentence included — a prompt with no grid to
    // carve out pays nothing for one, which is what keeps the tightest preset inside its budget.
    expect(painted).not.toContain('resampling');

    // A profile that is a scale already states its own figure; a second one is two answers.
    const profiled = generatePrompt(
      'ICON',
      defaultSubjectFor('ICON'),
      withOutput({ ...grid, resolutionProfile: 'RETRO_16_BIT' }),
    );
    expect(profiled).not.toContain('The native grid, and the scale');

    // A component already large enough to fill its share of the canvas is delivered at 1:1, which is
    // what section 0 says on its own.
    const large = generatePrompt(
      'ICON',
      defaultSubjectFor('ICON'),
      withOutput({ ...grid, spriteTargetSize: '512 × 512 px' }),
    );
    expect(large).toContain('- Target component size: 512 × 512 px');
    expect(large).not.toContain('The native grid, and the scale');

    // A sheet whose components are the parts of one subject states no component size at all, so
    // there is nothing to derive a grid from however pixel-art and however custom it is.
    const parts = generatePrompt('CHARACTER', SUBJECT, withOutput(grid));
    expect(parts).not.toContain('The native grid, and the scale');

    // And the default studio state states no size at all, so nothing is derived from one.
    expect(generatePrompt('ICON', defaultSubjectFor('ICON'), OUTPUT)).not.toContain(
      'The native grid, and the scale',
    );
  });

  it('names one projection and one elevation', () => {
    const prompt = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ projection: 'TRUE_ISOMETRIC', cameraElevation: 35.26 }),
    );
    expect(prompt).toContain('- Projection: True isometric.');
    expect(prompt).toContain('- Camera elevation: 35.26° above the horizon');
    // The v1 camera named three mutually exclusive projections in one sentence.
    expect(prompt).not.toContain('dimetric/isometric');
  });

  it('narrows a single-direction sheet to one facing, whatever set is chosen', () => {
    // The set is the *run list* for a rig — one sheet per direction. Emitting all eight against a
    // fifteen-component contract would ask for 120 pieces and 15 in the same prompt.
    const rig = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ directionalMode: 'CUTOUT_RIG_SINGLE_DIRECTION', directions: 'EIGHT_COMPASS' }),
    );
    expect(rig).toContain('- Directions required: South\n');
    expect(rig).toContain('- Primary assembly direction: South');
    // Every other facing is named exactly once, on section 6's list of the sheets that carry them —
    // which is a statement about the batch rather than an instruction to draw them here. Everywhere
    // else in the prompt this sheet is a single facing, so the list's own lines are the only thing
    // dropped from the assertion rather than the whole check being narrowed to one section.
    const outsideTheSeriesList = rig
      .split('\n')
      .filter((line) => !line.startsWith('- **Sheet '))
      .join('\n');
    expect(outsideTheSeriesList).not.toContain('south-west');

    // And it follows the chosen set's *first* facing, so eight runs cover eight sheets.
    const cardinal = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ directionalMode: 'SINGLE_DIRECTION_POSE_LIBRARY', directions: 'FOUR_CARDINAL' }),
    );
    expect(cardinal).toContain('- Primary assembly direction: South');
  });

  it('steers the core directional mode by the chosen set, in section 3 and section 4 alike', () => {
    // The control the core used to discard. Its inventory is built from the same tuple section 3
    // lists, so the two cannot disagree about which views the sheet owes — and a four-cardinal core
    // asks for exactly those four, not the five the old fixed set pinned.
    const cardinal = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ directionalMode: 'CORE_DIRECTIONAL_VARIANTS', directions: 'FOUR_CARDINAL' }),
    );
    expect(cardinal).toContain('- Directions required: South, west, north, east');
    expect(cardinal).toContain('- Primary assembly direction: South');
    expect(cardinal).toContain('Heads: south, west, north, east');
    expect(cardinal).not.toContain('front-three-quarter');

    // The five-classic set stays exactly what the old fixed core drew, front leading — 0° and 180°
    // are their own mirror, so this is the smallest set whose drawn views face the camera.
    const classic = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ directionalMode: 'CORE_DIRECTIONAL_VARIANTS', directions: 'FIVE_CLASSIC' }),
    );
    expect(classic).toContain(
      '- Directions required: Front, front-three-quarter, right side, back-three-quarter, back',
    );
    expect(classic).toContain('- Primary assembly direction: Front');
  });

  it('splits the eight-compass core into a cardinal and a diagonal sheet, each owing only its own views', () => {
    // Eight nearly adjacent yaws on one page are what a generator blurs together, and six pieces at
    // eight views would breach the component ceiling on half the categories — so the eight-compass
    // core is two sheets of four orthogonal views, and each prompt asks for its own half alone.
    const eightWay = withOutput({
      directionalMode: 'CORE_DIRECTIONAL_VARIANTS',
      directions: 'EIGHT_COMPASS',
    });
    const cardinals = generatePrompt('CHARACTER', SUBJECT, { ...eightWay, sheetIndex: 0 });
    expect(cardinals).toContain('- Directions required: South, west, north, east');
    expect(cardinals).toContain('Heads: south, west, north, east');
    expect(cardinals).toContain('### Component inventory: Directional core — cardinal facings — 12 in total');
    // The diagonals appear only in section 6's series list, as another sheet's job — never as a
    // view this sheet's own inventory asks for.
    expect(cardinals).not.toContain('Heads: south, south-west');

    const diagonals = generatePrompt('CHARACTER', SUBJECT, { ...eightWay, sheetIndex: 1 });
    expect(diagonals).toContain('- Directions required: South-west, north-west, north-east, south-east');
    expect(diagonals).toContain('Heads: south-west, north-west, north-east, south-east');
    expect(diagonals).toContain('### Component inventory: Directional core — diagonal facings — 12 in total');

    // And the articulation run behind them is steered to its facing.
    const limbs = generatePrompt('CHARACTER', SUBJECT, {
      ...eightWay,
      sheetIndex: 2,
      primaryDirection: 'north-east',
    });
    expect(limbs).toContain('- Directions required: North-east');
    expect(limbs).toContain('- Primary assembly direction: North-east');
    expect(limbs).toContain('Exactly 34 components');
  });

  it('puts the background key in the contract and in the self-audit', () => {
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ backgroundKey: 'MAGENTA_FF00FF' }));
    expect(prompt).toContain('Background is uniform flat magenta #FF00FF, filling all space');
    expect(prompt).toContain('Background is uniform flat magenta #FF00FF with no shadow');
  });
});

describe('generatePrompt — the machine and its palette', () => {
  it('says nothing about either when neither is set', () => {
    // Both are opt-in, and the default studio must not carry a hardware contract nobody asked for.
    const prompt = generatePrompt('CHARACTER', SUBJECT, OUTPUT);

    expect(prompt).not.toContain('### Target hardware');
    expect(prompt).not.toContain('### Palette —');
    // The colour budget is the line a pinned palette supersedes, so it has to be here when none is.
    expect(prompt).toContain('- Palette strategy: ');
  });

  it('states the machine’s geometry and names it, without a word about colour', () => {
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ hardwareProfile: 'GAME_BOY' }));
    const profile = HARDWARE_PROFILES.GAME_BOY;
    if (profile === null) throw new Error('the Game Boy profile should ship.');

    expect(prompt).toContain(`### Target hardware — ${profile.name}`);
    for (const constraint of profile.constraints) expect(prompt).toContain(`- ${constraint}`);
    // The identifier never reaches the prompt — the machine's name does.
    expect(prompt).not.toContain('GAME_BOY');
  });

  it('lists every entry of a fixed palette, and drops the budget line it supersedes', () => {
    const prompt = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ palette: 'GAME_BOY_DMG', paletteLimit: 'RESTRAINED_64_COLOR' }),
    );
    const palette = PALETTES.GAME_BOY_DMG;
    if (palette === null || palette.space.kind !== 'FIXED') throw new Error('DMG should be a fixed palette.');

    expect(prompt).toContain(`### Palette — ${palette.name}`);
    for (const entry of palette.space.entries) expect(prompt).toContain(entry);
    // The rule the whole feature turns on: a budget cannot say "four shades of green", so where a
    // palette does, the budget is not stated at all rather than stated alongside and contradicting.
    expect(prompt).not.toContain('- Palette strategy: ');
    expect(prompt).not.toContain(promptText.PALETTE_TEXT.RESTRAINED_64_COLOR);
  });

  it('states a palette the reader loaded exactly as it states a machine’s', () => {
    // The whole of issue #301 in one case: colours no file in this repository declares reach section
    // 2 under the reader's own name, and take the budget's place there as a machine's list would.
    const prompt = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({
        palette: 'CUSTOM',
        customPalette: { name: 'Dusk Harbour', entries: ['#102030', '#405060', '#9FD3C7'] },
        paletteLimit: 'RESTRAINED_64_COLOR',
      }),
    );

    expect(prompt).toContain('### Palette — Dusk Harbour');
    expect(prompt).toContain('exactly one of the 3 colours of Dusk Harbour, listed below');
    for (const entry of ['#102030', '#405060', '#9FD3C7']) expect(prompt).toContain(entry);

    // No machine behind it, so none of the three things a machine states is invented for it — and
    // the block ends on its entries rather than on the blank a missing note would leave.
    expect(prompt).not.toContain('sRGB approximation');
    expect(prompt).not.toContain('- Palette strategy: ');
    // A machine's block closes on its `note`; a loaded palette has none, and a part left empty would
    // leave a blank paragraph where that sentence was.
    expect(paletteBlock(prompt).trimEnd()).not.toContain(BLANK_PARAGRAPH);
  });

  it('says nothing of a custom palette with no colours loaded into it', () => {
    // Choosing the option is not pinning a palette. Until a file is read the sheet is exactly as it
    // was under FREE, which is what keeps the budget line and the budget control from both going.
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ palette: 'CUSTOM' }));

    expect(prompt).not.toContain('### Palette —');
    expect(prompt).toContain('- Palette strategy: ');
  });

  it('calls an approximated palette’s entries an approximation, without loosening the rule', () => {
    // The DMG holds a two-bit shade index and shows it through a green LCD, so naming four hexes
    // "the colours of the original Game Boy" tells a generator something untrue about the hardware —
    // and invites it to improve on them from knowledge the hardware cannot supply.
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ palette: 'GAME_BOY_DMG' }));

    expect(prompt).not.toContain('one of the 4 colours of the original Game Boy (DMG)');
    expect(prompt).toContain('exactly one of the 4 colours, listed below');
    expect(prompt).toContain('are an sRGB approximation of');
    expect(prompt).toContain('not colour values the original Game Boy (DMG) holds');
    // The ambient-light point is the reason no four hexes can be the authoritative set, so the
    // prompt carries it rather than leaving the hedge unexplained.
    expect(prompt).toContain('shifts with the ambient light');
    // The caveat is about provenance and may not become an excuse to drift off the four.
    expect(prompt).toContain('No other colour appears on any component');
    expect(prompt).toContain('on this sheet they are the colours');
  });

  it('lets the three palettes that own their values keep the plain claim', () => {
    // PICO-8 is software and its sixteen are a literal in its source: hedging them would be its own
    // kind of wrong, and the caveat has to be absent rather than harmlessly present everywhere.
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ palette: 'PICO_8' }));

    expect(prompt).toContain('exactly one of the 16 colours of PICO-8, listed below');
    expect(prompt).not.toContain('sRGB approximation');
  });

  it.each([
    'GAME_BOY_DMG',
    'GAME_BOY_MONO',
    'NES',
    'ATARI_2600_NTSC',
    'COMMODORE_64',
    'ZX_SPECTRUM',
  ] as const)('never claims %s’s entries are the machine’s own colours', (id) => {
    // Every palette on the approximate side of the split, so the wording cannot be fixed for the
    // Game Boy alone and left overclaiming for the five machines with the same problem.
    const palette = PALETTES[id];
    if (palette === null) throw new Error(`${id} should ship.`);
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ palette: id }));

    expect(prompt).not.toContain(`colours of ${palette.name}, listed below`);
    expect(prompt).toContain('are an sRGB approximation of');
    expect(prompt).toContain(`not colour values ${palette.name} holds`);
  });

  it('states the Game Boy Color as a colour space, never as four greens', () => {
    // The two machines are one hardware profile apart and are routinely conflated. The DMG's list
    // must not reach the Color, and the Color's own block has to describe the 15-bit space.
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ palette: 'GAME_BOY_COLOR' }));

    expect(prompt).toContain('32768 colours in all');
    expect(prompt).toContain('No more than 56 distinct colours appear across the whole sheet.');
    expect(prompt).toContain('No single component carries more than 3 of them');
    for (const entry of ['#0F380F', '#306230', '#8BAC0F', '#9BBC0F']) expect(prompt).not.toContain(entry);
  });

  it('states the ladder rather than a list for a palette that is a colour space', () => {
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ palette: 'MEGA_DRIVE' }));

    expect(prompt).toContain('0, 36, 73, 109, 146, 182, 219, 255');
    expect(prompt).toContain('512 colours in all');
    expect(prompt).toContain('No more than 61 distinct colours appear across the whole sheet.');
  });

  it('excepts the background field from the palette, in the contract and in the block', () => {
    // Without this the two halves of the prompt contradict each other outright: section 0 fixes the
    // field at magenta, and the Game Boy's four greens pinned here do not contain it.
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ palette: 'GAME_BOY_DMG' }));

    expect(prompt).toContain(
      'The background field is the exception.\n   It stays the key colour named above.',
    );
    expect(prompt).toContain('it stays the key colour section 0 fixes, and is not drawn from this palette');
  });

  it('excepts a transparent field by its transparency, not by a colour it does not have', () => {
    // Both halves named a colour on every sheet, which read loosely until section 0 gained the clause
    // banning a painted field: a prompt that asks for alpha and says the field "stays the key colour"
    // disagrees with itself in one section. Each half branches on the key now, and this is the pair
    // that would see either of them slip back.
    const prompt = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ palette: 'GAME_BOY_DMG', backgroundKey: 'TRANSPARENT' }),
    );

    expect(prompt).toContain(
      'The background field is the exception.\n   It stays fully transparent, and takes no colour from the palette.',
    );
    expect(prompt).toContain('it stays fully transparent, and takes no colour from this palette');
    expect(prompt).not.toContain('stays the key colour');
  });

  it('reserves the key colour in the contract and the audit, only where the field is a colour', () => {
    // The other half of the exception above (#277): section 0 said what the field is and never that a
    // component may not be it, while the Quantise tab keys the field out wherever it sits.
    for (const backgroundKey of BACKGROUND_KEYS) {
      const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ backgroundKey }));
      const coloured = BACKGROUND_KEY_COLORS[backgroundKey] !== null;

      expect(
        sectionOf(prompt, 'NON-NEGOTIABLE OUTPUT CONTRACT').includes(
          'That colour belongs to the background alone',
        ),
        backgroundKey,
      ).toBe(coloured);
      expect(prompt.includes('No part of any component is in the key colour'), backgroundKey).toBe(coloured);
    }
  });

  it('asks for a real alpha channel in the contract and the audit, only where the field is transparent', () => {
    // The mirror image of the reservation above, and the gap it closes is the same shape: section 0
    // said the field is "fully transparent alpha" and nothing said what that rules out, so a sheet
    // came back keyable only if the generator happened to mean the file's alpha rather than a picture
    // of it. OpenAI's image prompting guide names that failure outright — "A drawn
    // checkerboard is not transparency" — and asks an author to check "does the file contain an alpha
    // channel rather than a painted background?".
    // https://developers.openai.com/api/docs/guides/image-prompting
    for (const backgroundKey of BACKGROUND_KEYS) {
      const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ backgroundKey }));
      const transparent = BACKGROUND_KEY_COLORS[backgroundKey] === null;

      expect(
        sectionOf(prompt, 'NON-NEGOTIABLE OUTPUT CONTRACT').includes(
          'Deliver that transparency as the file’s alpha channel',
        ),
        backgroundKey,
      ).toBe(transparent);
      expect(prompt.includes('transparent in the file’s alpha channel, not a drawn'), backgroundKey).toBe(
        transparent,
      );
    }
  });

  it.each(BACKGROUND_KEYS)(
    'lists no entry the %s key would take, and every entry it leaves',
    (backgroundKey) => {
      // Every fixed palette under every key, so the rule cannot hold for the Spectrum under magenta and
      // fail for a white key on PICO-8. The listed entries are the whole-line runs of hex the block wraps.
      const key = BACKGROUND_KEY_COLORS[backgroundKey];
      for (const id of PALETTE_IDS) {
        const palette = PALETTES[id];
        if (palette === null || palette.space.kind !== 'FIXED') continue;
        const block = paletteBlock(
          generatePrompt('CHARACTER', SUBJECT, withOutput({ palette: id, backgroundKey })),
        );
        const taken = palette.space.entries.filter((entry) => {
          const color = fromHex(entry);
          return key !== null && color !== null && keyReaches(key, color);
        });
        const kept = palette.space.entries.filter((entry) => !taken.includes(entry));

        expect(listedEntries(block), id).toStrictEqual(kept);
        expect(block, id).toContain(`exactly one of the ${String(kept.length)} colours`);
        for (const entry of taken) expect(block, `${id} should name ${entry}`).toContain(`${entry}`);
        expect(block.includes('left out of the list below'), id).toBe(taken.length > 0);
      }
    },
  );

  it('says why each entry went, and counts only what is left', () => {
    const spectrum = paletteBlock(
      generatePrompt(
        'CHARACTER',
        SUBJECT,
        withOutput({ palette: 'ZX_SPECTRUM', backgroundKey: 'MAGENTA_FF00FF' }),
      ),
    );
    expect(spectrum).toContain('exactly one of the 13 colours, listed below');
    expect(spectrum).toContain(
      '#FF00FF and #D800D8 are left out of the list below, because #FF00FF is the background key section 0 fixes and #D800D8 is near enough to it to be taken for it.',
    );
    // The caveat is about the machine's whole palette, so it counts the two the key took as well.
    expect(spectrum).toContain('The 13 values above, with the two left out, are an sRGB approximation of');
    // Fifteen on screen is no limit on thirteen offered, so it is not stated as though it were one.
    expect(spectrum).not.toContain('distinct colours appear across the whole sheet');

    const nes = paletteBlock(
      generatePrompt('CHARACTER', SUBJECT, withOutput({ palette: 'NES', backgroundKey: 'MAGENTA_FF00FF' })),
    );
    expect(nes).toContain(
      '#F878F8 and #D800CC are left out of the list below, because each is near enough to the background key section 0 fixes to be taken for it.',
    );

    // PICO-8 owns its values, and "the 15 colours of PICO-8" would be untrue of a machine with sixteen.
    const pico = paletteBlock(
      generatePrompt('CHARACTER', SUBJECT, withOutput({ palette: 'PICO_8', backgroundKey: 'PURE_WHITE' })),
    );
    expect(pico).toContain('exactly one of the 15 colours, listed below');
    expect(pico).toContain(
      '#FFF1E8 is left out of the list below, because it is near enough to the background key',
    );

    // Three greys offered and three allowed per object: the per-object figure restates the list, so
    // neither it nor the audit check citing it appears.
    const mono = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ palette: 'GAME_BOY_MONO', backgroundKey: 'PURE_BLACK' }),
    );
    expect(paletteBlock(mono)).toContain(
      '#000000 is left out of the list below, because it is the background key section 0 fixes.',
    );
    expect(paletteBlock(mono)).toContain(
      'The 3 values above, with the one left out, are an sRGB approximation of the four shade levels',
    );
    expect(mono).not.toContain('No single component carries more than');
    expect(mono).not.toContain('No component carries more colours at once');

    // A transparent field takes nothing, so the list is whole again.
    const clear = paletteBlock(
      generatePrompt(
        'CHARACTER',
        SUBJECT,
        withOutput({ palette: 'ZX_SPECTRUM', backgroundKey: 'TRANSPARENT' }),
      ),
    );
    expect(clear).toContain('exactly one of the 15 colours, listed below');
    expect(clear).not.toContain('left out of the list below');
  });

  it('reserves the key and its neighbours in a colour space, which has no list to take them from', () => {
    const megaDrive = paletteBlock(
      generatePrompt(
        'CHARACTER',
        SUBJECT,
        withOutput({ palette: 'MEGA_DRIVE', backgroundKey: 'PURE_WHITE' }),
      ),
    );
    const clear = paletteBlock(
      generatePrompt(
        'CHARACTER',
        SUBJECT,
        withOutput({ palette: 'MEGA_DRIVE', backgroundKey: 'TRANSPARENT' }),
      ),
    );

    expect(megaDrive).toContain(
      'No component takes the background key section 0 fixes, #FFFFFF, or any colour near enough to it to be taken for it.',
    );
    expect(clear).not.toContain('No component takes the background key');
  });

  it('asks for a black outline in a very dark grey where the field is keyed on black', () => {
    // Section 0 reserves the key, so a pure black contour on a pure black field is the one line of
    // section 2 that would ask for it — and a contour the tab keys out with the field.
    const onBlack = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ outlineStyle: 'PURE_BLACK_OUTLINE', backgroundKey: 'PURE_BLACK' }),
    );
    const onMagenta = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ outlineStyle: 'PURE_BLACK_OUTLINE', backgroundKey: 'MAGENTA_FF00FF' }),
    );

    // The shared configuration is a pixel sheet, so both lines are the pixel contour's wording.
    const black = promptText.outlineDescription(OUTPUT.renderStyle, 'PURE_BLACK_OUTLINE', null);
    expect(onBlack).toContain(
      `- Edge / outline treatment: ${promptText.OUTLINE_BESIDE_BLACK_KEY_TEXT.PIXEL}`,
    );
    expect(onBlack).not.toContain(black);
    expect(onMagenta).toContain(`- Edge / outline treatment: ${black}`);
  });

  it('adds the colour clause to the contract and the audit, only where a palette is pinned', () => {
    const withPalette = generatePrompt('CHARACTER', SUBJECT, withOutput({ palette: 'NES' }));
    const without = generatePrompt('CHARACTER', SUBJECT, OUTPUT);

    expect(withPalette).toContain('comes from the palette this specification fixes');
    expect(withPalette).toContain('is one the palette in section 2 permits');
    expect(without).not.toContain('palette this specification fixes');
    expect(without).not.toContain('palette in section 2 permits');
  });

  it('states a sheet-wide colour limit only where it is tighter than the palette itself', () => {
    // The Game Boy's four colours are the sheet's four colours, so a "no more than 4 across the
    // whole sheet" line would restate the sentence above it — two constraints that happen to agree,
    // one of them buying nothing. The NES's 25-of-55 is a real second limit and survives.
    const gameBoy = generatePrompt('CHARACTER', SUBJECT, withOutput({ palette: 'GAME_BOY_DMG' }));
    const nes = generatePrompt('CHARACTER', SUBJECT, withOutput({ palette: 'NES' }));

    expect(gameBoy).not.toContain('distinct colours appear across the whole sheet');
    expect(nes).toContain('No more than 25 distinct colours appear across the whole sheet.');
  });

  it('asks the audit about a per-component limit only where section 2 gave one', () => {
    // Seven of the nineteen palettes state no per-component cap, and an audit telling the reader to
    // compare against an allowance that was never printed is a check that cannot be worked.
    const gameBoy = generatePrompt('CHARACTER', SUBJECT, withOutput({ palette: 'GAME_BOY_DMG' }));
    const spectrum = generatePrompt('CHARACTER', SUBJECT, withOutput({ palette: 'ZX_SPECTRUM' }));

    expect(gameBoy).toContain('No component carries more colours at once than section 2 allows one.');
    expect(gameBoy).toContain('No single component carries more than 3 of them');
    // The Spectrum's constraint is the attribute cell, which its note carries; it has no per-object
    // number, so neither the section-2 line nor the audit that cites it may appear.
    expect(spectrum).not.toContain('No component carries more colours at once');
    expect(spectrum).not.toContain('No single component carries more than');
  });

  it.each(STYLE_REFERENCE_IDS)('compiles a whole sheet for %s with no marker left behind', (id) => {
    // Every reference through the compiler, since each writes a different settings package and two of
    // them pin a palette, which takes the other path through `describePalette`.
    const reference = styleReferenceFor(id);
    const output = withOutput(
      reference === null ? { styleReference: id } : { styleReference: id, ...styleReferencePatch(reference) },
    );
    const prompt = generatePrompt('CHARACTER', SUBJECT, output);

    expect(prompt).not.toMatch(MARKER);
    expect(prompt).toContain('Generate the sheet now.');
  });

  it('emits no art direction block until a reference is chosen', () => {
    // Opt-in, exactly as the machine and the palette are: the default studio must not carry another
    // game's measurements into every prompt the app composes.
    expect(generatePrompt('CHARACTER', SUBJECT, OUTPUT)).not.toContain('### Art direction reference');
  });

  it('states the look’s own measurements, and does not name the game', () => {
    const reference = styleReferenceFor('DIABLO_II');
    if (reference === null) throw new Error('the Diablo II reference should ship.');
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ styleReference: 'DIABLO_II' }));

    expect(prompt).toContain('### Art direction reference');
    for (const characteristic of reference.characteristics) expect(prompt).toContain(`- ${characteristic}`);
    // The default, and the whole argument for the split: the sheet is fully specified unnamed.
    expect(prompt).not.toContain(reference.name);
  });

  it('names the game only when asked to', () => {
    const prompt = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ styleReference: 'DIABLO_II', nameStyleReference: true }),
    );

    expect(prompt).toContain('art direction of Diablo II');
  });

  it('names nothing when the switch is on and no reference is set', () => {
    // The state a reader reaches by ticking the box and then clearing the reference. Both the block
    // and the sentence inside it have to go, or the prompt asks for the art direction of nothing.
    const prompt = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ styleReference: 'NONE', nameStyleReference: true }),
    );

    expect(prompt).not.toContain('### Art direction reference');
    expect(prompt).not.toContain('art direction of');
  });

  it.each(HARDWARE_PROFILE_IDS)('compiles a whole sheet for %s with no marker left behind', (id) => {
    // Every machine through the compiler, since each one pins a different palette and the two kinds
    // of palette take different paths through `describePalette`.
    const profile = HARDWARE_PROFILES[id];
    const output = withOutput(
      profile === null ? { hardwareProfile: id } : { hardwareProfile: id, ...profile.settings },
    );
    const prompt = generatePrompt('CHARACTER', SUBJECT, output);

    expect(prompt).not.toMatch(MARKER);
    expect(prompt).toContain('Generate the sheet now.');
  });
});

describe('every category', () => {
  it.each(SUBJECT_CATEGORIES)('compiles a default %s subject', (category) => {
    // Every category shares the same sixteen keys but not their pools, so each exercises a different
    // set of values through the same optional lines.
    const prompt = generatePrompt(category, defaultSubjectFor(category), OUTPUT);
    expect(prompt).toContain(`# MODULAR SPRITE-SHEET SPECIFICATION — ${category}`);
    expect(prompt).not.toMatch(MARKER);
  });
});

describe('countWords and estimateTokens', () => {
  it('counts the words between runs of whitespace, and none in blank text', () => {
    expect(countWords('one two  three\nfour')).toBe(4);
    expect(countWords('   ')).toBe(0);
  });

  it('estimates tokens at roughly four characters each', () => {
    expect(estimateTokens('abcd')).toBe(1);
    expect(estimateTokens('')).toBe(0);
  });
});

/**
 * The self-audit is instruction addressed to a reader that can act on it — check the sheet, or the
 * plan for it, against the specification before it is delivered. A single-pass diffusion endpoint
 * has no such step, so on those targets the block is the most rule-list-shaped section in the
 * template sitting where attention is weakest. It is dropped for them and kept for every target that
 * deliberates.
 */
describe('generatePrompt — the self-audit, per target', () => {
  // The default lighting is a flat albedo, which has no key light, so the camera check asks every
  // component to be lit alike rather than from one direction (audit finding P9).
  const AUDIT_MARKERS = ['Component count is exactly', 'One camera and one scale across every component'];

  it('keeps the audit for the targets that work through the prompt', () => {
    // SEEDREAM is here because it is the case that breaks the shorthand: an *image* endpoint that
    // still reasons over the brief, so "image model" never decides whether the audit is sent.
    for (const target of [
      'GENERIC',
      'CHATGPT',
      'GEMINI_NANO_BANANA',
      'GEMINI_PRO_IMAGE',
      'SEEDREAM',
    ] as const) {
      const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: target }));
      expect(prompt, target).toContain('## 9. LAYOUT AND SELF-AUDIT');
      for (const marker of AUDIT_MARKERS) expect(prompt, `${target}: ${marker}`).toContain(marker);
    }
  });

  it('drops the audit for every single-pass image endpoint', () => {
    for (const target of [
      'QWEN_IMAGE',
      'MIDJOURNEY',
      'STABLE_DIFFUSION',
      'FLUX',
      'FLUX_API',
      'GPT_IMAGE',
    ] as const) {
      const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: target }));
      for (const marker of AUDIT_MARKERS) {
        expect(prompt, `${target} should not carry "${marker}"`).not.toContain(marker);
      }
    }
  });

  it('still lays the sheet out, and titles section 9 for what it actually contains', () => {
    // Dropping the audit must not take the layout instruction with it — that describes the image
    // rather than a step, so every target needs it.
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'GPT_IMAGE' }));
    expect(prompt).toContain('## 9. LAYOUT');
    expect(prompt).not.toContain('## 9. LAYOUT AND SELF-AUDIT');
    expect(prompt).toContain('Arrange components in a clean exploded grid');
    expect(prompt).toContain('Nothing touches, overlaps, or is cropped');
  });

  it('drops the audit’s nested checks with it, not just its opening lines', () => {
    // The rig, pixel-art and directional checks sit *inside* the audit. Each has its own condition,
    // and a satisfied one must not smuggle its lines out of a block that was dropped wholesale.
    const output = withOutput({
      targetModel: 'GPT_IMAGE',
      rigMode: 'CUTOUT_RIG',
      renderStyle: 'PIXEL_ART',
      directionalMode: 'CORE_DIRECTIONAL_VARIANTS',
    });
    const prompt = generatePrompt('CHARACTER', SUBJECT, output);

    expect(prompt).not.toContain('Every articulated segment is straight and unposed');
    expect(prompt).not.toContain('One pixel grid and density throughout');
    expect(prompt).not.toContain('### Directional audit');
    expect(prompt).not.toContain('the sheet has failed');
  });

  it('keeps those same nested checks for a deliberating target', () => {
    // An OBJECT, because this needs all three at once and a CHARACTER cannot give them: its
    // directional pairing delivers an articulation sheet, so a cut-out rig resolves away there, and
    // its rig sheet draws one facing and so carries no directional audit. An object's moving parts
    // turn with the camera, so its directional pairing carries the rig and the audit together.
    const output = withOutput({
      targetModel: 'CHATGPT',
      rigMode: 'CUTOUT_RIG',
      renderStyle: 'PIXEL_ART',
      directionalMode: 'CORE_DIRECTIONAL_VARIANTS',
    });
    const prompt = generatePrompt('OBJECT', standardSubjectOf('OBJECT'), output);

    expect(prompt).toContain('Every articulated segment is straight and unposed');
    expect(prompt).toContain('One pixel grid and density throughout');
    expect(prompt).toContain('### Directional audit');
  });

  it('leaves the rest of the specification untouched for a single-pass endpoint', () => {
    // Only the audit goes. The contract, the subject, the inventory and the exclusions are
    // descriptions of the image, and every target needs them.
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'GPT_IMAGE' }));
    for (const heading of [
      '## 0. NON-NEGOTIABLE OUTPUT CONTRACT',
      '## 1. SUBJECT DEFINITION',
      '## 4. COMPONENT INVENTORY',
      '## 8. EXCLUSIONS',
    ]) {
      expect(prompt, heading).toContain(heading);
    }
  });

  it('makes the prompt measurably shorter for a single-pass endpoint', () => {
    const singlePass = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'GPT_IMAGE' }));
    const generic = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'GENERIC' }));
    // Compared on word count rather than characters, so a wrapper's own prefix cannot mask it.
    // Neither of these two carries one today, and the comparison is written not to depend on that.
    expect(countWords(singlePass)).toBeLessThan(countWords(generic));
  });

  it('gives a thinking image model the full specification, not the shortened one', () => {
    // The distinction the research forced: Gemini's image models are image models that *reason* —
    // "thinking models that use a reasoning process for complex prompts", which cannot be disabled
    // — so "is an image generator" and "cannot run a verification pass" are different questions.
    // Getting this backwards would silently withhold the audit from a target that can act on it.
    //
    // Compared with GENERIC check by check rather than word for word, because the two differ on
    // purpose in the sentences around the checklist: Gemini sees its interim images and is told to
    // verify and redraw, where GENERIC checks its plan before the render. The checks themselves —
    // every numbered item and every directional bullet — are the same list on both.
    const options = withOutput({ directions: 'EIGHT_COMPASS' });
    const checks = (targetModel: 'GEMINI_NANO_BANANA' | 'GENERIC') =>
      sectionOf(generatePrompt('CHARACTER', SUBJECT, { ...options, targetModel }), 'LAYOUT AND SELF-AUDIT')
        .split('\n')
        .filter((line) => /^(\d+\. |- )/.test(line));

    expect(checks('GEMINI_NANO_BANANA').length).toBeGreaterThan(10);
    expect(checks('GEMINI_NANO_BANANA')).toEqual(checks('GENERIC'));
  });
});

/**
 * Which audit a deliberating target is given: pixels checked and a failed view redrawn before
 * delivery, or a plan checked before the render. The first is only obeyable by a target that sees
 * its own canvas first. Sol hands the render to a tool and sees it when the reader does, so "redraw
 * rather than delivering" and "fix what you can before delivering" told it to make a second image or
 * edit the first (#398). The gate is `seesCanvasBeforeDelivery`, read off the table rather than
 * listed here, so a target that changes its declaration is checked by the same loop.
 */
describe('generatePrompt — the self-audit checks what the target can see', () => {
  // The last entry of each is section 3's failed-rotation sentence, which states the same rule as
  // section 9's closing paragraph two sections earlier and so has to take the same side of the gate.
  const PIXEL_AUDIT = [
    'Before delivering, verify:',
    'the sheet has failed',
    'Redraw\nthat component',
    'that pair has failed** and must be redrawn.',
  ];
  const PLAN_AUDIT = [
    'Before the sheet is rendered, confirm that your plan for it secures each of these.',
    'the plan has failed',
    'before the sheet is rendered.',
    'that pair has failed**, and it is corrected before the sheet is\nrendered.',
  ];
  const capable = withOutput({ emitPromptFeedback: true, directions: 'EIGHT_COMPASS' });

  it('gives each deliberating target the audit its declared sight of the canvas allows', () => {
    for (const model of TARGET_MODELS) {
      if (!model.capabilities.deliberates) continue;
      const prompt = generatePrompt('CHARACTER', SUBJECT, { ...capable, targetModel: model.id });
      const [kept, dropped] = model.capabilities.seesCanvasBeforeDelivery
        ? [PIXEL_AUDIT, PLAN_AUDIT]
        : [PLAN_AUDIT, PIXEL_AUDIT];
      for (const marker of kept) expect(prompt, `${model.id}: ${marker}`).toContain(marker);
      for (const marker of dropped) expect(prompt, `${model.id}: ${marker}`).not.toContain(marker);
    }
  });

  it('never tells Sol to fix the sheet after it has rendered', () => {
    const prompt = generatePrompt('CHARACTER', SUBJECT, { ...capable, targetModel: 'CHATGPT' });

    expect(prompt).toContain('ADHERENCE REPORT');
    expect(prompt).not.toContain('fix what you can before delivering');
    expect(prompt).not.toMatch(/[Rr]edraw\s+that component/);
    expect(prompt).toContain('never redraw or edit the image to answer it');
  });

  it('keeps the report’s pixel wording for a target that sees its canvas', () => {
    const prompt = generatePrompt('CHARACTER', SUBJECT, { ...capable, targetModel: 'GEMINI_PRO_IMAGE' });

    expect(prompt).toContain('fix what you can before delivering');
    expect(prompt).not.toContain('never redraw or edit the image to answer it');
  });
});

describe('generatePrompt — the shape of the delivered canvas', () => {
  /**
   * The sentence section 0 states the canvas shape in, which section 9 then checks word for word.
   *
   * Built from `ASPECT_TEXT` rather than written out, because the phrase in the middle is the half
   * that varies and a line spelled here for one ratio would leave the other three unchecked. The
   * sentence is deliberately identical in both places, as the count and the background are not — so
   * every assertion below slices the section it means rather than searching the prompt, and a copy
   * deleted from either end is what that slicing catches.
   */
  function canvasSentence(aspectRatio: AspectRatio): string {
    return `The delivered image is ${promptText.ASPECT_TEXT[aspectRatio]} canvas.`;
  }

  it('states it in the output contract, under every aspect and every category', () => {
    // Measured on a run pack of 27 real GPT-5.6 Sol sheets: twelve came back 3:2 where the prompt
    // asked for a wide 16:9, and the ratio was stated in exactly one place — the layout section's
    // arrangement sentence, which is inside no block `modelWrapperText/sol.ts` protects and inside
    // no check section 9 runs. Every category, because the contract is the one section all thirteen
    // carry unconditionally and a gate added around this item would be invisible on CHARACTER alone.
    // The canvas stated is the one the category can be drawn on: ICON's grid is held square, so a
    // stored wide ratio compiles as `SQUARE_1_1` there and as itself everywhere else.
    for (const category of SUBJECT_CATEGORIES) {
      const subject = defaultSubjectFor(category);
      for (const aspectRatio of ASPECT_RATIOS) {
        const contract = sectionOf(
          generatePrompt(category, subject, withOutput({ aspectRatio })),
          'NON-NEGOTIABLE OUTPUT CONTRACT',
        );
        expect(contract, `${category}/${aspectRatio}`).toContain(
          canvasSentence(resolveAspectRatio(category, aspectRatio)),
        );
      }
    }
  });

  it('audits it beside the component count, for every target that re-reads the sheet', () => {
    // Which targets those are is read off the compiled prompt rather than listed here. A written
    // list is what goes stale against `constants/models.ts`, and the first draft of this one proved
    // it: four names, of the five that declare `deliberates`, with GEMINI_PRO_IMAGE missing.
    const audited: string[] = [];
    for (const target of TARGET_MODEL_IDS) {
      for (const aspectRatio of ASPECT_RATIOS) {
        const audit = sectionOf(
          generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: target, aspectRatio })),
          'LAYOUT AND SELF-AUDIT',
        );
        if (audit === '') continue;
        audited.push(target);
        expect(audit, `${target}/${aspectRatio}`).toContain(canvasSentence(aspectRatio));
      }
    }
    // Without this the sweep passes on a prompt that carries no audit at all, which is every way
    // the gate above could go wrong.
    expect(new Set(audited).size, 'no target reached the self-audit').toBe(5);
  });

  it('keeps the contract copy for a single-pass endpoint that has no audit to check it in', () => {
    // The contract describes the image and every target needs it; the check is a step and goes with
    // the rest of the audit. Getting this backwards would leave a diffusion target told to verify
    // something in a section that is a bare heading.
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'GPT_IMAGE' }));

    expect(sectionOf(prompt, 'NON-NEGOTIABLE OUTPUT CONTRACT')).toContain(canvasSentence('WIDE_16_9'));
    expect(sectionOf(prompt, 'LAYOUT')).not.toContain(canvasSentence('WIDE_16_9'));
  });

  it('leaves the layout section stating the shape it arranges components into', () => {
    // The third place, and the one that already worked: all eight compositions in that pack which
    // carried this sentence delivered a 16:9 sheet. The contract item is an addition to it rather
    // than a move, so a later tidy-up that reads the two as one statement fails here.
    for (const aspectRatio of ASPECT_RATIOS) {
      const layout = sectionOf(
        generatePrompt('CHARACTER', SUBJECT, withOutput({ aspectRatio })),
        'LAYOUT AND SELF-AUDIT',
      );
      expect(layout, aspectRatio).toContain(
        `in a clean exploded grid in ${promptText.ASPECT_TEXT[aspectRatio]} format`,
      );
    }
  });
});

describe('the section numbering the prompt cites itself by', () => {
  /** Every `## N.` heading in the order it appears, as the numbers alone. */
  function headingNumbers(prompt: string): number[] {
    return [...prompt.matchAll(/^## (\d+)\. /gm)].map((match) => Number(match[1]));
  }

  it.each(SUBJECT_CATEGORIES)('runs 0, 1, 2, … with no hole on %s, at every rig it offers', (category) => {
    // The reported failure: the rig section is conditional, and nine of the thirteen categories have no
    // rig at all, so every prompt they ever compiled ran `## 4. COMPONENT INVENTORY` straight into
    // `## 6. REQUIRED ASSEMBLY CAPABILITY`. Swept over the rig union rather than the category's own
    // list, because `resolveRigMode` is what a stored value from an older build arrives through.
    for (const rigMode of RIG_MODES) {
      const numbers = headingNumbers(generatePrompt(category, SUBJECT, withOutput({ rigMode })));
      expect(numbers.length, `${category} / ${rigMode}`).toBeGreaterThan(0);
      expect(numbers, `${category} / ${rigMode}`).toEqual(numbers.map((_number, index) => index));
    }
  });

  it.each(SPECIFICATION_TARGET_IDS)(
    'runs 0, 1, 2, … with no hole for %s, with both companions asked for',
    (target) => {
      // The other axis that adds and removes sections: the component map and the adherence report
      // are each gated on what the target can do, so a target that takes one and not the other is
      // where a hand-numbered tail went wrong before — which the template answered by writing the report's
      // heading twice. Asking for both is what puts every combination of the two through this.
      const output = withOutput({ targetModel: target, emitComponentMap: true, emitPromptFeedback: true });
      for (const rigMode of ['CUTOUT_RIG', 'NONE'] as const) {
        const numbers = headingNumbers(generatePrompt('CHARACTER', SUBJECT, { ...output, rigMode }));
        expect(numbers, `${target} / ${rigMode}`).toEqual(numbers.map((_number, index) => index));
      }
    },
  );

  it('cites a section by the number that section actually landed on', () => {
    // The half that a contiguity check alone would miss: the numbers could renumber correctly while
    // the prose went on citing the old ones. CHARACTER carries a rig section and BUILDING does not,
    // so the exclusions are section 8 on one and 7 on the other — and each prompt's own citation of
    // them has to say so.
    for (const [category, rigMode, exclusions] of [
      ['CHARACTER', 'CUTOUT_RIG', 8],
      ['BUILDING', 'CUTOUT_RIG', 7],
    ] as const) {
      // BUILDING articulates about nothing, so `resolveRigMode` answers `NONE` and its rig section
      // never appears however the configuration is written — which is what moves its exclusions up.
      const output = withOutput({ rigMode });
      const prompt = generatePrompt(category, defaultSubjectFor(category), output);
      expect(prompt, category).toContain(`## ${String(exclusions)}. EXCLUSIONS`);
      expect(prompt, category).toContain(`An exclusion in section ${String(exclusions)} outranks`);
    }
  });
});

describe('generatePrompt — a term the prompt uses is a term the prompt defines', () => {
  /**
   * Terms whose definition is gated apart from their use, paired with the block that establishes
   * them.
   *
   * **The failure this generalises from** is *native pixel*. The pixel-discipline bullet said "No
   * feature smaller than 3 × 3 native pixels" on every pixel-art sheet, while the only block
   * defining a native pixel is gated on `NATIVE_GRID` — which additionally wants the `CUSTOM`
   * profile, a target size that parses and an enlargement of at least 2. `DEFAULT_OUTPUT_CONFIG` is
   * `PIXEL_ART` on `HIGH_RESOLUTION` with an empty target size, so the very first prompt the app
   * showed anybody measured against a unit it never established — and a generator guessing between
   * three delivered pixels and three cells of an unstated coarser grid is the "far more interior
   * detail than the grid could hold" failure the whole native-grid apparatus exists to prevent.
   *
   * A term goes in this table when its definition can be gated away from its use. The check is one
   * direction only: a definition with no use is a budget question, not a contradiction.
   */
  const GATED_TERMS = [{ term: /native pixel/, definedBy: `### ${NATIVE_GRID_HEADING}` }] as const;

  /**
   * The sizes that reach each side of the conditions that give a sheet a native grid.
   *
   * `''` and the prose one never parse; `16 × 32 px` is small enough to enlarge and `512 × 512 px`
   * is large enough that there is nothing left to enlarge — so `CUSTOM` appears in this sweep on
   * both sides of the gate rather than only on the side that emits the block.
   */
  const TARGET_SIZES = ['', '16 × 32 px', '512 × 512 px', 'as big as it needs to be'];

  /**
   * 30 seconds, because this is the one test in the suite whose cost is a *product* of four closed
   * unions and the category list — and the category list grew by a third when PORTRAIT, ICON and
   * BACKGROUND were added.
   *
   * Measured on that change: 2,947ms of the 5,000ms default when the file runs alone, and past the
   * default under full-suite contention — so it failed on roughly one run in two, at random, which
   * is worse than failing outright. The budget is stated here rather than raised for the whole suite
   * because every other test in it is cheap, and a global default of 30s would stop a genuine hang
   * being reported as one.
   */
  it('never names a native pixel without carrying the block that defines one', () => {
    const offenders = new Set<string>();
    // Per term rather than one flag for the sweep, because a second entry in the table would
    // otherwise have its anti-vacuity guard satisfied by the first term's definition — the one part
    // of this check that would not generalise on its own.
    const defined = new Set<string>();
    const check = (prompt: string, label: string) => {
      for (const { term, definedBy } of GATED_TERMS) {
        if (prompt.includes(definedBy)) {
          defined.add(definedBy);
          continue;
        }
        for (const raw of prompt.split('\n')) {
          if (term.test(raw)) offenders.add(`${label}: ${raw.trim()}`);
        }
      }
    };

    // The axes are `nativeGridScale`'s own five inputs plus the profile the figure is read from:
    // the render style, the resolution profile, the target size, the sheet aspect, and the category
    // — which decides the component count the scale search has to seat.
    for (const category of SUBJECT_CATEGORIES) {
      const subject = defaultSubjectFor(category);
      for (const renderStyle of RENDER_STYLES) {
        for (const resolutionProfile of RESOLUTION_PROFILES) {
          for (const spriteTargetSize of TARGET_SIZES) {
            for (const aspectRatio of ASPECT_RATIOS) {
              const output = withOutput({ renderStyle, resolutionProfile, spriteTargetSize, aspectRatio });
              check(
                generatePrompt(category, subject, output),
                `${category}/${renderStyle}/${resolutionProfile}/${spriteTargetSize || 'no size'}/${aspectRatio}`,
              );
            }
          }
        }
      }
    }
    // A wrapper is prose of its own, and `modelWrapperText/sol.ts` names the native-grid block by
    // heading — so every target is swept rather than trusting the body alone. Both emit flags stay
    // on throughout, because a section that only appears when one is set is prose no other loop
    // here reaches, and a term named inside one would be invisible to this check.
    const EMITTING = { emitComponentMap: true, emitPromptFeedback: true } as const;
    for (const targetModel of SPECIFICATION_TARGET_IDS) {
      for (const renderStyle of RENDER_STYLES) {
        check(
          generatePrompt('CHARACTER', SUBJECT, withOutput({ ...EMITTING, targetModel, renderStyle })),
          `${targetModel}/${renderStyle}`,
        );
      }
    }
    // Midjourney's brief carries no headed block. It says what a native pixel is in the sentence that
    // names one, which `midjourneyBriefLibrary.test.ts` holds it to.
    for (const preset of PRESETS.filter(({ output }) => output.targetModel !== 'MIDJOURNEY')) {
      check(generatePrompt(preset.category, preset.subject, withOutput(preset.output)), preset.id);
    }

    // Without this the assertion could pass because the sweep never reached a configuration that
    // emits the definition at all, which would make it vacuous in the other direction.
    expect([...defined].sort(), 'the sweep never reached a prompt carrying the defining block').toEqual(
      GATED_TERMS.map(({ definedBy }) => definedBy).sort(),
    );
    expect([...offenders], `the prompt names a term it never defines:\n${[...offenders].join('\n')}`).toEqual(
      [],
    );
  }, 30_000);
});

describe('generatePrompt — the companion component map', () => {
  /**
   * The compiled section, from its heading to the rule that closes it.
   *
   * Sliced out of the whole prompt rather than read off the template, because the heading carries a
   * number the compiler assigns and the section only exists under a configuration that asks for it.
   */
  function componentMapSection(): string {
    const prompt = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ emitComponentMap: true, targetModel: 'CHATGPT' }),
    );
    const start = prompt.indexOf('## 10. COMPANION COMPONENT MAP');
    expect(start, 'the component map section is not in the compiled prompt').toBeGreaterThan(-1);
    const end = prompt.indexOf('\n---\n', start);
    return end < 0 ? prompt.slice(start) : prompt.slice(start, end);
  }

  /** The one JSON line, which is the schema a model is asked to reproduce. */
  function schemaLine(section: string): string {
    const line = section.split('\n').find((candidate) => candidate.trim().startsWith('{'));
    expect(line, 'the section carries no JSON schema line').toBeDefined();
    return (line ?? '').trim();
  }

  it('fences the schema so a model reproduces it rather than prettifying it', () => {
    // The example is the one line in the whole prompt that keeps straight quotes, because a curly
    // quote in a JSON key produces a document that does not parse. It spent a long time as a bare
    // line of JSON in a Markdown document with nothing marking it as code at all, which is an
    // exemption protecting a line no model was told to copy verbatim.
    const lines = componentMapSection().split('\n');
    const schema = lines.findIndex((line) => line.trim().startsWith('{'));
    expect(lines[schema - 1]?.trim(), 'the schema line opens no fence').toMatch(/^`{3,}json$/);
    expect(lines[schema + 1]?.trim(), 'the schema line closes no fence').toMatch(/^`{3,}$/);
  });

  it('names in its prose exactly the fields its schema carries', () => {
    // The defect this catches is a sentence and a schema drifting apart: the prose used to promise
    // "grid position, part name, bone parent, and the pivot" against a schema of `index`, `name`,
    // `parent` and `pivot` — so a model asked for a grid position and handed an `index` resolved the
    // contradiction however it liked. Checked in both directions, because a field named in prose and
    // absent from the schema is the same defect wearing the other face.
    const section = componentMapSection();
    const schema: unknown = JSON.parse(schemaLine(section));
    expect(schema).toBeTypeOf('object');

    const entry = (schema as { components?: unknown[] }).components?.[0] ?? {};
    const fields = new Set([...Object.keys(schema as object), ...Object.keys(entry as object)]);

    // The prose bolds a field name and bolds nothing else that is a bare lower-case word, which is
    // what makes the two sides comparable at all rather than a substring search that "index" would
    // pass on the word "indexed".
    const bolded = new Set([...section.matchAll(/\*\*([a-z][a-zA-Z]*)\*\*/g)].map((match) => match[1] ?? ''));
    expect([...bolded].sort()).toEqual([...fields].sort());
  });

  it('numbers its components from one, which is what joins it to the quantiser’s manifest', () => {
    // The two documents are named apart because neither can be derived from the other — see
    // `OutputConfig.emitComponentMap`. What makes them usable together is that both count entries
    // from one in the reading order section 4 fixes, so the nth entry here and the nth sprite of a
    // `SpriteManifest` describe one component. A zero-based example, which is what this section
    // carried, silently offsets every join by one.
    const schema: unknown = JSON.parse(schemaLine(componentMapSection()));
    const entry = (schema as { components?: { index?: number }[] }).components?.[0];
    expect(entry?.index).toBe(1);
  });
});

describe('generatePrompt — the punctuation the prompt ships with', () => {
  /**
   * The component map's schema line, which is the one place a straight quote is correct.
   *
   * Section [SECTION:COMPONENT_MAP] asks a model to reproduce the JSON, and a curly quote in a key
   * produces a document that does not parse. Matched by shape rather than by position, so that
   * reordering the sections cannot turn the exclusion into a hole somewhere else.
   */
  const COMPONENT_MAP_EXAMPLE = /^\{".*"[^"]*\}$/;

  it('writes every configuration’s prose with typographic marks', () => {
    // CLAUDE.md asks the shipped copy for `’` and `“ ”`, and `constants/tooltips/tooltips.test.ts`
    // holds the guidance to it. The prompt is the larger surface and had nothing: the template
    // carried both spellings, and so did nine of the sheet plans, whose `intro` and `outro` prose
    // `renderGroup` pushes into section 4 verbatim.
    //
    // Asserted on the *compiled* prompt rather than on each file that contributes to it, because
    // that is the one place all of them meet — the template, the per-option prose in
    // `constants/promptText/`, the plans in `constants/sheetPlans/` and the wrappers in
    // `modelWrapperText/` — and a per-file check is a list somebody has to remember to extend,
    // which is how the sheet plans went unchecked while the template was being fixed. Every axis
    // that selects different prose is swept for the same reason.
    const offenders = new Set<string>();
    let sawComponentMapExample = false;
    // An Ideogram prompt is JSON, whose own syntax is the straight quote, so its strings are what is read.
    const stringsIn = (value: unknown): readonly string[] =>
      typeof value === 'string'
        ? [value]
        : typeof value === 'object' && value !== null
          ? Object.values(value).flatMap(stringsIn)
          : [];
    const linesOf = (prompt: string) =>
      prompt.startsWith('{') ? stringsIn(JSON.parse(prompt)) : prompt.split('\n');
    const collect = (prompt: string) => {
      for (const raw of linesOf(prompt)) {
        const line = raw.trim();
        if (COMPONENT_MAP_EXAMPLE.test(line)) {
          sawComponentMapExample = true;
          continue;
        }
        if (/['"]/.test(line)) offenders.add(line);
      }
    };

    // The axes are grouped rather than swept as one product: a full cross of every category is
    // fifteen
    // thousand prompts, and most of the pairs select nothing new. Which pairs *do* matter is a
    // property of the code, not a guess — the plans read the category, the assembly base, the mode,
    // the set and the index together, so those five are crossed, and the base is crossed with every
    // group below it because it also decides whether a rig section exists and what unit the resolution
    // profile names (issue #283); section 2 reads the style with the detail; and the
    // target is crossed with both the category and the style, because a wrapper is not the
    // self-contained prose it looks like. `modelWrapperText/flux.ts` interpolates
    // `RENDER_STYLE_SURFACE[style].statement`, and the negative blocks draw their terms from
    // `CATEGORY_ASSEMBLY` and the same surface record — so pinning the target loop to one
    // category and one style left four of the nine assembly sentences and seven of the ten surface
    // sentences reaching the assertion only by whichever preset happened to pair them with Flux.
    //
    // Both emit flags stay on, because the component map section is where the one legitimately
    // straight-quoted line lives.
    const EMITTING = { emitComponentMap: true, emitPromptFeedback: true } as const;

    for (const category of SUBJECT_CATEGORIES) {
      for (const subject of assemblyBaseSubjectsOf(category)) {
        // ICON compiles each resolved address once, as `resolvedSheetAddress` says why.
        const compiled = new Set<string>();
        for (const directionalMode of DIRECTIONAL_MODES) {
          for (const directions of DIRECTION_SETS) {
            // The bound is derived, not written down: each pairing's own series, so a pairing that
            // grows a sheet is swept without this loop being touched.
            for (const sheetIndex of sheetIndicesOf(category, subject, directionalMode, directions)) {
              const address = resolvedSheetAddress(
                category,
                subject,
                directionalMode,
                directions,
                sheetIndex,
              );
              if (category === 'ICON' && compiled.has(address)) continue;
              compiled.add(address);
              collect(
                generatePrompt(
                  category,
                  subject,
                  withOutput({ ...EMITTING, directionalMode, directions, sheetIndex }),
                ),
              );
            }
          }
        }
        for (const renderStyle of RENDER_STYLES) {
          for (const surfaceDetail of SURFACE_DETAILS) {
            collect(generatePrompt(category, subject, withOutput({ renderStyle, surfaceDetail })));
          }
        }
        for (const rigMode of RIG_MODES) {
          for (const resolutionProfile of RESOLUTION_PROFILES) {
            collect(generatePrompt(category, subject, withOutput({ rigMode, resolutionProfile })));
          }
        }
      }
    }
    for (const targetModel of TARGET_MODEL_IDS) {
      for (const category of SUBJECT_CATEGORIES) {
        collect(
          generatePrompt(category, defaultSubjectFor(category), withOutput({ ...EMITTING, targetModel })),
        );
      }
      for (const renderStyle of RENDER_STYLES) {
        collect(generatePrompt('CHARACTER', SUBJECT, withOutput({ ...EMITTING, targetModel, renderStyle })));
      }
    }
    // The System Profile and Palette selects need their own loops rather than riding on the
    // presets, because a preset deliberately never sets either — `constants/presets/index.ts` puts
    // both outside the coverage contract. So section 2's hardware block and its palette paragraph
    // appear in no swept prompt otherwise, and neither does the style reference's own prose.
    for (const hardwareProfile of HARDWARE_PROFILE_IDS) {
      for (const palette of PALETTE_IDS) {
        collect(generatePrompt('CHARACTER', SUBJECT, withOutput({ hardwareProfile, palette })));
      }
    }
    for (const styleReference of STYLE_REFERENCE_IDS) {
      for (const nameStyleReference of [false, true]) {
        collect(generatePrompt('CHARACTER', SUBJECT, withOutput({ styleReference, nameStyleReference })));
      }
    }
    // The presets as well: their subject values are app-authored copy that reaches section 1.
    for (const preset of PRESETS) {
      collect(generatePrompt(preset.category, preset.subject, withOutput(preset.output)));
    }

    // Without this the exclusion above could be silently vacuous — a component map section the sweep
    // never reached would make the whole assertion pass for the wrong reason.
    expect(sawComponentMapExample, 'the sweep never reached the component map’s JSON example').toBe(true);
    expect([...offenders], `the prompt writes a straight quote:\n${[...offenders].join('\n')}`).toEqual([]);
    // The sweep grows with every assembly base a category declares a table for, as the term sweep
    // above does, and passed the default five seconds on CI once CHARACTER's six bodies joined it.
  }, 30_000);
});

/**
 * The one global rule this app has ever made per-category, and the contradiction it removes.
 *
 * Sections 0, 8 and 9 each ban text on the sheet, and all three were written as rules about every
 * category — which is right for twelve of the thirteen. A glyph set's components *are* lettering, so
 * on that one category section 4 requires exactly what those three forbid: the
 * §4-requires/§8-forbids contradiction the per-category exclusion, guard and audit records were
 * introduced to remove, arriving in the contract itself rather than in a category's own line.
 *
 * **Both directions, at all three sites.** A change that dropped the text ban for everybody would
 * satisfy a one-sided check, and twelve categories still need it stated — so the assertion is that
 * each site carries the unconditional wording exactly where `LETTERING_IS_A_COMPONENT` is false and
 * the qualified wording exactly where it is true. The record is read for *which* category, never for
 * what the prompt says: the wording is written out here, so a record and a template that drifted
 * apart in the same direction cannot agree their way past this.
 *
 * **And the exemption's own boundary**, which is the half that makes it narrow rather than an
 * absence: a watermark, a signature and a caption naming a component are annotation on a font sheet
 * exactly as they are on every other, so the qualified wording has to keep saying so.
 */
describe('generatePrompt — the one ban that is per-category', () => {
  /** What each of the three sites says when lettering is annotation, and when it is the subject. */
  const SITES = [
    {
      where: 'section 0’s contract',
      banned: 'No text, labels, numbers, captions, watermarks or signatures anywhere in the image.',
      permitted: 'they are the **only** lettering',
    },
    {
      where: 'section 8’s exclusions',
      banned: '- Text, labels, numbers, captions, watermarks, signatures and legends.',
      permitted: 'Any lettering other than the characters section',
    },
    {
      where: 'section 9’s self-audit',
      banned: 'No text or labels anywhere.',
      permitted: 'The only lettering on the sheet is the characters the inventory lists',
    },
  ] as const;

  it.each(SUBJECT_CATEGORIES)('states the text rule for %s in the form that category needs', (category) => {
    // A target that deliberates, so section 9's checklist is emitted at all — the site is conditional
    // on the target as well, and a sweep that never reached it would pass vacuously.
    const prompt = generatePrompt(
      category,
      defaultSubjectFor(category),
      withOutput({ targetModel: 'CHATGPT' }),
    );
    const lettering = promptText.LETTERING_IS_A_COMPONENT[category];

    for (const site of SITES) {
      expect(prompt.includes(site.banned), `${category}: ${site.where} (unconditional ban)`).toBe(!lettering);
      expect(prompt.includes(site.permitted), `${category}: ${site.where} (qualified ban)`).toBe(lettering);
    }
  });

  it('finds a category on each side of that, so neither branch is vacuous', () => {
    // Derived membership means a record flipped to all-false or all-true would leave every assertion
    // above trivially satisfiable, and the suite green.
    const lettered = SUBJECT_CATEGORIES.filter((c) => promptText.LETTERING_IS_A_COMPONENT[c]);
    expect(lettered).toEqual(['FONT']);
    expect(lettered.length).toBeLessThan(SUBJECT_CATEGORIES.length);
  });

  it.each(SUBJECT_CATEGORIES)('keeps the annotation ban on %s whatever lettering is', (category) => {
    // What the exemption does *not* reach, and the reason it is narrow rather than an absence. Every
    // category — the lettered one included — still bans a watermark, a signature and a caption naming
    // a component, and still bans the arrows, callouts and grid lines that used to ride on the same
    // contract item as the text ban. Splitting that item is what let the halves differ; this is the
    // half that must not.
    const prompt = generatePrompt(
      category,
      defaultSubjectFor(category),
      withOutput({ targetModel: 'CHATGPT' }),
    );

    expect(prompt, category).toContain('no arrows, callouts or grid lines');
    for (const banned of ['watermark', 'signature', 'caption']) {
      expect(prompt.toLowerCase(), `${category} stops banning a ${banned}`).toContain(banned);
    }
  });
});

describe('generatePrompt — an icon set', () => {
  const ICON = defaultSubjectFor('ICON');
  const ICON_OUTPUT = withOutput({ directionalMode: 'SINGLE_DIRECTION_POSE_LIBRARY' });
  // The icon sheets open the series from sheet 0, and the overlay sheet closes it.
  const OVERLAY_SHEET =
    sheetSeriesFor('ICON', ICON, ICON_OUTPUT.directionalMode, ICON_OUTPUT.directions).length - 1;
  const ELSEWHERE =
    '**Overlay Style** is excepted: it is the style of the pieces another sheet of this series draws';
  const STYLES = '**Overlay Style** is excepted: it is the style every component in section 4 is drawn in';

  it('excepts the overlay style as drawn elsewhere on the icon sheets, and as the style of the overlay sheet', () => {
    const overlay = sectionOf(
      generatePrompt('ICON', ICON, { ...ICON_OUTPUT, sheetIndex: OVERLAY_SHEET }),
      'SUBJECT DEFINITION',
    );
    const icons = sectionOf(
      generatePrompt('ICON', ICON, { ...ICON_OUTPUT, sheetIndex: 0 }),
      'SUBJECT DEFINITION',
    );

    expect(overlay.replaceAll(/\s+/gu, ' ')).toContain(STYLES);
    expect(overlay).not.toContain('is excepted: section');
    expect(icons.replaceAll(/\s+/gu, ' ')).toContain(ELSEWHERE);
    expect(icons).not.toContain('is the style every component');
  });

  it('says nothing about an overlay line nobody wrote', () => {
    const icons = generatePrompt('ICON', { ...ICON, clothing: '' }, { ...ICON_OUTPUT, sheetIndex: 0 });
    expect(icons).not.toContain('another sheet of this series draws');
  });

  it('states the drawn-elsewhere exception on no other category’s sheets', () => {
    for (const category of SUBJECT_CATEGORIES.filter((candidate) => candidate !== 'ICON')) {
      for (const subject of assemblyBaseSubjectsOf(category)) {
        for (const directionalMode of modesFor(category, subject)) {
          const output = withOutput({ directionalMode });
          for (const sheetIndex of sheetIndicesOf(category, subject, directionalMode, output.directions)) {
            expect(
              generatePrompt(category, subject, { ...output, sheetIndex }),
              `${category}/${subject.anatomy}/${directionalMode}/${String(sheetIndex)}`,
            ).not.toContain('another sheet of this series draws,');
          }
        }
      }
    }
  });

  it('lists the roster as named lines in the world’s look, under the grid the sheet states', () => {
    const subject = { ...ICON, setting: 'Near-Future Cyberpunk' };
    const inventory = sectionOf(
      generatePrompt('ICON', subject, { ...ICON_OUTPUT, sheetIndex: 0 }),
      'COMPONENT INVENTORY',
    );
    expect(inventory).toContain('Sixteen drawings, four across and four down, in the reading order below.');
    expect(inventory).toContain(
      'Minor healing consumable ×1 — a slim red stim-pack auto-injector, needle capped, with a glowing amber dose window',
    );
    expect(inventory.replaceAll(/\s+/g, ' ')).toContain(
      'A colour an entry names is that icon’s own, and outranks the set’s primary and accent colours for it',
    );
  });

  it('keeps the bust of a figure entry rather than calling it an error, on the sheet that lists it', () => {
    // The starter set draws the character panel's bust; a guard calling every entry describing anatomy
    // an error would have sent it to section 0's tripwire as a malformed specification.
    expect(ICON.icons?.picks.map(iconPickId)).toContain('system-character');
    const prompt = generatePrompt('ICON', ICON, { ...ICON_OUTPUT, sheetIndex: 0 });
    const inventory = sectionOf(prompt, 'COMPONENT INVENTORY').replaceAll(/\s+/g, ' ');
    expect(inventory).toContain(
      'or anatomy other than the hand, face or figure that is the subject of an icon’s own entry, does not belong',
    );
    expect(inventory).not.toContain('An entry describing anatomy');
  });

  it('says the overlays it lists are components only on the sheet that lists them', () => {
    const OVERLAYS = 'The overlays and marks it does list are components';
    const overlay = generatePrompt('ICON', ICON, { ...ICON_OUTPUT, sheetIndex: OVERLAY_SHEET });
    const icons = generatePrompt('ICON', ICON, { ...ICON_OUTPUT, sheetIndex: 0 });
    expect(sectionOf(overlay, 'COMPONENT INVENTORY')).toContain(OVERLAYS);
    expect(sectionOf(icons, 'COMPONENT INVENTORY')).not.toContain(OVERLAYS);
  });

  it('audits icons against each other on an icon sheet, and pieces at an icon’s cell on the overlay sheet', () => {
    const ICONS_AGREE = 'Every icon fills the same cell to the same margin';
    const PIECES_AGREE = 'Every piece sits in a cell the size of one icon';
    // The isolated look's wording; `promptCompilerIconLook.test.ts` holds the full-bleed square's.
    const isolated = {
      ...ICON,
      icons: { look: 'ISOLATED_MARK', colourMode: 'FULL_COLOUR', picks: ICON.icons?.picks ?? [] },
    } as const;
    const audit = (sheetIndex: number): string =>
      sectionOf(
        generatePrompt('ICON', isolated, { ...ICON_OUTPUT, sheetIndex }),
        'LAYOUT AND SELF-AUDIT',
      ).replaceAll(/\s+/g, ' ');
    expect(audit(OVERLAY_SHEET)).toContain(PIECES_AGREE);
    expect(audit(OVERLAY_SHEET)).not.toContain(ICONS_AGREE);
    expect(audit(0)).toContain(ICONS_AGREE);
    expect(audit(0)).not.toContain(PIECES_AGREE);
  });

  it('agrees the count’s noun with a sheet of one icon, in section 0 and in the series list', () => {
    const subject = {
      ...ICON,
      icons: { look: 'ISOLATED_MARK', colourMode: 'FULL_COLOUR', picks: cataloguePicks(['heal-minor']) },
    } as const;
    const prompt = generatePrompt('ICON', subject, { ...ICON_OUTPUT, sheetIndex: 0 });
    expect(prompt).toContain('Exactly 1 component, each visibly separate');
    expect(prompt).not.toMatch(/\b1 components\b/);
    expect(prompt).toContain('**Sheet 1 — Icon 1** *(this sheet)*: 1 component.');
  });

  it('bans a hand or figure only where no entry names one', () => {
    const exclusions = sectionOf(
      generatePrompt('ICON', ICON, { ...ICON_OUTPUT, sheetIndex: 0 }),
      'EXCLUSIONS',
    );
    expect(exclusions).toContain('any hand, character or creature an entry in section');
    expect(exclusions).toContain(
      'A hand, face or figure an entry names is part of that icon’s subject and is drawn',
    );
  });

  it('draws the set on a square canvas, whatever canvas the configuration arrived with', () => {
    const contract = sectionOf(
      generatePrompt('ICON', ICON, { ...ICON_OUTPUT, aspectRatio: 'ULTRAWIDE_21_9' }),
      'NON-NEGOTIABLE OUTPUT CONTRACT',
    );
    expect(contract).toContain('The delivered image is a square 1:1 canvas.');
  });
});
