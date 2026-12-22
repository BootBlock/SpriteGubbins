import { describe, expect, it } from 'vitest';
import { defaultSubjectFor } from '../constants/categories/index.ts';
import { MIDJOURNEY_VERSION, TARGET_MODELS } from '../constants/models.ts';
import { DEFAULT_OUTPUT_CONFIG } from '../constants/output/index.ts';
import { DEFAULT_PRESET, PRESETS } from '../constants/presets/index.ts';
import {
  CATEGORY_ASSEMBLY,
  LETTERING_IS_A_COMPONENT,
  RENDER_STYLE_SURFACE,
} from '../constants/promptText/index.ts';
import {
  NATIVE_GRID_HEADING,
  ONE_SIDED_FEATURES_HEADING,
  RIG_GEOMETRY_HEADING,
  SCOPE_AND_PRECEDENCE_HEADING,
} from '../constants/promptTemplate.ts';
import { LIGHTING_MODELS, TARGET_MODEL_IDS } from '../types/output.ts';
import type { IconLook } from '../types/iconRoster.ts';
import type { OutputConfig, TargetModelId } from '../types/output.ts';
import { RENDER_STYLES } from '../types/rendering.ts';
import type { RenderStyle } from '../types/rendering.ts';
import { SUBJECT_CATEGORIES } from '../types/subject.ts';
import type { SubjectCategory } from '../types/subject.ts';
import { wrapForSeedream, wrapForSol } from './modelWrapperText/index.ts';
import { generatePrompt } from './promptCompiler.ts';
import { promptFieldText } from './promptFieldText.ts';
import { readPromptBudget } from './promptBudget.ts';
import { estimateTokens } from './promptMetrics.ts';
import { sectionOf } from '../test/promptSections.ts';
import { cataloguePicks } from '../constants/iconCatalogue/cataloguePicks.ts';
import { sheetSeriesFor } from '../constants/sheetPlans/index.ts';
import type { SubjectDefinition } from '../types/subject.ts';

/**
 * The wrappers differ in *kind*, not in wording — a reasoning contract, command flags, a negative
 * block, a directive prefix — so each test here pins the thing that would make the wrapper wrong for
 * its target rather than merely differently worded.
 *
 * Driven through `generatePrompt` rather than `wrapForModel` directly, because what matters is the
 * text the user actually copies.
 */
const SUBJECT = DEFAULT_PRESET.subject;

function withOutput(overrides: Partial<OutputConfig>): OutputConfig {
  return { ...DEFAULT_OUTPUT_CONFIG, ...overrides };
}

const SPECIFICATION = '# MODULAR SPRITE-SHEET SPECIFICATION';

/**
 * A configuration whose section 2 carries a native grid, which is what the Sol tests below need.
 *
 * Four of the five fields are what give a sheet a native grid — a pixel-art style, the `CUSTOM`
 * profile and a size that parses, on a canvas that seats the components at a multiple above 1 — and
 * `targetModel` is what puts Sol's wrapper round the result. The four are the Stardew Valley style
 * reference's own settings, which is the look the traced run asked for.
 *
 * **The category the tests pair it with is an ICON, not the character every other fixture here
 * uses**, because a native grid is derived from a *component* size and no CHARACTER plan states one:
 * that category's components are the parts of a figure, and the size a reader states for such a
 * sheet is the figure they assemble into. See `utils/componentTargetSize.ts`. An ICON narrows every
 * direction set to `SINGLE_FRONT`, so its first sheet, an icon sheet, comes out at a whole
 * multiple above 1× on this square canvas whatever `DEFAULT_OUTPUT_CONFIG` names.
 */
const NATIVE_GRID_SHEET = {
  targetModel: 'CHATGPT',
  renderStyle: 'PIXEL_ART',
  resolutionProfile: 'CUSTOM',
  spriteTargetSize: '16 × 32 px',
  aspectRatio: 'SQUARE_1_1',
} as const satisfies Partial<OutputConfig>;

/**
 * The shipped Unsung Saviour character rig preset, compiled with `overrides` on top of its output.
 *
 * The one shipped configuration that loads a rig contract, and it targets Sol through the defaults,
 * so it is the sheet whose section 5 piece geometry the Sol wrapper has to protect.
 */
function characterRigPrompt(overrides: Partial<OutputConfig>): string {
  const preset = PRESETS.find((candidate) => candidate.id === 'us-character-rig');
  if (preset === undefined) throw new Error('the Unsung Saviour character rig preset should ship.');
  return generatePrompt(preset.category, preset.subject, withOutput({ ...preset.output, ...overrides }));
}

/** The wrapper alone: whatever the target added before the specification, and after it. */
function wrapperOnly(prompt: string): string {
  const start = prompt.indexOf(SPECIFICATION);
  const end = prompt.lastIndexOf('Generate the sheet now.');
  if (start === -1 || end === -1) throw new Error('the compiled prompt should carry the template.');
  return `${prompt.slice(0, start)}\n${prompt.slice(end)}`;
}

/**
 * The sheet a sweep over every category compiles for its shadow terms: the first, but ICON's overlay
 * sheet, which closes its series. The starter set's icon sheets are full-bleed squares, which negate no
 * shadow cast inside a square — what `what a wrapper says about a shadow on a full-bleed square` holds —
 * so the sheet of ICON's that keeps every shadow term these sweeps check is the overlay sheet.
 */
function sweptSheetOf(category: SubjectCategory): number {
  if (category !== 'ICON') return 0;
  const { directionalMode, directions } = DEFAULT_OUTPUT_CONFIG;
  return sheetSeriesFor(category, defaultSubjectFor(category), directionalMode, directions).length - 1;
}

/**
 * The `--no` flag's entries, split the way Midjourney documents them — on the comma, so a two-word
 * entry stays one entry. Asserting the flag line as a string instead is what lets `cast shadow`
 * satisfy a check written to forbid `shadow`.
 */
function negatedByMidjourney(
  renderStyle: RenderStyle,
  category: SubjectCategory = 'CHARACTER',
  sheetIndex = sweptSheetOf(category),
): readonly string[] {
  const prompt = generatePrompt(
    category,
    defaultSubjectFor(category),
    withOutput({ targetModel: 'MIDJOURNEY', renderStyle, sheetIndex }),
  );
  const flag = /--no ([^\n]+)/.exec(prompt);
  return flag?.[1]?.split(', ') ?? [];
}

