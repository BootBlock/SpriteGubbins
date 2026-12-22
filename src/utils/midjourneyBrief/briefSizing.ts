import {
  minFeatureSize,
  RENDER_STYLE_TRAITS,
  resolutionProfileDescription,
  shareRange,
} from '../../constants/promptText/index.ts';
import { statesTileShare } from '../../constants/promptText/statesTileShare.ts';
import { TILE_SHARE } from '../../constants/promptText/tileShare.ts';
import type { OutputConfig } from '../../types/output.ts';
import { capitalised } from '../capitalised.ts';
import type { SheetFacts } from '../promptFacts.ts';

/** How large the components are drawn, and where their detail stops. */
export function briefSizing(
  { renderStyle }: Pick<OutputConfig, 'renderStyle'>,
  facts: Pick<SheetFacts, 'plan' | 'rig' | 'sizing'>,
): readonly string[] {
  const { plan, rig, sizing } = facts;
  const { profile, stated, text, nativeScale, display } = sizing;
  const size = text.trim();
  return [
    share(facts),
    plan.cellGrid === undefined
      ? ''
      : `Each sits in a cell 1/${String(plan.cellGrid)} of the sheet’s width each way`,
    size === ''
      ? ''
      : stated?.quantity === 'ASSEMBLED' || plan.targetQuantity === 'ASSEMBLED'
        ? `Put together, the pieces make a subject of ${size}, each at its own share of that`
        : `Each component is ${size}`,
    nativeScale === null
      ? ''
      : `Those are native pixels, shown ${String(nativeScale)}× or more, each one solid square block`,
    RENDER_STYLE_TRAITS[renderStyle].contour === 'PIXEL'
      ? `One pixel density runs across the sheet, and the finest feature is ${minFeatureSize(profile, stated, nativeScale !== null, rig)}`
      : '',
    display === null
      ? ''
      : `Each silhouette still reads at ${String(display.display.width)} × ${String(display.display.height)} px, with broad strokes and gaps`,
  ];
}

/** The size of a component against its cell, which is all a resolution profile says to a generator. */
function share({ plan, sizing: { profile } }: Pick<SheetFacts, 'plan' | 'sizing'>): string {
  if (statesTileShare(plan.fit, plan.cellGrid)) {
    return `Every component is drawn to one equal square, exactly ${String(TILE_SHARE[profile])}% of its cell’s width and height, centred in the cell`;
  }
  if (profile === 'CUSTOM') return 'One scale runs across the sheet';
  if (profile === 'RETRO_16_BIT') {
    // “16-bit retro scale — a full figure is roughly 64–96 pixels tall”, of which the figure is the fact.
    const [, figure = ''] = resolutionProfileDescription(profile, false, plan.scaleUnit).split(' — ');
    return `${capitalised(figure)}, at 16-bit scale`;
  }
  const range = shareRange(profile);
  return plan.fit === 'SAME_SQUARE'
    ? `Every component is drawn to one equal square, ${range} of its cell’s height`
    : `The largest component fills ${range} of its cell’s height, and the others keep its scale`;
}
