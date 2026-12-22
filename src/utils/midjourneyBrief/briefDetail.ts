/**
 * How much of each component's line a brief states, from the whole line to its name alone.
 *
 * - `WHOLE` — everything the inventory says of it.
 * - `DEPICTION` — its name and what is drawn, with a trailing note cut to the colour it names.
 * - `OPENING` — its name and the first clause of what is drawn.
 * - `NAME` — its name.
 *
 * The count is stated in all four.
 */
export type ComponentDetail = 'WHOLE' | 'DEPICTION' | 'OPENING' | 'NAME';

/** One length a brief can be written at. */
export interface BriefDetail {
  readonly components: ComponentDetail;
  /** Whether the sheet's own sentences are cut to the ones no sheet can lose. */
  readonly lean: boolean;
}

/**
 * The lengths, longest first. `midjourneyBrief` takes the first that fits.
 *
 * Every step applies to the whole sheet, so no component is described at greater length than its
 * neighbours, which a generator reads as emphasis. The sheet's sentences are cut before the components
 * are, because a component is the thing the reader asked for.
 */
export const BRIEF_DETAILS: readonly [BriefDetail, ...BriefDetail[]] = [
  { components: 'WHOLE', lean: false },
  { components: 'WHOLE', lean: true },
  { components: 'DEPICTION', lean: true },
  { components: 'OPENING', lean: true },
  { components: 'NAME', lean: true },
];