describe('wrapForModel', () => {
  it.each(TARGET_MODEL_IDS)('%s still carries the template', (targetModel) => {
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel }));
    expect(prompt).toContain('## 0. NON-NEGOTIABLE OUTPUT CONTRACT');
  });

  // GPT Image carried the retired DALL·E 3 entry's directive prefix, justified by "the mainline
  // model … will automatically revise your prompt for improved performance" — which OpenAI state for
  // the image generation tool *in the Responses API* and for nothing else. This target is the Images
  // API, whose own guide documents no revision, and the reason the two were ever confused is that
  // the entry linked to ChatGPT: that surface is the Sol entry, and `constants/models.ts` now says
  // so. With no documented rewrite there was nothing for terse absolute phrasing to survive, so the
  // prefix went with the claim rather than outliving it.
  it.each(['GENERIC', 'GPT_IMAGE'] as const)('leaves the %s prompt unwrapped', (targetModel) => {
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel }));

    expect(prompt.startsWith(SPECIFICATION)).toBe(true);
    expect(prompt.endsWith('Generate the sheet now.')).toBe(true);
  });

  it('gives Midjourney flags, without the two that did nothing', () => {
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'MIDJOURNEY' }));
    expect(prompt).toContain('--ar 16:9');
    expect(prompt).toContain('--s 50');
    // `--sw` is style-reference weight and does nothing without an accompanying `--sref`.
    expect(prompt).not.toContain('--sw');
    // Raw mode beside the version that takes it. This wrapper emitted an older `--style raw` while
    // pinning a V8 version, so the two were out of step until it was checked; Midjourney's Parameter
    // List and Raw page both give `--raw`, and their Version chart marks Raw supported under V8.1
    // and V8.2. Asserted adjacent to `MIDJOURNEY_VERSION` because that is the pairing — either half
    // moving alone is the defect.
    //
    // The comment here used to add that the older form was "`--style raw` on V7", which no
    // Midjourney page states: swept over all 105 help-centre articles, the only one spelling it is
    // Legacy Features, whose compatibility table gives it against V5 and V6. `modelWrapperText/
    // midjourney.ts` records that at length.
    expect(prompt).toContain(`${MIDJOURNEY_VERSION} --raw`);
    expect(prompt).not.toContain('--style');
  });

  it('stops excluding a frame on the one category whose components are frames', () => {
    // Section 0 forbids a frame or border "around the image or around a component", which is
    // annotation. An entry in `--no` names a thing to avoid and never a placement — a limit no
    // entry width gets round, unlike the one `cast shadow` answers — so on an INTERFACE
    // sheet the flag would suppress the panel edges section 4 asks for — the same judgement that
    // already keeps `background` out of the list. Both directions are asserted, because a wrapper
    // that dropped the terms for everyone would pass a one-sided check.
    const character = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'MIDJOURNEY' }));
    expect(character).toMatch(/--no[^\n]*\bframe, border\b/);

    const kit = PRESETS.find((preset) => preset.category === 'INTERFACE');
    if (!kit) throw new Error('an INTERFACE preset should ship.');
    const interfaceSheet = generatePrompt(
      'INTERFACE',
      kit.subject,
      withOutput({ ...kit.output, targetModel: 'MIDJOURNEY' }),
    );
    expect(interfaceSheet).toMatch(/--no[^\n]*text, labels/);
    expect(interfaceSheet).not.toMatch(/--no[^\n]*\bframe\b/);
    expect(interfaceSheet).not.toMatch(/--no[^\n]*\bborder\b/);
  });

  it('gives Flux prose rather than a negative block it would discard', () => {
    const flux = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'FLUX' }));
    expect(flux).not.toContain('Negative prompt:');
    expect(flux).toContain('no assembled figure');

    const sd = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'STABLE_DIFFUSION' }));
    expect(sd).toContain('Negative prompt:');
    expect(sd).toContain('(assembled character:1.3)');
  });

  it('names the chosen background key in the Flux restatement', () => {
    const prompt = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ targetModel: 'FLUX', backgroundKey: 'PURE_BLACK' }),
    );
    expect(prompt).toContain('on a flat pure black #000000 field');
  });

  it('puts the Flux restatement where a 512-token encoder will actually reach it', () => {
    // The defect this pins: appended, the restatement sat several thousand tokens into a prompt an
    // open-weight Flux stops reading at 512 — six to fourteen times the ceiling, depending on the
    // category — so the one sentence written to cover Flux's missing negative prompt was the one
    // sentence guaranteed to be cut. `tests/flux-ceiling-margin.test.ts` holds that margin; a figure
    // stood here instead and was 1.8× low (issue #266). Asserted for both tiers, which reach the same
    // placement from different directions: the 512-token ceiling decides it for the weights, and
    // Black Forest Labs' word-order guidance decides it for the hosted tier.
    for (const targetModel of ['FLUX', 'FLUX_API'] as const) {
      const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel }));
      expect(prompt.startsWith('The sheet shows only disconnected individual components'), targetModel).toBe(
        true,
      );
    }
  });

  it('labels Qwen’s block with the parameter Alibaba document, and leaves it unweighted', () => {
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'QWEN_IMAGE' }));
    // The label is the field's own name in Alibaba's 3.0-series API reference, not the prose
    // `Negative prompt:` that Stable Diffusion's Automatic1111 front end uses. Nothing Alibaba
    // publish parses a line of that shape inside `text`, so the block has to name the separate field
    // it belongs in rather than read as more of the brief — which on a text-to-image model would
    // list the very things the sheet must not contain.
    expect(prompt).toContain('negative_prompt:');
    expect(prompt).not.toContain('Negative prompt:');
    expect(prompt).toContain('assembled character');
    // `(term:1.3)` is an Automatic1111/compel convention those front-ends parse before the model
    // sees it. Qwen documents `negative_prompt` as taking a description, so weights would arrive as
    // literal punctuation.
    expect(prompt).not.toMatch(/\(assembled character:[\d.]+\)/);
  });

  it('tells Seedream what to sacrifice, and tells nobody else', () => {
    const seedream = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'SEEDREAM' }));
    expect(seedream.startsWith('Plan the grid and the per-component cells before rendering')).toBe(true);
    expect(seedream).toContain('drop surface detail first');

    // The instruction is answering a failure ByteDance document for this model. On a target that
    // truncates by position, or one that reads the whole prompt, it would be noise.
    for (const targetModel of ['GENERIC', 'FLUX', 'QWEN_IMAGE', 'GPT_IMAGE'] as const) {
      const other = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel }));
      expect(other, targetModel).not.toContain('drop surface detail first');
    }
  });

  it('sends Seedream the self-audit but never the component map', () => {
    // The capability split in one place: it reasons over the brief, so the audit is actionable —
    // and it returns an image and nothing else, so the map would be an instruction it can only
    // drop. `emitComponentMap` is set here to prove the gate is the capability, not the default.
    const prompt = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ targetModel: 'SEEDREAM', emitComponentMap: true }),
    );
    expect(prompt).toContain('## 9. LAYOUT AND SELF-AUDIT');
    expect(prompt).not.toContain('COMPANION COMPONENT MAP');
  });

  it('tells Sol that what its tool call carries is what gets drawn', () => {
    // The one fact about this target the template cannot know: `gpt-6-sol` outputs text only, as
    // `gpt-5.6-sol` did, and reaches an image through a *tool*, which OpenAI say "uses GPT Image
    // models". So the rendered sheet comes from whatever that call carries, not from this
    // specification. The sentence quoted here read "always a GPT Image model" over a shorter model
    // list; that page no longer carries it, and `utils/modelWrapperText/sol.ts` records what stands
    // in its place.
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'CHATGPT' }));

    expect(prompt.startsWith('[DIRECTIVE — HAND-OFF TO THE IMAGE TOOL]')).toBe(true);
    expect(prompt).toContain('You are not the model that draws this sheet');
    // Naming the parts is the point — a bare "do not summarise" gives it nothing to protect when it
    // does have to shorten something.
    expect(prompt).toContain('- the numbered items of section 0\n');
    expect(prompt).toContain('- the object yaws in section 3\n- the inventory in section 4\n');
  });

  it('protects the chirality rules the template restates for the renderer', () => {
    // Issue #327: the directive named three blocks and ended "never those three", which told Sol to
    // cut everything else first — including the closing invariants, which exist because the renderer
    // sees only what survives this hand-off, and section 3's ledger of which flank each piece of gear
    // is on. The default sheet carries both, and the directive names both.
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'CHATGPT' }));
    const wrapper = wrapperOnly(prompt);
    const invariants = /^## (\d+)\. RENDER-CRITICAL INVARIANTS$/m.exec(prompt)?.[1];

    expect(invariants).toBeDefined();
    expect(wrapper).toContain(`- the render-critical invariants in section ${String(invariants)}\n`);
    expect(wrapper).toContain(`- the block in section 3 headed “${ONE_SIDED_FEATURES_HEADING}”\n`);
    expect(sectionOf(prompt, 'PROJECTION, CAMERA AND OBJECT ORIENTATION')).toContain(
      `### ${ONE_SIDED_FEATURES_HEADING}`,
    );
    // No count beside a list whose length varies: "never those three" was true of one length only.
    expect(wrapper).toContain('never anything in that list.');
    expect(wrapper).not.toMatch(/never those \w+/);
  });

  it('names neither chirality block on a sheet that does not carry it', () => {
    // Both entries are gated on the answer that gated their block. An ICON narrows every direction
    // set to one facing, so it has no invariants section, and free text in the subject fields names
    // nothing the compiler can enumerate, so a figure described that way has no ledger.
    const single = wrapperOnly(
      generatePrompt('ICON', defaultSubjectFor('ICON'), withOutput({ targetModel: 'CHATGPT' })),
    );
    const typed = wrapperOnly(
      generatePrompt(
        'CHARACTER',
        { ...defaultSubjectFor('CHARACTER'), face_head: 'A neon visor', worn_details: 'A satchel' },
        withOutput({ targetModel: 'CHATGPT' }),
      ),
    );

    expect(single).not.toContain('render-critical invariants');
    expect(single).not.toContain(ONE_SIDED_FEATURES_HEADING);
    expect(typed).not.toContain(ONE_SIDED_FEATURES_HEADING);
    expect(typed).toContain('render-critical invariants');
  });

  it('forwards section 0’s numbered items and keeps the rules addressed to Sol back', () => {
    // Issue #403: the directive once required all of section 0 as written, which ordered the
    // category tripwire — "Say so rather than resolving it" — forwarded to an image endpoint that
    // cannot reply. The items are what the renderer needs; the block under the subheading is Sol's.
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'CHATGPT' }));
    const contract = sectionOf(prompt, 'NON-NEGOTIABLE OUTPUT CONTRACT');

    expect(wrapperOnly(prompt)).toContain(`under “${SCOPE_AND_PRECEDENCE_HEADING}” is addressed to you`);
    expect(wrapperOnly(prompt)).not.toMatch(/carry section \d/);
    // The heading the directive quotes is one section 0 carries, with the tripwire beneath it.
    const heading = contract.indexOf(`### ${SCOPE_AND_PRECEDENCE_HEADING}`);
    expect(heading).toBeGreaterThan(0);
    expect(contract.indexOf('Say so rather than resolving')).toBeGreaterThan(heading);
  });

  it('adds section 2’s native grid to what Sol may not shorten, under its own heading', () => {
    // The omission this pins was measured rather than reasoned about. Sol composes its own ~700-word
    // prompt for the image tool, and on a traced run the three blocks this wrapper named all arrived
    // intact while section 2's native-grid block — which it did not name — was compressed to "at
    // least 7x" and lost both of its checkable sentences. The sheet came back with no native pixel
    // grid in it at all.
    //
    // What this asserts is that the entry is in the directive, which is what the wrapper controls.
    // It is not a claim about the delivered sheet: three later runs whose directive named this block
    // still missed the grid — three to five times the ceiling on the median — and none of the three
    // returned a hand-off, so where they lost it is unknown. `modelWrapperText/sol.ts` records both
    // that and the composition test the entry was added on.
    const prompt = generatePrompt('ICON', defaultSubjectFor('ICON'), withOutput(NATIVE_GRID_SHEET));

    expect(wrapperOnly(prompt)).toContain(
      `Shorten nothing in:\n\n- the target size line in section 2\n- the smallest display size line in section 2\n- the resolution profile line in section 2, and the share of a cell it states\n- the block headed “${NATIVE_GRID_HEADING}” in section 2`,
    );
  });

  it('adds section 5’s piece geometry on a rig-contract sheet, which the native grid points at', () => {
    // Under a rig contract the native-grid block states no size of its own: it says "The piece sizes
    // in section 5 are a native pixel grid" and gives the multiple, and the sizes, joints and pivots
    // are section 5's fifteen lines. Protecting the pointer alone forwarded "6× or more" of a grid
    // Sol was free to paraphrase away (#397). The shipped preset is the fixture, because it is the
    // configuration the contract exists for, and it targets Sol.
    const prompt = characterRigPrompt({});
    const wrapper = wrapperOnly(prompt);
    const rig = sectionOf(prompt, 'CUT-OUT RIG REQUIREMENTS');

    expect(wrapper).toContain('You are not the model that draws this sheet');
    expect(wrapper).toContain(`- the block headed “${NATIVE_GRID_HEADING}” in section 2`);
    expect(wrapper).toContain(`- the block headed “${RIG_GEOMETRY_HEADING}” in section 5`);
    // The heading the entry names is one the prompt carries, over the figures it protects.
    expect(rig).toMatch(/^## 5\./);
    expect(rig).toContain(`### ${RIG_GEOMETRY_HEADING}`);
    expect(rig).toMatch(/\*\*pelvis\*\* — \d+ × \d+ px/);
  });

  it('names no piece geometry on the same sheet once its rig contract is cleared', () => {
    // Without the engine's rig, section 5 has no geometry block, so the entry would point at a
    // heading the prompt does not carry — which reads as an instruction rather than as a fault.
    const prompt = characterRigPrompt({ rigContract: null });

    expect(wrapperOnly(prompt)).toContain('You are not the model that draws this sheet');
    expect(prompt).toContain('## 5. CUT-OUT RIG REQUIREMENTS');
    expect(prompt).not.toContain(RIG_GEOMETRY_HEADING);
  });

  it('quotes a heading section 2 actually carries', () => {
    // The wrapper points Sol at a block by name, so a heading reworded in the template without the
    // pointer following it would leave the directive naming something that is not there — which
    // reads as an instruction rather than as a fault, and is exactly how this failed the first time.
    // Both sides take the one constant; this is what stops the substitution being quietly undone.
    const prompt = generatePrompt('ICON', defaultSubjectFor('ICON'), withOutput(NATIVE_GRID_SHEET));

    expect(prompt).toContain(`### ${NATIVE_GRID_HEADING}`);
  });

  it('adds a pinned palette to the same list, whichever way that palette states its colours', () => {
    // Same run, same mechanism, one step short of measured: Sol compressed section 2's colour
    // *budget* into "Use a restrained 32-64 colour palette total", so a shortened rendering of
    // section 2's colour material is observed.
    //
    // Both palette kinds, because `PaletteSpace` is a union and the entry has to be true of both: a
    // `FIXED` palette emits a list of hex entries, a `CHANNEL_DEPTH` one emits a ladder and no list
    // at all, and ten of the nineteen are the second kind. An entry naming "the exact colours" would
    // point at something more than half of them do not carry — the same fault as naming an absent
    // block, reached from inside a block that is present.
    for (const palette of ['GAME_BOY_DMG', 'SNES'] as const) {
      const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ ...NATIVE_GRID_SHEET, palette }));

      expect(wrapperOnly(prompt), palette).toContain('- every value in the palette block');
    }
  });

  it('names the palette on a sheet that has no native grid, so the two flags stay distinct', () => {
    // Without this the flags are indistinguishable from one shared boolean: every other case runs
    // with the native grid on, so wiring `palette` to `nativeGrid` by mistake would pass them all.
    // A painted sheet pins a palette and has no grid, which is the one combination that separates
    // them.
    const prompt = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({
        targetModel: 'CHATGPT',
        renderStyle: 'PAINTED_2D',
        palette: 'GAME_BOY_DMG',
      }),
    );
    const wrapper = wrapperOnly(prompt);

    expect(wrapper).toContain('- every value in the palette block');
    expect(wrapper).not.toContain(NATIVE_GRID_HEADING);
  });

  it('says nothing about other figures where no other block states any', () => {
    // The clause names blocks, so it can only be written where they were emitted. A painted
    // character's core sheet with no palette pinned has no native grid, no palette and no rig
    // geometry to protect, and a sentence introducing an empty list is the "repeated statement"
    // OpenAI's own guidance for this family says to cut.
    const prompt = generatePrompt(
      'CHARACTER',
      SUBJECT,
      withOutput({ targetModel: 'CHATGPT', renderStyle: 'PAINTED_2D', palette: 'FREE' }),
    );

    expect(wrapperOnly(prompt)).not.toContain('Other blocks state figures as well');
    expect(wrapperOnly(prompt)).not.toContain('Shorten nothing in');
  });

  it('does not tell a ChatGPT user about a rewrite OpenAI documents only for the API', () => {
    // `revised_prompt` and "the mainline model … will automatically revise your prompt" are stated
    // for the Responses API. No OpenAI page says ChatGPT's own image surface does the same — and
    // pasting into ChatGPT is the path this app's users are on, so an earlier draft asserted the
    // API's documented behaviour to a surface it was not documented for. The hand-off itself is
    // certain on both paths; the rewrite is not, so the wrapper claims only the hand-off.
    //
    // Swept over both shapes the wrapper has, because the studio's opening configuration produces
    // the shorter one: its `HIGH_RESOLUTION` profile states its own scale, so there is no native grid
    // and the section 2 clause never appears. Checking that alone left the guard silent on every
    // configuration the clause is actually written into — and the first draft of that clause said
    // "a paraphrase keeps the idea", which this would not have caught.
    for (const overrides of [{ targetModel: 'CHATGPT' } as const, NATIVE_GRID_SHEET]) {
      const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput(overrides));
      const wrapper = prompt.slice(0, prompt.indexOf('# MODULAR SPRITE-SHEET SPECIFICATION'));

      expect(wrapper).not.toMatch(/rewrite|revise|paraphrase|summaris/i);
      // What replaces it names the mechanism both paths do share.
      expect(wrapper).toContain('a GPT Image model');
    }
  });

  it('states nothing in the Sol wrapper that the template already states', () => {
    // OpenAI's guidance for this family lists "repeated statements of the same rule" and "process
    // instructions for behavior the model already performs reliably" among what to remove, and warns
    // that conflicting rules destabilise a GPT-5-class model more than missing detail does. Each
    // line below was in the wrapper and is a restatement of a heading the template carries.
    const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'CHATGPT' }));

    // Reasoning effort is a request parameter, not something a line of prose sets.
    expect(prompt).not.toContain('High reasoning effort');
    expect(prompt).not.toContain('Treat section 0 as a hard done-condition');
    expect(prompt).not.toContain('Plan the grid and the per-component bounding boxes');
    // Section 0 and section 9 say these for themselves, and are what the wrapper used to point at.
    expect(prompt).toContain('Satisfy this section before any aesthetic consideration.');
    expect(prompt).toContain('Component count is exactly');
  });

  it('asks Sol for exactly one image call, and puts the audit before it', () => {
    // Nothing in a default Sol prompt said the call was to be one call, and the audit it carries is
    // only obeyable before the call: Sol sees the render when the reader does (#398). The sentence
    // names section 9 rather than every check below it, because the adherence report checks the
    // delivered pixels after the call and must not be told to answer from the plan.
    const prompt = wrapperOnly(generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'CHATGPT' })));

    expect(prompt).toContain('Make exactly one image-tool call');
    expect(prompt).toContain('render the sheet rather than describe it');
    expect(prompt).toContain('never a second call or an edit of the image afterwards');
    expect(prompt).toContain('the self-audit in section 9 is a check of what that call carries');
    expect(prompt).not.toContain('every check below');
  });

  it('gives the hand-off to Sol alone, since no other target has one', () => {
    for (const targetModel of TARGET_MODEL_IDS) {
      if (targetModel === 'CHATGPT') continue;
      const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel }));
      expect(prompt, targetModel).not.toContain('You are not the model that draws this sheet');
    }
  });

  it('cites the section each wrapper names, at the number that section landed on', () => {
    // The drift this closes was latent rather than live: the numerals were hand-written into the two
    // wrappers, and every section they name is unconditional and declared before the first
    // conditional one, so all five were right. Nothing held them there — a section inserted before
    // the inventory moves the prompt body's own citations and would have left these behind, in the
    // two wrappers whose whole job is saying which blocks may not be shortened.
    // The overlay sheet, which closes the series and carries the flat-piece rule cited below.
    const sol = generatePrompt(
      'ICON',
      defaultSubjectFor('ICON'),
      withOutput({ ...NATIVE_GRID_SHEET, sheetIndex: sweptSheetOf('ICON') }),
    );
    const iconSheet = generatePrompt(
      'ICON',
      defaultSubjectFor('ICON'),
      withOutput({ ...NATIVE_GRID_SHEET, sheetIndex: 0 }),
    );
    const yawSheet = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'CHATGPT' }));
    const rigSheet = characterRigPrompt({});
    const seedream = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'SEEDREAM' }));

    // The prompt's own heading is the answer both halves are held to, read back out of the compiled
    // text rather than restated here — which is what makes this an agreement check and not a second
    // hand-written copy of the same five numbers.
    const headingNumber = (prompt: string, title: string): string => {
      const heading = new RegExp(String.raw`^## (\d+)\. ${title}$`, 'm').exec(prompt);
      if (!heading?.[1]) throw new Error(`the compiled prompt should carry a heading for ${title}.`);
      return heading[1];
    };
    const cites = (prompt: string, title: string, sentence: (number: string) => string): void => {
      expect(wrapperOnly(prompt), title).toContain(sentence(headingNumber(prompt, title)));
    };

    cites(sol, 'NON-NEGOTIABLE OUTPUT CONTRACT', (n) => `- the numbered items of section ${n}\n`);
    cites(sol, 'NON-NEGOTIABLE OUTPUT CONTRACT', (n) => `What section ${n} states under`);
    // The CAMERA entry names what that section carries on each orientation: the overlay sheet's
    // flat-piece rule, an icon sheet's shared camera, and a turned subject's yaws.
    cites(
      sol,
      'PROJECTION, CAMERA AND OBJECT ORIENTATION',
      (n) => `- section ${n}’s rule that every component lies flat in the picture plane\n`,
    );
    cites(iconSheet, 'PROJECTION, CAMERA AND OBJECT ORIENTATION', (n) => `as section ${n} states it\n`);
    cites(yawSheet, 'PROJECTION, CAMERA AND OBJECT ORIENTATION', (n) => `yaws in section ${n}\n`);
    cites(sol, 'COMPONENT INVENTORY', (n) => `the inventory in section ${n}\n`);
    cites(sol, 'RENDER STYLE', (n) => `${NATIVE_GRID_HEADING}” in section ${n}\n`);
    cites(rigSheet, 'CUT-OUT RIG REQUIREMENTS', (n) => `${RIG_GEOMETRY_HEADING}” in section ${n}\n`);
    cites(seedream, 'NON-NEGOTIABLE OUTPUT CONTRACT', (n) => `stated in section ${n} `);
  });

  it('protects an icon sheet’s colours, target size and display size in Sol’s hand-off (audit finding T3)', () => {
    // A hand-off shortens what it is not told to keep, and on an icon sheet that was the set's
    // colours, the size each icon is drawn at and the size it is shown at: three figures the delivered
    // set is held to, left free to become “cool tones” and “small”.
    const preset = PRESETS.find((candidate) => candidate.id === 'flat-system-button-set');
    if (preset === undefined) throw new Error('the flat system button set should ship.');
    const prompt = generatePrompt(
      'ICON',
      preset.subject,
      withOutput({
        ...preset.output,
        sheetIndex: 0,
        resolutionProfile: 'CUSTOM',
        spriteTargetSize: '128 × 128 px',
      }),
    );
    const wrapper = wrapperOnly(prompt);

    expect(wrapper).toContain('- every colour section 1 names, with its hex code where it gives one');
    expect(wrapper).toContain(
      '- the target size line in section 2\n- the smallest display size line in section 2',
    );
    expect(prompt).toContain('- Target component size: 128 × 128 px');
    expect(prompt).toContain('- Smallest display size:');
  });

  it('protects no colour or size line a prompt does not carry', () => {
    const wrapper = wrapperOnly(
      generatePrompt(
        'ICON',
        { ...defaultSubjectFor('ICON'), primary_colours: '', accent_colours: '', role: '' },
        withOutput({
          targetModel: 'CHATGPT',
          resolutionProfile: 'HIGH_RESOLUTION',
          spriteTargetSize: '',
        }),
      ),
    );
    expect(wrapper).not.toContain('every colour section');
    expect(wrapper).not.toContain('target size line');
    expect(wrapper).not.toContain('smallest display size line');
  });

  it('moves a wrapper citation with the heading it names', () => {
    // What the check above cannot show on its own: today every one of those sections is at the
    // number it has always been at, so an assertion over the shipped prompt passes against a
    // hand-written numeral just as well as against a derived one. These two call the wrappers
    // directly with a map whose headings sit one lower, which no configuration this app offers can
    // produce — and a numeral written down rather than derived fails here.
    const shifted = new Map([
      ['PREFACE', 0],
      ['CONTRACT', 1],
      ['SUBJECT', 2],
      ['STYLE', 3],
      ['CAMERA', 4],
      ['INVENTORY', 5],
      ['LAYOUT', 8],
      ['INVARIANTS', 11],
    ]);
    const sol = wrapForSol(
      'body',
      {
        nativeGrid: true,
        palette: true,
        rigGeometry: true,
        oneSidedFeatures: true,
        orientation: 'SHEET_YAW',
        colours: true,
        targetSize: true,
        displaySize: true,
        tileShare: true,
        transparent: true,
      },
      new Map([...shifted, ['RIG', 6]]),
    );

    expect(sol).toContain(
      '- the numbered items of section 1\n- every colour section 2 names, with its hex code where it gives one\n- the block in section 4 headed',
    );
    expect(sol).toContain(
      '- the target size line in section 3\n- the smallest display size line in section 3\n- the resolution profile line in section 3, and the share of a cell it states\n',
    );
    expect(sol).toContain('Section 1 asks for a transparent background.');
    expect(sol).toContain(
      [
        '- the object yaws in section 4',
        '- the inventory in section 5',
        '- the render-critical invariants in section 11',
      ].join('\n'),
    );
    expect(sol).toContain('the self-audit in section 8');
    expect(sol).toContain('What section 1 states under');
    expect(sol).toContain(`${NATIVE_GRID_HEADING}” in section 3\n`);
    expect(sol).toContain('- every value in the palette block in section 3\n');
    expect(sol).toContain(`${RIG_GEOMETRY_HEADING}” in section 6\n`);
    const seedream = wrapForSeedream('body', shifted, 'SHEET_YAW');
    expect(seedream).toContain('precedence order stated in section 1');
    expect(seedream).toContain(
      'the inventory in section 5, the background, or a component’s stated direction.',
    );
  });

  it('throws rather than citing a section the prompt does not carry', () => {
    // The same refusal `applySectionNumbers` makes for a `[SEC:…]`, applied to the wrappers' half of
    // the citation: `section undefined` in front of a model reads as prose and would ship.
    expect(() => wrapForSeedream('body', new Map([['STYLE', 2]]), 'SHEET_YAW')).toThrow(/CONTRACT/);
  });
});

