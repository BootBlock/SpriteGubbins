import { CAPTION_MEDIUM } from '../../constants/promptText/captionMedium.ts';
import {
  lightingDescription,
  outlineDescription,
  PALETTE_TEXT,
  RENDER_STYLE_SURFACE,
  RENDER_STYLE_TEXT,
  surfaceDetailDescription,
} from '../../constants/promptText/index.ts';
import type { CaptionStyle } from '../../types/ideogramCaption.ts';
import type { OutputConfig } from '../../types/output.ts';
import type { SubjectCategory } from '../../types/subject.ts';
import { capitalised } from '../capitalised.ts';
import type { SheetFacts } from '../promptFacts.ts';
import { captionCamera } from './captionCamera.ts';
import { captionPalette } from './captionPalette.ts';
import { captionProse } from './captionProse.ts';
import { sentences } from '../sentences.ts';
import { captionSheetRules } from './captionSheetRules.ts';
import { captionSizing } from './captionSizing.ts';

/**
 * How the sheet is drawn, in the wording the full prompt's style section uses for the same settings.
 *
 * `art_style` takes every setting the schema has no field for. It leads with the render style, and
 * puts the rules of the sheet last, because the vendor warns that the end of a long prompt is what is
 * lost first and the look is what the field is for.
 */
export function captionStyle(
  category: SubjectCategory,
  output: OutputConfig,
  facts: SheetFacts,
): CaptionStyle {
  const { palette, keyColor, styleSettings, validationPass, reference } = facts;
  const lighting = lightingDescription(output.renderStyle, styleSettings.lighting, category);
  const pinned = captionPalette(facts);
  const surfaced = validationPass === null;

  return {
    aesthetics: sentences([
      'Clean, orderly game-asset sheet, evenly spaced',
      surfaced ? surfaceDetailDescription(output, styleSettings, palette !== null) : '',
      surfaced && palette === null ? `Palette: ${PALETTE_TEXT[styleSettings.paletteLimit]}` : '',
    ]),
    ...(lighting === '' ? {} : { lighting }),
    medium: CAPTION_MEDIUM[output.renderStyle],
    art_style: sentences([
      // A validation pass is described to the reader by what it is for, which draws nothing.
      surfaced
        ? RENDER_STYLE_TEXT[output.renderStyle]
        : `Drawn ${RENDER_STYLE_SURFACE[output.renderStyle].statement}`,
      surfaced ? outlineDescription(output.renderStyle, styleSettings.outline, keyColor) : '',
      reference !== null && output.nameStyleReference ? `In the art direction of ${reference.name}` : '',
      ...(reference?.characteristics.map((line) => capitalised(captionProse(line))) ?? []),
      pinned?.rule ?? '',
      ...captionCamera(facts),
      ...captionSizing(output, facts),
      ...captionSheetRules(output, facts),
    ]),
    ...(pinned?.colors == null ? {} : { color_palette: pinned.colors }),
  };
}
