import type { RenderStyleSurface } from '../../types/rendering.ts';

/**
 * Flux, which is **not** Stable Diffusion for this purpose: neither tier takes a negative prompt, so
 * SD's negative block would be discarded and what the sheet must be is stated positively instead.
 *
 * **Each tier establishes that from its own source.** The hosted one is documented: "FLUX 3 Image has
 * no negative prompt field." The page is written for FLUX 3 Image, and the request schema of FLUX 3.1
 * Image lists no such field either and refuses one it does not list.
 * https://docs.bfl.ai/guides/prompting_unified_technical and
 * https://docs.bfl.ai/api-reference/utility/generate-an-image-with-flux-3-1
 *
 * The open weights are argued from the code. The command line of FLUX 3 Image Klein has no negative
 * argument, and its pipeline encodes an empty prompt as the other half of the guidance pair.
 * https://github.com/black-forest-labs/flux-3-image-klein
 *
 * **It leads the prompt because of what Black Forest Labs say about order**, on both tiers: "put first
 * whatever matters most", and the first item of their order is "one opening sentence that sets the
 * look". On a sheet that is the medium, the exact count and the key colour, and then the style.
 * https://docs.bfl.ai/guides/prompting_unified_building
 *
 * **Every clause says what is present.** The technical page asks for a positive description in place of
 * a negative phrase, and offers "clean surfaces", "unmarked" and "blank" in place of "no text". The
 * open weights' prompt upsampler is told the same: "state negations as what is present". So the ban
 * on a cast shadow is a background of one even colour up to each edge, the ban on lettering is an
 * unmarked background, and the ban on the assembled whole is a count of separate components.
 *
 * **Those words are about the background alone, so no category needs an exception.** A font sheet's
 * letters, the shading on a form, and the contact shadow inside a full-bleed icon square are all on a
 * component, and the sentence says nothing of a component's own surface but its style.
 *
 * **The count is the plan's**, and it is here because the upsampler may describe a sheet by it: past
 * "about ten instances" it is told to "give the exact count and arrangement".
 * https://github.com/black-forest-labs/flux-3-image-klein/blob/main/src/flux3/pup_prompts.json
 *
 * **What the components are is the sheet's own answer** (`everyComponent`, issue #408): the class
 * section 4's guard opens with, and the exemption it makes for the pieces the subject named.
 */
export function wrapForFlux(
  prompt: string,
  backgroundKeyDescription: string,
  surface: RenderStyleSurface,
  componentCount: number,
  everyComponent: string,
): string {
  const components = componentCount === 1 ? 'component' : 'separate components';
  return `A sprite sheet of exactly ${String(componentCount)} ${components}, spaced apart on a ${backgroundKeyDescription} background. Each one is drawn ${surface.statement}. Every component is ${everyComponent}. The background around them is clean and unmarked, one even colour right up to every component’s edge.

${prompt}`;
}