/**
 * The wrapper against section 2 of the prompt it wraps.
 *
 * The defect: `wrapForFlux`, `wrapForStableDiffusion` and `wrapForQwen` stated the edge and gradient
 * rules as fixed strings, and those are the *pixel-art* rules — the template emits them only under
 * `[IF:RENDER_STYLE=PIXEL_ART,RETRO_PIXEL_ART]`. So a painted sheet asked for "soft blended forms"
 * in section 2 and had blending weighted against it in the same prompt, and on Flux the wrong claim
 * led the prompt, where the vendor's own guidance says attention is highest.
 *
 * Driven over the compiled prompt for every render style on every target, because the two halves
 * being compared are both in the text the user copies — and each half was right on its own.
 */
describe('what a wrapper says about the surface', () => {
  /** Every term any style's entry can contribute, which is the pool a wrong style draws from. */
  const EVERY_SURFACE_TERM = [
    ...new Set(RENDER_STYLES.flatMap((style) => RENDER_STYLE_SURFACE[style].negatives)),
  ];

  /** The three that take a negative channel, and therefore state every term the style permits. */
  const NEGATES = ['MIDJOURNEY', 'STABLE_DIFFUSION', 'QWEN_IMAGE'] as const;

  it.each(RENDER_STYLES)('negates nothing %s requires, on any target', (renderStyle) => {
    const permitted = RENDER_STYLE_SURFACE[renderStyle].negatives;
    const forbidden = EVERY_SURFACE_TERM.filter((term) => !permitted.includes(term));

    for (const targetModel of TARGET_MODEL_IDS) {
      const wrapper = wrapperOnly(
        generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel, renderStyle })),
      );
      for (const term of forbidden) {
        expect(wrapper, `${targetModel} / ${renderStyle}`).not.toContain(term);
      }
      // And the terms the style does permit are stated, on every target that has somewhere to state
      // them. Without this half the suite would pass on an entry whose `negatives` had been emptied
      // — the whole matrix is derived from the record, so it can only ever catch a term the record
      // does not hold.
      if (NEGATES.includes(targetModel as (typeof NEGATES)[number])) {
        for (const term of permitted) {
          expect(wrapper, `${targetModel} / ${renderStyle}`).toContain(term);
        }
      }
      // The two the wrappers used to state unconditionally, in the wording they stated it in.
      expect(wrapper, `${targetModel} / ${renderStyle}`).not.toContain('crisp hard edges');
      expect(wrapper, `${targetModel} / ${renderStyle}`).not.toContain('no shadows');
    }
  });

  it('still carries the pixel rules where they belong, in both negative blocks', () => {
    // The other direction, which a one-sided check would pass by dropping the terms for everyone —
    // the failure the `frame, border` test above is written against too.
    for (const targetModel of ['STABLE_DIFFUSION', 'QWEN_IMAGE'] as const) {
      const pixel = generatePrompt(
        'CHARACTER',
        SUBJECT,
        withOutput({ targetModel, renderStyle: 'PIXEL_ART' }),
      );
      expect(pixel, targetModel).toContain('anti-aliased edges');
      expect(pixel, targetModel).toContain('smooth gradients');

      const painted = generatePrompt(
        'CHARACTER',
        SUBJECT,
        withOutput({ targetModel, renderStyle: 'PAINTED_2D' }),
      );
      expect(painted, targetModel).not.toContain('anti-aliased edges');
      expect(painted, targetModel).not.toContain('smooth gradients');
    }
  });

  it('tells Flux the style section 2 would have told it past its ceiling', () => {
    // Flux's is the leading sentence and the only statement of the style an open-weight encoder
    // reaches, so the style has to be *in* it rather than merely absent from it.
    for (const renderStyle of RENDER_STYLES) {
      const prompt = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'FLUX', renderStyle }));
      expect(prompt, renderStyle).toContain(
        `Each one is drawn ${RENDER_STYLE_SURFACE[renderStyle].statement}.`,
      );
      // Ahead of the specification, which is the whole reason the statement is here.
      expect(prompt.indexOf('Each one is drawn'), renderStyle).toBeLessThan(prompt.indexOf(SPECIFICATION));
    }
  });

  it('keeps Midjourney’s two unqualified terms off the style that requires them', () => {
    // `--no shadow` and `--no gradient` are the same defect in the fourth wrapper: bare, they take
    // the form shadow and the material shading `RENDERED_3D` asks for. `shadow` qualifies to the
    // placement section 0 forbids, and comes out altogether where a key light puts a shadow on the
    // form, because the entry may be read word by word (issue #411); `gradient` cannot, because the qualifier it needs is the one word
    // this list may never carry — so it becomes the style's own claim or nothing.
    expect(negatedByMidjourney('RENDERED_3D')).toEqual([
      'assembled character',
      'posed figure',
      'text',
      'labels',
      'frame',
      'border',
    ]);
    expect(negatedByMidjourney('PIXEL_ART')).toEqual([
      'assembled character',
      'posed figure',
      'text',
      'labels',
      'cast shadow',
      'blurred edges',
      'anti-aliased edges',
      'smooth gradients',
      'frame',
      'border',
    ]);
  });

  it('has Midjourney negate a shadow only where no key light casts one on the form', () => {
    // Any style that is offered an unlit or evenly lit sheet, once under each lighting model.
    for (const renderStyle of ['PIXEL_ART', 'PAINTED_2D', 'VECTOR_FLAT', 'HAND_DRAWN_INK'] as const) {
      for (const lightingModel of LIGHTING_MODELS) {
        const prompt = generatePrompt(
          'CHARACTER',
          SUBJECT,
          withOutput({ targetModel: 'MIDJOURNEY', renderStyle, lightingModel }),
        );
        expect(/--no [^\n]*shadow/.test(prompt), `${renderStyle} / ${lightingModel}`).toBe(
          lightingModel !== 'ISOMETRIC_TOP_LEFT',
        );
        // The ban itself is stated in the prompt body under every light.
        expect(prompt, `${renderStyle} / ${lightingModel}`).toContain('All shadows: cast, contact, drop');
      }
    }
  });

  it('keeps the background out of Midjourney’s negatives, whole or word by word', () => {
    // **Named for the one thing it asserts**, which is narrower than the rule it enforces. A previous
    // name here said the list was read "as one whole entry, as `--no` is documented to", which is the
    // reading the vendor's current pages no longer support; the name that replaced it claimed every
    // entry is safe read word by word, which the comment below denies in as many words and which
    // nothing here checks. What is actually asserted is that `shadow`, `gradient` and any entry
    // carrying `background` stay out — the unrecoverable case — plus that `cast shadow` survives as
    // one entry on every style that is not lit by a key light of its own.
    //
    // What this pins is the standing rule of the list rather than a reading of the flag. Midjourney's
    // Version chart marks Multi-Prompting unavailable under V8.1 and V8.2, which is the column
    // holding the pinned `--v 8.2`, so the read-whole inference — a `--no` entry is one multi-prompt
    // segment at -0.5, divided by `::` rather than by the space — runs through a mechanism the
    // vendor documents this version as not having. The only word-level reading current for V8.2 is
    // the moderation system's, and it reads every word independently. So each multi-word entry has
    // to be one the app is content to have decomposed, and `wrapForMidjourney` argues each of the
    // four. `cast shadow` is asserted here as a whole entry because the bare term it replaces is a
    // substring of it, which a check on the whole flag line would miss.
    //
    // Swept over every render style and every category, because the list is assembled from three
    // per-configuration sources — the style's surface terms and the frame gate either side of it —
    // and each of the rules below is a claim about the whole configuration space rather than about
    // the default one.
    const KEY_LIT: readonly RenderStyle[] = ['CEL_SHADED', 'RENDERED_3D', 'LOW_POLY_3D', 'CLAY_RENDER'];
    for (const category of SUBJECT_CATEGORIES) {
      for (const renderStyle of RENDER_STYLES) {
        const entries = negatedByMidjourney(renderStyle, category);
        const where = `${category} / ${renderStyle}`;

        expect(entries.includes('cast shadow'), where).toBe(!KEY_LIT.includes(renderStyle));
        expect(entries, where).not.toContain('shadow');
        expect(entries, where).not.toContain('gradient');
        // The standing rule of this list, which no configuration may reach around: the sheet is
        // built on a keyable background, and losing it is the one failure here that cannot be
        // recovered from. Matched as a substring of each entry rather than as a whole word, because
        // `backgrounds` and `gradient-background` carry the term as surely as the bare noun does.
        //
        // What keeps it out is the cost of the word-level reading, not a claim that the other
        // entries are safe decomposed — none of the four multi-word entries is. `blurred edges`
        // decomposes to a bare `edges` on the styles that assert a hard one, and that returns a
        // sheet softer than it was asked for, which can simply be generated again. This one returns
        // a sheet that cannot be keyed, which is the whole point of the sheet. Degraded is
        // survivable; useless is not.
        for (const entry of entries) {
          expect(entry, `${where} / ${entry}`).not.toMatch(/background/i);
        }
      }
    }
    // ICON's first sheet, a full-bleed icon sheet, is held to the same rule: it negates no shadow cast
    // inside a square, but never a bare `shadow`, a `gradient` or the background.
    for (const renderStyle of RENDER_STYLES) {
      const entries = negatedByMidjourney(renderStyle, 'ICON', 0);
      const where = `ICON icon sheet / ${renderStyle}`;
      expect(entries, where).not.toContain('shadow');
      expect(entries, where).not.toContain('gradient');
      for (const entry of entries) expect(entry, `${where} / ${entry}`).not.toMatch(/background/i);
    }
  });

  it('spends the anatomy negatives on the sheets that have limbs, and no others', () => {
    // `extra limbs, merged limbs` names a duplication failure only a limbed subject can have. It was
    // in both negative blocks on every category, including the ones whose components are floor
    // tiles, panel frames and effect frames.
    //
    // The four that keep it are named here rather than read back out of `LIMBS_ARE_COMPONENTS`,
    // because a test that derives its expectation from the record under test would pass whatever the
    // record said. Two are worth stating in as many words. VEHICLE's pools offer `Walker / Mech` and
    // `Articulated Walker Legs`, so a third leg is a failure that sheet really can have. PORTRAIT's
    // `Framing & Crop` reaches `Full Body Standing`, and even its shortest crop carries shoulders —
    // a half-body bust with three hands is the same duplication wearing a different subject.
    const LIMBED = ['CHARACTER', 'CREATURE', 'VEHICLE', 'PORTRAIT'];

    for (const targetModel of ['STABLE_DIFFUSION', 'QWEN_IMAGE'] as const) {
      for (const category of SUBJECT_CATEGORIES) {
        const prompt = generatePrompt(category, defaultSubjectFor(category), withOutput({ targetModel }));
        const where = `${targetModel} / ${category}`;

        if (LIMBED.includes(category)) {
          expect(prompt, where).toContain('extra limbs, merged limbs');
        } else {
          expect(prompt, where).not.toContain('extra limbs');
          expect(prompt, where).not.toContain('merged limbs');
        }
      }
    }
  });
});

