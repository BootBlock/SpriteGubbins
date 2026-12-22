import {
  BACKGROUND_KEY_TEXT,
  CAPTION_EXCLUSION_TEXT,
  backdropDescription,
  LETTERING_IS_A_COMPONENT,
} from '../../constants/promptText/index.ts';
import type { OutputConfig } from '../../types/output.ts';
import type { SubjectCategory } from '../../types/subject.ts';
import type { SheetFacts } from '../promptFacts.ts';
import { captionProse } from './captionProse.ts';
import { sentences } from '../sentences.ts';

/**
 * The sheet behind the components, worded as what is there.
 *
 * Ideogram's guidance is to say what the image should contain rather than what it should not, and it
 * takes no negative prompt, so a ban in the full prompt is the state it protects here: “evenly
 * coloured from edge to edge” for no shadow and no texture. The reader's own exclusions are the
 * exception. They are quoted as written, because a rewording could change what they rule out.
 */
export function captionBackground(
  category: SubjectCategory,
  exclusions: string,
  output: OutputConfig,
  { backgroundKey, keyColor, plan, styleSettings }: BackgroundFacts,
): string {
  const field =
    keyColor === null
      ? 'A fully transparent background, empty from edge to edge, showing in every gap between the components'
      : `A single ${BACKGROUND_KEY_TEXT[backgroundKey]} background, evenly coloured from edge to edge and filling every gap between the components. That colour belongs to the background alone, and every component is drawn in colours clearly different from it`;
  return sentences([
    field,
    'Wide, clean, empty gaps separate the components on every side',
    CAPTION_EXCLUSION_TEXT[category](plan),
    plan.backdrop === 'OWN_SQUARE'
      ? `Each component is itself a level square painted right to its edges, its subject and its own backdrop together. ${captionProse(backdropDescription(output.renderStyle, styleSettings.outline))}`
      : '',
    LETTERING_IS_A_COMPONENT[category]
      ? 'The listed characters are the only lettering in the image'
      : 'The whole image is free of writing, labels and borders',
    exclusions.trim() === '' ? '' : `Exclusions: ${exclusions.trim()}`,
  ]);
}

type BackgroundFacts = Pick<SheetFacts, 'backgroundKey' | 'keyColor' | 'plan' | 'styleSettings'>;
