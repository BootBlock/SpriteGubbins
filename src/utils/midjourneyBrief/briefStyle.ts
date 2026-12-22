import {
  lightingDescription,
  outlineDescription,
  PALETTE_TEXT,
  surfaceDetailDescription,
} from '../../constants/promptText/index.ts';
import type { OutputConfig } from '../../types/output.ts';
import type { SubjectCategory } from '../../types/subject.ts';
import { capitalised } from '../capitalised.ts';
import type { SheetFacts } from '../promptFacts.ts';
import { briefPalette } from './briefPalette.ts';
import { briefProse } from './briefProse.ts';

/**
 * How the sheet is drawn beyond its render style, which the opening sentence states.
 *
 * A validation pass withholds the surface, so its brief says nothing of one, nor of a colour budget. A
 * shortened brief keeps the first of a style reference's characteristics and leaves a machine's
 * constraints to its name.
 */
export function briefStyle(
  category: SubjectCategory,
  output: OutputConfig,
  facts: SheetFacts,
  lean: boolean,
): readonly string[] {
  const { palette, keyColor, styleSettings, validationPass, reference, hardware } = facts;
  const surfaced = validationPass === null;
  const characteristics = reference?.characteristics ?? [];
  return [
    ...(surfaced
      ? [
          shown(surfaceDetailDescription(output, styleSettings, palette !== null)),
          shown(outlineDescription(output.renderStyle, styleSettings.outline, keyColor)),
        ]
      : []),
    shown(lightingDescription(output.renderStyle, styleSettings.lighting, category)),
    surfaced && palette === null ? `Palette: ${shown(PALETTE_TEXT[styleSettings.paletteLimit])}` : '',
    briefPalette(facts, lean),
    reference !== null && output.nameStyleReference ? `In the art direction of ${reference.name}` : '',
    ...(lean ? characteristics.slice(0, 1) : characteristics).map(briefProse),
    hardware === null ? '' : `Artwork for ${hardware.name}`,
    ...(lean ? [] : (hardware?.constraints ?? []).map(briefProse)),
  ];
}

/**
 * One of the specification's setting lines as a description of the picture alone: the reason and the
 * clause that opens with `no` come off its end, and the line for no outline leaves what separates the
 * forms instead.
 * Midjourney draws from what a prompt names, so a brief names what is there.
 * “If you describe a party with "no cake," a cake might still appear.”
 * https://docs.midjourney.com/hc/en-us/articles/32023408776205-Prompt-Basics
 */
function shown(text: string): string {
  return capitalised(
    briefProse(text)
      .replace(/^No outline — /, '')
      .replace(/(?:,| —) (?:so|with no|no|nothing finer)\b.*$/, '')
      .replace(/ with no directional key$/, '')
      .replaceAll(' — ', ', '),
  );
}