/**
 * The wrapper against the *subject* of the prompt it wraps.
 *
 * The defect: all three channels that can state an assembly failure stated a **figure's** —
 * `(assembled character:1.3), (posed figure:1.3)` opening Stable Diffusion's block, `assembled
 * character, posed figure, complete figure` opening Qwen's, and `no assembled figure` closing Flux's
 * leading sentence — on every category. Every sheet has an assembled-whole failure and only two of
 * them have it in a figure's vocabulary, so on the other seven the highest-weighted term in the
 * block named something the sheet could not contain and the claim it exists to make went unmade.
 *
 * Walked over `SUBJECT_CATEGORIES` rather than sampled, because the category is the axis this
 * drifts on: a tenth category is a compile error in the record and would otherwise be a silent pass
 * here.
 */
describe('what a wrapper says about the assembled whole', () => {
  /** The three targets with a channel for it — two negative blocks, and Flux's leading prose. */
  const SAYS_IT = ['STABLE_DIFFUSION', 'QWEN_IMAGE', 'FLUX'] as const;
  const NEGATES = ['STABLE_DIFFUSION', 'QWEN_IMAGE'] as const;

  /** Every term and every clause any category can contribute — the pool a wrong category draws from. */
  const EVERY_TERM = [
    ...new Set(SUBJECT_CATEGORIES.flatMap((category) => CATEGORY_ASSEMBLY[category].negatives)),
  ];
  const EVERY_STATEMENT = [
    ...new Set(SUBJECT_CATEGORIES.map((category) => CATEGORY_ASSEMBLY[category].statement)),
  ];

  it.each(SUBJECT_CATEGORIES)('names %s’s own assembly failure and no other category’s', (category) => {
    const { negatives, statement } = CATEGORY_ASSEMBLY[category];
    // Shared entries are subtracted rather than assumed absent: OBJECT and VEHICLE both fail as a
    // `product shot`, and CHARACTER and CREATURE keep the figure pair and its clause between them.
    const foreignTerms = EVERY_TERM.filter((term) => !negatives.includes(term));
    const foreignStatements = EVERY_STATEMENT.filter((clause) => clause !== statement);
    const subject = defaultSubjectFor(category);

    for (const targetModel of NEGATES) {
      const wrapper = wrapperOnly(generatePrompt(category, subject, withOutput({ targetModel })));
      for (const term of negatives) expect(wrapper, `${targetModel} / ${category}`).toContain(term);
    }

    // Flux's is prose and leads the prompt, so its clause is checked where it actually lands —
    // closing the first sentence — rather than merely somewhere in the wrapper. `no text` drops out
    // on the one category whose components are lettering, which is the same conditional the two
    // negative blocks apply to their own `text` entries — so the expected sentence is built from
    // `LETTERING_IS_A_COMPONENT` rather than fixed, and asserts the *absence* on that category
    // rather than skipping it. Compiled on `sweptSheetOf`'s sheet, whose shadow clause is a cast one.
    const flux = generatePrompt(
      category,
      subject,
      withOutput({ targetModel: 'FLUX', sheetIndex: sweptSheetOf(category) }),
    );
    const lettering = LETTERING_IS_A_COMPONENT[category];
    expect(flux.startsWith('The sheet shows only disconnected individual components on a'), category).toBe(
      true,
    );
    expect(flux, category).toContain(
      lettering ? `no cast shadow and ${statement}.` : `no cast shadow, no text, and ${statement}.`,
    );

    // And nothing anywhere in any of the three says another category's failure. Both halves are
    // walked on all three targets, because the failure being guarded against is a wrapper reading a
    // record it was not handed the category for.
    for (const targetModel of SAYS_IT) {
      const wrapper = wrapperOnly(generatePrompt(category, subject, withOutput({ targetModel })));
      const where = `${targetModel} / ${category}`;
      for (const term of foreignTerms) expect(wrapper, `${where} / ${term}`).not.toContain(term);
      for (const clause of foreignStatements) expect(wrapper, `${where} / ${clause}`).not.toContain(clause);
    }
  });

  it('weights the terms for Stable Diffusion and states them flat for Qwen', () => {
    // The one thing about these two blocks that is the *channel's* rather than the sheet's, and the
    // reason the record holds bare terms. `(term:1.3)` is an Automatic1111/compel convention those
    // front-ends parse before the model sees it; Qwen documents `negative_prompt` as taking a
    // description, so a weight would arrive there as literal punctuation.
    for (const category of SUBJECT_CATEGORIES) {
      const subject = defaultSubjectFor(category);
      const sd = generatePrompt(category, subject, withOutput({ targetModel: 'STABLE_DIFFUSION' }));
      const qwen = generatePrompt(category, subject, withOutput({ targetModel: 'QWEN_IMAGE' }));

      for (const term of CATEGORY_ASSEMBLY[category].negatives) {
        expect(sd, `${category} / ${term}`).toContain(`(${term}:1.3)`);
        expect(qwen, `${category} / ${term}`).not.toContain(`(${term}:`);
      }
      // Every weighted term in the block is an assembly term, which is what stops the run growing
      // to swallow the shadow and surface terms below it.
      expect(
        [...sd.matchAll(/\(([^():]+):1\.3\)/g)].map((match) => match[1]),
        category,
      ).toEqual([...CATEGORY_ASSEMBLY[category].negatives]);
    }
  });

  it('has each target’s description name the list its wrapper appends', () => {
    // Stable Diffusion's said the weight went to an assembled figure and to shadows, and Midjourney's
    // listed every flag but `--no` (issue #404).
    const describes = (id: TargetModelId): string =>
      TARGET_MODELS.find((model) => model.id === id)?.description ?? '';
    const [weighted, plain = ''] = describes('STABLE_DIFFUSION').split(', and lists ');
    const terms = SUBJECT_CATEGORIES.flatMap((category) => CATEGORY_ASSEMBLY[category].negatives);
    const examples = /such as an? (.+) or an? (.+)$/.exec(weighted ?? '')?.slice(1) ?? [];

    expect(examples).toHaveLength(2);
    for (const example of examples) expect(terms).toContain(example);
    expect(weighted).not.toContain('shadow');
    expect(plain).toMatch(/^shadows .*at normal weight/);

    const midjourney = generatePrompt('CHARACTER', SUBJECT, withOutput({ targetModel: 'MIDJOURNEY' }));
    expect(midjourney).toContain(' --no ');
    expect(describes('MIDJOURNEY')).toContain('--no list');
  });

  it('keeps the figure vocabulary on the two categories that have a figure', () => {
    // The claim the whole record is for, stated in the words that shipped rather than read back out
    // of the record under test — which would pass whatever the record said. Both directions, because
    // a change that dropped the terms for everyone would satisfy a one-sided check, and CHARACTER
    // and CREATURE were never the two that needed fixing.
    const FIGURE = ['assembled character', 'posed figure', 'assembled figure'];
    const FIGURED = ['CHARACTER', 'CREATURE'];

    for (const category of SUBJECT_CATEGORIES) {
      for (const targetModel of SAYS_IT) {
        const wrapper = wrapperOnly(
          generatePrompt(category, defaultSubjectFor(category), withOutput({ targetModel })),
        );
        const where = `${targetModel} / ${category}`;
        const said = FIGURE.filter((term) => wrapper.includes(term));

        // Each target carries part of the vocabulary rather than all of it — Flux's clause says
        // "assembled figure" where the two negative blocks say the other pair — so the positive half
        // asserts that some of it survives on the two that own it.
        if (FIGURED.includes(category)) expect(said, where).not.toEqual([]);
        else expect(said, where).toEqual([]);
      }
    }
  });
});

