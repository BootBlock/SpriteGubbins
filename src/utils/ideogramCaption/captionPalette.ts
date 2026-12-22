import { partitionEntries, perComponentLimit, sheetLimit } from '../../constants/promptText/index.ts';
import type { SheetFacts } from '../promptFacts.ts';
import { channelLevels } from '../channelLevels.ts';
import { toHex } from '../imageData.ts';

/** The most colours the schema's `color_palette` takes for a whole image. */
export const CAPTION_PALETTE_LIMIT = 16;

/** What a caption states of a pinned palette: the colours as data where they fit, and the rule in words. */
export interface CaptionPalette {
  readonly colors: readonly string[] | null;
  readonly rule: string;
}

/**
 * The pinned palette, or `null` where the sheet pins none.
 *
 * `color_palette` steers the whole image, so it is given only when it can hold **every** colour the
 * sheet uses, the background key among them. A list cut to sixteen would steer the sheet away from
 * the colours it dropped, and the reader's two or three named colours would do the same to an unpinned
 * sheet. In both cases the words state the colours instead. A tint mask is drawn in greys whatever its
 * palette, so it takes no list either.
 */
export function captionPalette({
  palette,
  keyColor,
  plan,
}: Pick<SheetFacts, 'palette' | 'keyColor' | 'plan'>): CaptionPalette | null {
  if (palette === null) return null;
  const limits = [
    limitText(sheetLimit(palette, keyColor), 'across the whole sheet'),
    limitText(perComponentLimit(palette, keyColor), 'in any one component'),
  ].filter((limit) => limit !== '');
  const closing = limits.length === 0 ? '' : `, with ${limits.join(' and ')}`;

  if (palette.space.kind === 'CHANNEL_DEPTH') {
    const levels = channelLevels(palette.space.bitsPerChannel).join(', ');
    return {
      colors: null,
      rule: `Every component colour is one ${palette.name} can show, its red, green and blue each one of the levels ${levels}${closing}`,
    };
  }

  const offered = partitionEntries(palette.space.entries, keyColor).offered.map((entry) =>
    entry.toUpperCase(),
  );
  const colors = keyColor === null ? offered : [toHex(keyColor), ...offered];
  const fits = colors.length <= CAPTION_PALETTE_LIMIT && plan.tint !== 'ENGINE_MASK';
  const listed = fits ? 'listed in the colour palette' : offered.join(' ');
  return {
    colors: fits ? colors : null,
    rule: `Every component is drawn only in the ${String(offered.length)} colours of ${palette.name}, ${listed}${closing}`,
  };
}

function limitText(limit: number | null, where: string): string {
  return limit === null ? '' : `at most ${String(limit)} colours ${where}`;
}
