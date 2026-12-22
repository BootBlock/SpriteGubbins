import {
  BACKGROUND_KEY_TEXT,
  CATEGORY_ASSEMBLY,
  FRAME_IS_A_COMPONENT,
  LETTERING_IS_A_COMPONENT,
  LIGHTING_HAS_KEY,
  RENDER_STYLE_SURFACE,
} from '../../constants/promptText/index.ts';
import type { OutputConfig } from '../../types/output.ts';
import type { SubjectCategory, SubjectDefinition } from '../../types/subject.ts';
import { componentTally } from '../componentTally.ts';
import { inventoryItems } from '../inventoryItems.ts';
import { midjourneyFlags } from '../modelWrapperText/index.ts';
import type { SheetFacts } from '../promptFacts.ts';
import { briefCamera } from './briefCamera.ts';
import { briefComponents } from './briefComponents.ts';
import { BRIEF_DETAILS } from './briefDetail.ts';
import type { BriefDetail } from './briefDetail.ts';
import { sentences } from '../sentences.ts';
import { briefRules } from './briefRules.ts';
import { briefSizing } from './briefSizing.ts';
import { briefStyle } from './briefStyle.ts';
import { briefSubject } from './briefSubject.ts';
import { readerExclusions } from './readerExclusions.ts';

/**
 * The studio's state as a Midjourney prompt: a description of the sheet, and then the flags.
 *
 * V9 reads 4,096 characters and shortens and rewords what is longer, and the specification every other
 * target is handed runs to between three and seven times that. Handing it over would leave Midjourney
 * to choose what is lost, so the brief states the same resolved facts at a length that arrives whole.
 * It describes the picture and gives no instructions, which is the vendor's own advice.
 * “In V9 this limit was increased to 4,096 characters.”
 * “Focus on describing your desired image rather than giving instructions on how to create it.”
 * https://docs.midjourney.com/hc/en-us/articles/32023408776205-Prompt-Basics
 *
 * **Every component is always listed, and the count is always exact.** Where the brief is longer than
 * `limit` it is written again at the next of `BRIEF_DETAILS`. The reader's own words are never cut, so
 * a brief of long fields can still be over at the shortest: it is returned at that length, and the
 * studio's budget notice says so. The flags count towards the limit, because the vendor does not say
 * whether they do.
 */
export function midjourneyBrief(
  category: SubjectCategory,
  subject: SubjectDefinition,
  output: OutputConfig,
  facts: SheetFacts,
  limit: number,
): string {
  let prompt = '';
  for (const detail of BRIEF_DETAILS) {
    prompt = briefAt(category, subject, output, facts, detail);
    if (prompt.length <= limit) break;
  }
  return prompt;
}

function briefAt(
  category: SubjectCategory,
  subject: SubjectDefinition,
  output: OutputConfig,
  facts: SheetFacts,
  { components, lean }: BriefDetail,
): string {
  const { plan, styleSettings, validationPass } = facts;
  const lock = output.identityLock.trim();
  const body = [
    opening(category, output, facts),
    briefSubject(category, subject, facts),
    `The ${componentTally(facts.componentCount)}, from left to right and then from top to bottom:\n${briefComponents(inventoryItems(facts), components).join('\n')}`,
    sentences(briefCamera(facts, lean)),
    sentences([...briefStyle(category, output, facts, lean), ...briefSizing(output, facts)]),
    sentences(briefRules(category, output, facts, lean)),
    lock === '' ? '' : `It matches an earlier sheet of the same subject: ${lock}`,
  ].filter((paragraph) => paragraph !== '');

  const frameIsAComponent = FRAME_IS_A_COMPONENT[category] || plan.frames === 'DRAWN';
  const letteringIsAComponent = LETTERING_IS_A_COMPONENT[category];
  // A shadow is on the sheet where a key light puts one on every form, and where a full-bleed square's
  // subject casts one on its own backdrop. A validation pass casts none there.
  const shadowIsDrawn =
    (plan.backdrop === 'OWN_SQUARE' && validationPass === null) ||
    (styleSettings.lighting !== null && LIGHTING_HAS_KEY[styleSettings.lighting]);
  const { negatives, stated } = readerExclusions(subject.exclusions, body.join('\n'), [
    'background',
    ...(shadowIsDrawn ? ['shadow'] : []),
    ...(frameIsAComponent ? ['frame', 'border'] : []),
    ...(letteringIsAComponent ? ['text', 'label', 'letter', 'lettering', 'numeral', 'character'] : []),
  ]);
  const flags = midjourneyFlags({
    aspectRatio: facts.aspectRatio,
    assembly: CATEGORY_ASSEMBLY[category],
    surface: RENDER_STYLE_SURFACE[output.renderStyle],
    frameIsAComponent,
    letteringIsAComponent,
    shadowIsDrawn,
    readerNegatives: negatives,
  });
  return [
    ...body,
    ...(stated.length === 0 ? [] : [sentences([`Absent from the whole sheet: ${stated.join('; ')}`])]),
    flags,
  ].join('\n\n');
}

/** What the picture is, its exact count and the colour behind it: what the vendor has a prompt lead with. */
function opening(
  category: SubjectCategory,
  { renderStyle }: OutputConfig,
  { componentCount, backgroundKey }: SheetFacts,
): string {
  const seated =
    componentCount === 1
      ? 'centred in the image'
      : 'each drawn once and standing apart from the others in even rows';
  return sentences([
    `A sprite sheet of game assets, category ${category.toLowerCase()}, drawn ${RENDER_STYLE_SURFACE[renderStyle].statement}: exactly ${componentTally(componentCount)}, ${seated}`,
    `The background is ${BACKGROUND_KEY_TEXT[backgroundKey]}, one even colour from edge to edge that shows in every gap and on no component`,
  ]);
}
