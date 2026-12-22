import type { SheetFacts } from './promptFacts.ts';
import type { RenderStyleSurface } from '../types/rendering.ts';

/**
 * Whether anything on this sheet may be drawn partly transparent, so a wrapper that asks for a
 * see-through material never contradicts the specification it wraps.
 *
 * Each condition is a statement the specification makes elsewhere:
 *
 * - an overlay sheet whose engine applies the opacity draws every piece at full strength;
 * - a full-bleed square is painted to its edge;
 * - a validation pass draws one material or one fill, whatever the subject names;
 * - a pinned palette is a list of solid colours;
 * - a style reference may state that a pixel is drawn or it is not (`hardAlpha`);
 * - a pixel-art style rules out an anti-aliased edge.
 */
export function allowsPartialAlpha(
  facts: Pick<SheetFacts, 'plan' | 'validationPass' | 'palette' | 'reference'>,
  surface: RenderStyleSurface,
): boolean {
  return (
    facts.plan.opacity !== 'ENGINE_APPLIED' &&
    facts.plan.backdrop !== 'OWN_SQUARE' &&
    facts.validationPass === null &&
    facts.palette === null &&
    facts.reference?.hardAlpha !== true &&
    !surface.negatives.includes('anti-aliased edges')
  );
}
