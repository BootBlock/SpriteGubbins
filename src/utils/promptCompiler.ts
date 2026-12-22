import { allowsPartialAlpha } from './allowsPartialAlpha.ts';
import { PROMPT_TEMPLATE } from '../constants/promptTemplate.ts';
import {
  CATEGORY_ASSEMBLY,
  componentClaim,
  LETTERING_IS_A_COMPONENT,
  LIMBS_ARE_COMPONENTS,
  RENDER_STYLE_SURFACE,
  SETTING_COMPONENTS,
  BACKGROUND_KEY_TEXT,
} from '../constants/promptText/index.ts';
import type { OutputConfig } from '../types/output.ts';
import type { SubjectCategory, SubjectDefinition } from '../types/subject.ts';
import { midjourneyBrief } from './midjourneyBrief/midjourneyBrief.ts';
import { ideogramCaption } from './ideogramCaption/ideogramCaption.ts';
import { wrapForModel } from './modelWrappers.ts';
import { promptConditions } from './promptConditions.ts';
import { statesTileShare } from '../constants/promptText/statesTileShare.ts';
import { sheetFacts } from './promptFacts.ts';
import { promptBudgetFigureFor } from './targetCapabilities.ts';
import { promptValues } from './promptValues.ts';
import { takesBrief } from './takesBrief.ts';
import { takesCaption } from './takesCaption.ts';
import { holdTypedText, releaseTypedText } from './typedText.ts';
import {
  applyConditionals,
  applyNumbering,
  applyOptionals,
  applySectionNumbers,
  assertBlocksResolved,
  isSet,
  resolveCitations,
  sectionNumbers,
  substitute,
} from './templateEngine.ts';

/**
 * Compile the studio's state into the prompt the user copies.
 *
 * A pure function of its three arguments: the same state always produces the same text, which is
 * what lets the preview derive it during render (with `useMemo`) instead of mirroring it into state
 * through an effect — the anti-pattern the specification bans first.
 *
 * **A cleared field omits its line entirely.** v1 emitted `` Species / Archetype: `DEFINED` `` on the
 * reasoning that an empty backtick pair looks like an authoring mistake. That weighed two options
 * and missed the third: `DEFINED` is a *content-shaped token in the highest-weighted section of the
 * prompt*, and a generator reading it either ignores the line or treats "DEFINED" as a descriptor to
 * satisfy. Absence says "you decide" precisely, costs no tokens, and cannot be misread — and the
 * template states that rule outright, so absence is unambiguous rather than merely silent.
 */
export function generatePrompt(
  category: SubjectCategory,
  typedSubject: SubjectDefinition,
  typedOutput: OutputConfig,
): string {
  // Everything the reader typed, held clear of the markers every phase below reads — see `typedText.ts`.
  const subject = holdTypedText(typedSubject);
  const output = holdTypedText(typedOutput);

  // What this configuration is a sheet of, resolved once — see `promptFacts.ts` for why almost
  // nothing below reads a stored field directly.
  const facts = sheetFacts(category, subject, output);

  // Midjourney reads 4,096 characters, and the specification is several times that, so it is written
  // a brief from the same facts and no template: see `midjourneyBrief.ts`.
  if (takesBrief(output.targetModel)) {
    const limit = promptBudgetFigureFor(output.targetModel)?.limit ?? Number.POSITIVE_INFINITY;
    return releaseTypedText(midjourneyBrief(category, subject, output, facts, limit));
  }

  // Ideogram takes a caption rather than the specification, so none of the template below applies. The
  // JSON is already written when the brackets are released, and a bracket needs no escape in a string.
  if (takesCaption(output.targetModel)) {
    const ceiling = promptBudgetFigureFor(output.targetModel);
    // The caption is cut by characters, so a target that takes one states its ceiling in them.
    if (ceiling?.unit !== 'characters') {
      throw new Error('A target that takes a caption declares no ceiling in characters.');
    }
    return releaseTypedText(ideogramCaption(category, subject, output, facts, ceiling.limit));
  }

  // Which of the template's blocks survive, which is what the numbering and every citation are
  // then resolved against.
  const config = promptConditions(category, output, facts);

  // The conditioned template, and the number each of its surviving headings lands on. Three sets of
  // citations resolve against that one answer — the prompt body's own, which `applySectionNumbers`
  // reads below; the app-authored values, through `cite`; and the model wrappers, which cite
  // sections in text added after the markers are gone. Any of them deriving its own is how a section
  // added anywhere moves one set and leaves the others behind.
  const conditioned = applyConditionals(PROMPT_TEMPLATE, config);
  const numbers = sectionNumbers(conditioned);
  const cite = (text: string): string => resolveCitations(numbers, text);

  // Every token the template substitutes, cited over on the app's own half and never on the
  // reader's — see `promptValues.ts`, which is where that boundary lives.
  const values = promptValues(category, subject, output, facts, cite);

  // Blocks, then sections, then optionals, then numbering, then substitution — see
  // `templateEngine.ts` for why that order. The first of those ran above, because the values had to
  // be cited against the headings it leaves standing; what follows is the rest of it. Sections are
  // numbered from those same survivors, which is what closes the gap the rig section used to leave
  // behind it. The marker check sits *before* substitution: afterwards the text carries whatever the
  // user typed, and a subject named `Robot [IF:X] guard` is an odd name rather than a broken template.
  const sections = applySectionNumbers(conditioned, numbers);
  const resolved = applyNumbering(applyOptionals(sections, values));
  assertBlocksResolved(resolved);
  const prompt = substitute(resolved, values);

  const wrapped = wrapForModel(prompt, output.targetModel, {
    backgroundKeyDescription: BACKGROUND_KEY_TEXT[facts.backgroundKey],
    letteringIsAComponent: LETTERING_IS_A_COMPONENT[category],
    surface: RENDER_STYLE_SURFACE[output.renderStyle],
    limbsAreComponents: LIMBS_ARE_COMPONENTS[category],
    assembly: CATEGORY_ASSEMBLY[category],
    setting: SETTING_COMPONENTS[category],
    everyComponent: componentClaim(facts.plan, facts.listedAdditions),
    componentCount: facts.componentCount,
    // The same answers `promptConditions` gave the template's own gates, so a wrapper can never
    // name a block the prompt it wraps does not carry.
    nativeGrid: facts.sizing.nativeScale !== null,
    palette: facts.palette !== null,
    rigGeometry: facts.rig !== null,
    oneSidedFeatures: config.ONE_SIDED_FEATURES === 'yes',
    orientation: facts.plan.orientation,
    ownBackdrop: config.OWN_BACKDROP === 'yes',
    // The optional lines Sol's hand-off protects, read off the values their optionals emit from, so a
    // wrapper never names a line the prompt does not carry (audit finding T3).
    colours: isSet(values.PRIMARY_COLOURS) || isSet(values.ACCENT_COLOURS),
    targetSize: isSet(values.SPRITE_TARGET_SIZE),
    displaySize: isSet(values.DISPLAY_REDUCTION),
    tileShare: statesTileShare(facts.plan.fit, facts.plan.cellGrid),
    // The resolved key, which is never `TRANSPARENT` on a target that documents no alpha.
    transparent: facts.backgroundKey === 'TRANSPARENT',
    partialAlpha: allowsPartialAlpha(facts, RENDER_STYLE_SURFACE[output.renderStyle]),
    // The headings' own numbers, from the same walk that resolved the prompt body's citations — so a
    // wrapper naming a section cannot come to name a different one than the prose does.
    sectionNumbers: numbers,
  });
  return releaseTypedText(wrapped);
}
