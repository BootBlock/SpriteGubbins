import { citeSection } from '../templateEngine.ts';
import type { SectionNumbers } from '../templateEngine.ts';

/** What this sheet lets the wrapper say about its alpha channel. */
interface GeminiAlpha {
  /** Whether the sheet's key is `TRANSPARENT`, which only Nano Banana 3 is offered. */
  readonly transparent: boolean;
  /** Whether each component is a square painted edge to edge, which has no gap inside it to keep empty. */
  readonly fullBleed: boolean;
  /** Whether a component may be partly transparent, from `allowsPartialAlpha`. */
  readonly partialAlpha: boolean;
}

/**
 * The Gemini image models, which read the specification and draw interim images before they answer.
 *
 * **The opening states an order of work, which the specification does not.** Google's best practices for
 * the whole line say "Use Step-by-Step Instructions" — "For complex scenes with many elements, break your
 * prompt into steps" — and "Provide Context and Intent". The specification says what the sheet holds and
 * how it is checked, in sections a reader could take in any order. The steps point at those sections
 * rather than repeat them, so the wrapper cannot come to disagree with the body.
 *
 * **It asks for an image in its first words.** These models answer in text and image, and the Cloud guide
 * says to "explicitly ask for an image" so that "the model doesn't reply with text only". A
 * specification of this length, which asks for no image until its last line, is where that could happen.
 *
 * **The first step plans the grid and never asks for one to be drawn**, because the contract section
 * forbids grid lines. It counts drawings rather than components, because a component listed in several
 * directions is one component drawn once per direction.
 *
 * **The alpha sentences appear only on a transparent sheet.** Google advise a prompt to "describe only
 * the subject and omit background descriptions" or to write "isolated on a transparent background", and
 * to "Describe partial alpha for glass, smoke, and soft shadows", naming both the material and its alpha
 * behaviour. Soft shadows are left out, because the contract section forbids every shadow. The see-through
 * rule stops where the component's own artwork is behind the material, so a visor still shows its face.
 * It ends at a hard edge, as the exclusions ask of a glow, and it calls only solid materials opaque, so an
 * effect made of light alone is never told to be.
 * The gap sentence is from Google's prompting guide, which says to call out interior gaps, as in "keep
 * space inside handles transparent".
 * The sentence gives way to an effect whose medium is opaque, which section 1 can state beside a smoke
 * plume. `PAINTS_NAMED_CHECKERBOARD` keeps the checkerboard and the matte out of the body; the backdrop
 * phrases Google also warn about appear in none of it, which `gemini.test.ts` checks.
 *
 * https://aistudio.google.com/docs/image-generation
 * https://docs.cloud.google.com/gemini/platform/models/capabilities/gemini-image-generation-best-practices
 * https://cloud.google.com/blog/products/ai-machine-learning/ultimate-prompting-guide-for-nano-banana
 */
export function wrapForGemini(prompt: string, alpha: GeminiAlpha, sections: SectionNumbers): string {
  const isolated = alpha.transparent
    ? `
Every component is isolated on a transparent background, and the space around it is empty.${
        alpha.fullBleed
          ? ''
          : `
A gap inside a component, such as the space inside a handle, is transparent too.`
      }`
    : '';
  const seeThrough =
    alpha.transparent && alpha.partialAlpha
      ? `
Where the subject names glass, smoke or another see-through material, and nothing calls it opaque,
draw that material semi-transparent in the alpha channel wherever no other part of the component is
behind it, and end it at a hard edge. Draw solid materials fully opaque.`
      : '';

  return `Generate one image: a sprite sheet for a video game. The specification below describes it. Work in this order.
First, plan the grid: one cell for each drawing the inventory asks for, spaced as section ${citeSection(sections, 'LAYOUT')} says.
Next, draw the inventory in the order section ${citeSection(sections, 'INVENTORY')} lists it, finishing each drawing inside its own cell.
Last, check the whole sheet against section ${citeSection(sections, 'CONTRACT')} and correct what fails before you deliver it.${isolated}${seeThrough}

${prompt}`;
}
