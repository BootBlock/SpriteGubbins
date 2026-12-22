import { isPlanView, LETTERING_IS_A_COMPONENT } from '../../constants/promptText/index.ts';
import type { CaptionElement, IdeogramCaption } from '../../types/ideogramCaption.ts';
import type { OutputConfig } from '../../types/output.ts';
import type { SubjectCategory, SubjectDefinition } from '../../types/subject.ts';
import { componentTally } from '../componentTally.ts';
import { inventoryItems } from '../inventoryItems.ts';
import type { SheetFacts } from '../promptFacts.ts';
import { captionBackground } from './captionBackground.ts';
import { captionComponents } from './captionComponents.ts';
import { captionElements } from './captionElements.ts';
import type { CaptionElementSources } from './captionElements.ts';
import type { CaptionGrid } from './captionGrid.ts';
import { captionLayout } from './captionLayout.ts';
import { sentences } from './captionProse.ts';
import { captionStyle } from './captionStyle.ts';
import { captionSubject } from './captionSubject.ts';

/**
 * The sheet as an Ideogram structured caption, ready to paste whole.
 *
 * Ideogram 4.0 was trained on captions of this shape, and 4.6 takes at most 10,000 characters of
 * prompt, which the full specification passes. The caption is built from the same
 * resolved facts as that specification, so the two state one sheet.
 *
 * **Every component is always present.** Where the caption is longer than `limit`, the detail each
 * element adds after its name is cut, every element to the same length and to the longest length that
 * fits. With no detail left a caption can still be too long, because the reader's own fields have no
 * bound. It is returned at that length, and the studio's budget notice says so.
 */
export function ideogramCaption(
  category: SubjectCategory,
  subject: SubjectDefinition,
  output: OutputConfig,
  facts: SheetFacts,
  limit: number,
): string {
  const { grid, boxes } = captionLayout(facts);
  const items = inventoryItems(facts);
  const components = captionComponents(items, isPlanView(facts.cameraElevation));
  const sources: CaptionElementSources = {
    components,
    boxes,
    items,
    rig: facts.rig,
    lettering: LETTERING_IS_A_COMPONENT[category],
  };
  const frame = {
    high_level_description: overview(category, subject, output, facts, grid),
    style_description: captionStyle(category, output, facts),
    background: captionBackground(category, subject.exclusions, output, facts),
  };
  const written = (detailLength: number) => serialised(frame, captionElements(sources, detailLength));

  // The longest detail that fits, by bisection: the caption's length never falls as the detail grows.
  let fits = 0;
  let over = Math.max(0, ...components.map(({ detail }) => detail.length)) + 1;
  if (written(over).length <= limit) return written(over);
  while (over - fits > 1) {
    const middle = Math.floor((fits + over) / 2);
    if (written(middle).length <= limit) fits = middle;
    else over = middle;
  }
  return written(fits);
}

/** The caption's one-line summary: the sheet, its exact count and its grid, and then its subject. */
function overview(
  category: SubjectCategory,
  subject: SubjectDefinition,
  { identityLock }: OutputConfig,
  facts: SheetFacts,
  { columns, rows }: CaptionGrid,
): string {
  const seated =
    columns * rows === 1
      ? 'centred in the image'
      : `in a grid of ${String(columns)} ${columns === 1 ? 'column' : 'columns'} and ${String(rows)} ${rows === 1 ? 'row' : 'rows'}, filled from left to right and then from top to bottom`;
  return sentences([
    `A sprite sheet of game assets, category ${category.toLowerCase()}: exactly ${componentTally(facts.componentCount)}, each drawn once and apart from the others, ${seated}`,
    captionSubject(category, subject, facts),
    identityLock.trim() === '' ? '' : `Match the earlier sheet exactly: ${identityLock.trim()}`,
  ]);
}

/**
 * The caption as JSON, one element to a line.
 *
 * Each key and each value is serialised by `JSON.stringify`, so whatever the reader typed is escaped
 * and no quotation mark is written by hand. The line breaks stand only between elements. They cost one
 * character for each and let a reader find a component in the preview.
 */
function serialised(
  {
    background,
    ...rest
  }: Omit<IdeogramCaption, 'compositional_deconstruction'> & { readonly background: string },
  elements: readonly CaptionElement[],
): string {
  const opening = JSON.stringify(rest).slice(0, -1);
  const listed = elements.map((element) => JSON.stringify(element)).join(',\n');
  const [deconstruction, backgroundKey, elementsKey] = [
    'compositional_deconstruction',
    'background',
    'elements',
  ].map((key) => JSON.stringify(key));
  return `${opening},\n${deconstruction}:{${backgroundKey}:${JSON.stringify(background)},${elementsKey}:[\n${listed}\n]}}`;
}