/**
 * The negative channels' half of the same contradiction, which is wider than the prompt body's.
 *
 * `text`, `labels` and `captions` are things to avoid on twelve categories and the subject itself on
 * the thirteenth, and a negative channel names a thing rather than a placement — the limit
 * `FRAME_IS_A_COMPONENT` was introduced for, arriving at four wrappers instead of one. Flux carries
 * `no text` in its leading sentence, which is the strongest position in the prompt on either tier —
 * by the 512-token ceiling on the weights, and by Black Forest Labs' word-order guidance on the
 * hosted one — so on a glyph set it would spend that position negating the sheet.
 *
 * **The two terms that stay are what makes this a boundary rather than a hole.** A watermark and a
 * signature are not characters of a font, so no reading of the exemption reaches them, and a signed
 * sheet is as spoilt as any other. They are asserted present on every category, in both blocks that
 * carry them, alongside the terms that drop.
 */
describe('what a wrapper says about text', () => {
  /** The three terms that name the subject of a glyph set, and where each is carried. */
  const DROPS = [
    { targetModel: 'STABLE_DIFFUSION', terms: ['text', 'labels'] },
    { targetModel: 'QWEN_IMAGE', terms: ['text', 'labels', 'captions'] },
  ] as const;

  /** The two that are annotation whatever the sheet draws, in the blocks that already carried them. */
  const KEEPS = ['watermark', 'signature'] as const;

  it.each(SUBJECT_CATEGORIES)('drops the subject-naming terms for %s only where they are it', (category) => {
    const subject = defaultSubjectFor(category);
    const lettering = LETTERING_IS_A_COMPONENT[category];

    for (const { targetModel, terms } of DROPS) {
      // Split on the comma the way both blocks join them, so `cast shadow` cannot satisfy a check
      // written for `shadow` — the reason `negatedByMidjourney` above does the same.
      const block = wrapperOnly(generatePrompt(category, subject, withOutput({ targetModel })))
        .split(/[,\n]/)
        .map((entry) =>
          entry
            .replace(/^(?:Negative prompt|negative_prompt):/, '')
            .trim()
            .replace(/\.$/, ''),
        );
      const where = `${targetModel} / ${category}`;

      for (const term of terms) expect(block.includes(term), `${where} / ${term}`).toBe(!lettering);
      for (const term of KEEPS) expect(block, `${where} / ${term}`).toContain(term);
    }

    // Midjourney's flag is the same claim through `--no`, parsed by the helper this file already has.
    const flagged = negatedByMidjourney('PIXEL_ART', category);
    for (const term of ['text', 'labels']) {
      expect(flagged.includes(term), `MIDJOURNEY / ${category} / ${term}`).toBe(!lettering);
    }

    // And Flux, whose claim is prose in the leading sentence rather than a term in a list, on the sheet
    // whose shadow clause is a cast one.
    const flux = generatePrompt(
      category,
      subject,
      withOutput({ targetModel: 'FLUX', sheetIndex: sweptSheetOf(category) }),
    );
    expect(flux.includes('no cast shadow, no text,'), `FLUX / ${category}`).toBe(!lettering);
  });
});

