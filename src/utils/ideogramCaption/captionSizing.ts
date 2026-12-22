import {
  describeHardware,
  minFeatureSize,
  RENDER_STYLE_TRAITS,
  resolutionProfileDescription,
} from '../../constants/promptText/index.ts';
import type { OutputConfig } from '../../types/output.ts';
import type { SheetFacts } from '../promptFacts.ts';
import { captionProse } from './captionProse.ts';

/** How large the components are drawn, and where their detail stops, one sentence to an entry. */
export function captionSizing({ renderStyle }: OutputConfig, facts: SheetFacts): readonly string[] {
  const { plan, rig, sizing, hardware } = facts;
  const { profile, stated, text, nativeScale, display } = sizing;
  const size = text.trim();
  return [
    // `CUSTOM` states its size in the next line, or none where the reader left the field empty.
    profile === 'CUSTOM'
      ? ''
      : resolutionProfileDescription(profile, false, plan.scaleUnit, plan.fit, plan.cellGrid),
    size === ''
      ? ''
      : stated?.quantity === 'ASSEMBLED' || plan.targetQuantity === 'ASSEMBLED'
        ? `Once put together the pieces make a subject of ${size}, and each is drawn at its own share of that`
        : `Target component size: ${size}`,
    nativeScale === null
      ? ''
      : `${rig === null ? 'That size is' : 'Those sizes are'} a native pixel grid, shown enlarged ${String(nativeScale)}× or more so that each native pixel is one solid square block`,
    RENDER_STYLE_TRAITS[renderStyle].contour === 'PIXEL'
      ? `One square-pixel grid at one density, every edge crisp and no feature smaller than ${minFeatureSize(profile, stated, nativeScale !== null, rig)}`
      : '',
    display === null
      ? ''
      : `Each component is shown as small as ${String(display.display.width)} × ${String(display.display.height)} px, so its silhouette alone identifies it and its strokes and gaps are broad`,
    hardware === null
      ? ''
      : `Artwork for ${hardware.name}: ${captionProse(describeHardware(hardware).replace(/^- /gm, ''))}`,
  ];
}