/**
 * Flux's leading sentences against section 4's guard (issue #408). They called every sheet “only
 * disconnected individual parts”, on the one tier that never reaches the guard saying otherwise.
 */
describe('what Flux says the components are', () => {
  /** The class each default sheet's guard opens with, written out so an emptied claim fails here. */
  const CLASSES: Readonly<Partial<Record<SubjectCategory, string>>> = {
    CHARACTER: 'character anatomy',
    VEHICLE: 'this one vehicle, drawn whole',
    OBJECT: 'this one object, drawn whole',
    EFFECT: 'one frame of this one effect’s sequence',
    PORTRAIT: 'one expression of this one person’s portrait',
    TERRAIN: 'a ground tile',
    FONT: 'one character of this one font',
  };
  const lead = (prompt: string): string => prompt.slice(0, prompt.indexOf(SPECIFICATION));

  it.each(SUBJECT_CATEGORIES)('names %s’s own class, as the guard does, and never “parts”', (category) => {
    for (const targetModel of ['FLUX', 'FLUX_API'] as const) {
      const prompt = generatePrompt(category, defaultSubjectFor(category), withOutput({ targetModel }));
      const claim = /Every component is (.+?)\. Each one is drawn /.exec(lead(prompt))?.[1];

      expect(claim, targetModel).toBeDefined();
      expect(claim, targetModel).toContain(CLASSES[category] ?? '');
      expect(prompt, targetModel).toContain(`Every entry below is ${claim ?? ''}`);
      expect(lead(prompt), targetModel).not.toContain('individual parts');
    }
  });

  it('makes the exemption the guard makes for the pieces the subject named', () => {
    const subject = { ...defaultSubjectFor('CREATURE'), additional_anatomy: 'Sensor Vane ×2' };
    const prompt = generatePrompt('CREATURE', subject, withOutput({ targetModel: 'FLUX' }));

    expect(lead(prompt)).toMatch(/Every component is creature anatomy, apart from the pieces named under /);
  });

  it('stays inside the ceiling the open weights stop at, with the style in it', () => {
    for (const category of SUBJECT_CATEGORIES) {
      const prompt = generatePrompt(
        category,
        { ...defaultSubjectFor(category), additional_anatomy: 'Sensor Vane ×2' },
        withOutput({ targetModel: 'FLUX' }),
      );
      expect(estimateTokens(lead(prompt)), category).toBeLessThan(128);
    }
  });
});

/**
 * The setting terms against the sheets whose components are the setting (issue #407). The expected
 * categories are written out rather than read from `SETTING_COMPONENTS`, so a wrong record fails here.
 */
describe('what a negative block says about the setting', () => {
  const BACKDROP = ['gradient background', 'scene background'];
  const TERMS = {
    QWEN_IMAGE: { backdrop: BACKDROP, ground: ['ground plane'], crop: ['cropped components'] },
    STABLE_DIFFUSION: { backdrop: BACKDROP, ground: [], crop: ['cropped'] },
  } as const;
  const DRAWN_BY: Readonly<Record<'backdrop' | 'ground' | 'crop', readonly SubjectCategory[]>> = {
    backdrop: ['BACKGROUND'],
    ground: ['BUILDING', 'TERRAIN', 'BACKGROUND'],
    crop: ['PORTRAIT'],
  };

  it.each(SUBJECT_CATEGORIES)(
    'negates no part of the setting that %s draws, and every other part',
    (category) => {
      for (const targetModel of ['QWEN_IMAGE', 'STABLE_DIFFUSION'] as const) {
        const prompt = generatePrompt(
          category,
          defaultSubjectFor(category),
          withOutput({ targetModel, sheetIndex: sweptSheetOf(category) }),
        );
        const block = /^(?:Negative prompt|negative_prompt): (.+)$/m.exec(prompt)?.[1] ?? '';
        const entries = block.replace(/\.$/, '').split(', ');

        for (const part of ['backdrop', 'ground', 'crop'] as const) {
          for (const term of TERMS[targetModel][part]) {
            expect(entries.includes(term), `${targetModel} / ${category} / ${term}`).toBe(
              !DRAWN_BY[part].includes(category),
            );
          }
        }
      }
    },
  );
});

describe('what a wrapper says about a shadow on a full-bleed square', () => {
  /**
   * A full-bleed icon square asks for the contact shadow its subject casts on the backdrop inside it
   * (audit finding P12), so no wrapper may negate a shadow cast there; a shadow outside the square, on
   * the gutters, stays negated wherever a channel names it. An isolated mark and a character carry no
   * backdrop of their own, and keep every shadow term they had.
   */
  const ICON_SUBJECT = defaultSubjectFor('ICON');
  const iconSheet = (look: IconLook, targetModel: TargetModelId): string =>
    generatePrompt(
      'ICON',
      { ...ICON_SUBJECT, icons: { look, colourMode: 'FULL_COLOUR', picks: ICON_SUBJECT.icons?.picks ?? [] } },
      withOutput({ targetModel, directionalMode: 'SINGLE_DIRECTION_POSE_LIBRARY', sheetIndex: 0 }),
    );
  const characterSheet = (targetModel: TargetModelId): string =>
    generatePrompt('CHARACTER', defaultSubjectFor('CHARACTER'), withOutput({ targetModel }));

  /** A negative block's or `--no` flag's entries, split on the comma so `cast shadow` stays one entry. */
  function negativesOf(prompt: string): readonly string[] {
    const line = /^(?:Negative prompt: |negative_prompt: |--ar .*? --no )(.+)$/m.exec(prompt)?.[1];
    if (line === undefined) throw new Error('the wrapper should carry a negative channel.');
    return line.replace(/\.$/, '').split(', ');
  }

  const CAST_INSIDE = {
    QWEN_IMAGE: ['cast shadow', 'contact shadow'],
    STABLE_DIFFUSION: ['floor shadow'],
    MIDJOURNEY: ['cast shadow'],
  } as const;
  const CAST_OUTSIDE = {
    QWEN_IMAGE: ['drop shadow'],
    STABLE_DIFFUSION: ['drop shadow'],
    MIDJOURNEY: [],
  } as const;

  it.each(Object.keys(CAST_INSIDE) as (keyof typeof CAST_INSIDE)[])(
    'has %s negate no shadow cast inside a full-bleed square, and keep the one outside it',
    (targetModel) => {
      const fullBleed = negativesOf(iconSheet('FULL_BLEED_TILE', targetModel));
      for (const term of CAST_INSIDE[targetModel]) expect(fullBleed).not.toContain(term);
      for (const term of CAST_OUTSIDE[targetModel]) expect(fullBleed).toContain(term);

      for (const [where, prompt] of [
        ['isolated mark', iconSheet('ISOLATED_MARK', targetModel)],
        ['character', characterSheet(targetModel)],
      ] as const) {
        const entries = negativesOf(prompt);
        for (const term of [...CAST_INSIDE[targetModel], ...CAST_OUTSIDE[targetModel]]) {
          expect(entries, `${where} / ${term}`).toContain(term);
        }
      }
    },
  );

  it('has Flux forbid a drop shadow rather than a cast one on a full-bleed square', () => {
    const fullBleed = iconSheet('FULL_BLEED_TILE', 'FLUX');
    expect(fullBleed).toContain('with no drop shadow, no text, and');
    expect(fullBleed).not.toContain('no cast shadow');
    expect(iconSheet('ISOLATED_MARK', 'FLUX')).toContain('with no cast shadow, no text, and');
    expect(characterSheet('FLUX_API')).toContain('with no cast shadow, no text, and');
  });
});

/**
 * Midjourney's `--no` on an icon series (audit finding T2): the frame decision is the sheet's, and the
 * category's assembled whole is negated as it is in the two negative blocks.
 */
describe('Midjourney on an icon series', () => {
  function negatedOn(subject: SubjectDefinition, sheetName: RegExp): readonly string[] {
    const series = sheetSeriesFor('ICON', subject, 'SINGLE_DIRECTION_POSE_LIBRARY', 'SINGLE_FRONT');
    const sheetIndex = series.findIndex((plan) => sheetName.test(plan.name));
    if (sheetIndex === -1) throw new Error(`the series should hold a sheet named ${String(sheetName)}.`);
    const prompt = generatePrompt('ICON', subject, withOutput({ targetModel: 'MIDJOURNEY', sheetIndex }));
    return /--no ([^\n]+)/.exec(prompt)?.[1]?.split(', ') ?? [];
  }
  const STARTER = defaultSubjectFor('ICON');
  // Two potions, whose looks name no frame — the starter roster's character icon sits in a gilded one.
  const ICONS = {
    ...STARTER,
    icons: { ...STARTER.icons!, picks: cataloguePicks(['heal-minor', 'heal-major']) },
  };

  it('negates a frame and a border on an icon sheet, and keeps both on the overlay sheet', () => {
    expect(negatedOn(ICONS, /^Icons /)).toEqual(expect.arrayContaining(['frame', 'border']));
    expect(negatedOn(STARTER, /^Icons /)).not.toContain('frame');
    expect(negatedOn(ICONS, /^Overlay/)).not.toContain('frame');
    expect(negatedOn(ICONS, /^Overlay/)).not.toContain('border');
  });

  it('keeps a frame and a border on an icon sheet whose own entry draws one', () => {
    const subject = { ...STARTER, icons: { ...STARTER.icons!, picks: cataloguePicks(['pin-quest-area']) } };
    // The entry's own look names the border, in the inventory, rather than the exclusions' “frame, border”.
    const prompt = generatePrompt('ICON', subject, withOutput({ targetModel: 'GENERIC', sheetIndex: 0 }));
    expect(sectionOf(prompt, 'COMPONENT INVENTORY')).toMatch(/dotted border/);
    expect(negatedOn(subject, /^Icon /)).not.toContain('border');
    expect(negatedOn(subject, /^Icon /)).not.toContain('frame');
  });

  it('opens with the category’s assembled whole on every sheet', () => {
    for (const sheet of [/^Icons /, /^Overlay/]) {
      expect(negatedOn(ICONS, sheet).slice(0, 2)).toEqual(['menu screen', 'game screenshot']);
    }
  });
});

/** What Seedream may drop and what it may not, on an icon set (audit finding T4). */
describe('Seedream’s keep list', () => {
  it('names the inventory, and no direction on a sheet that states none', () => {
    const prompt = generatePrompt('ICON', defaultSubjectFor('ICON'), withOutput({ targetModel: 'SEEDREAM' }));
    expect(prompt).toContain('never the component count,\nthe inventory in section 4 or the background.');
    expect(prompt).not.toContain('stated direction');
  });
});

/** What the budget notice measures on a target whose wrapper writes a block for a field of its own (T4). */
describe('the prompt field a budget is measured on', () => {
  it.each(['QWEN_IMAGE', 'STABLE_DIFFUSION'] as const)('leaves %s’s negative block out', (targetModel) => {
    const prompt = generatePrompt('ICON', defaultSubjectFor('ICON'), withOutput({ targetModel }));
    const field = promptFieldText(prompt, targetModel);
    expect(field.length).toBeLessThan(prompt.length);
    expect(field).toContain('Generate the sheet now.');
    expect(field).not.toMatch(/negative_prompt:|Negative prompt:/);
    expect(readPromptBudget(prompt, targetModel)?.used).toBe(estimateTokens(field));
  });

  it('measures every other target on the whole prompt', () => {
    const prompt = generatePrompt(
      'ICON',
      defaultSubjectFor('ICON'),
      withOutput({ targetModel: 'GPT_IMAGE' }),
    );
    expect(promptFieldText(prompt, 'GPT_IMAGE')).toBe(prompt);
  });
});
