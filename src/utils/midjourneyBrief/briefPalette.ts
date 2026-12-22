import { partitionEntries, perComponentLimit, sheetLimit } from '../../constants/promptText/index.ts';
import type { SheetFacts } from '../promptFacts.ts';

/**
 * How many colours of a pinned palette a shortened brief names. Every palette of a machine that shows
 * sixteen colours or fewer is still named whole.
 */
export const LEAN_PALETTE_COLOURS = 16;

/**
 * The pinned palette in one sentence, or `''` where the sheet pins none.
 *
 * A shortened brief names an even spread of a long palette and says that it is a part, so it never
 * claims that the colours it leaves out are not in the palette.
 */
export function briefPalette(
  { palette, keyColor }: Pick<SheetFacts, 'palette' | 'keyColor'>,
  lean: boolean,
): string {
  if (palette === null) return '';
  const limits = [
    limitText(sheetLimit(palette, keyColor), 'on the whole sheet'),
    limitText(perComponentLimit(palette, keyColor), 'in any one component'),
  ].filter((limit) => limit !== '');
  const closing = limits.length === 0 ? '' : `, with ${limits.join(' and ')}`;

  if (palette.space.kind === 'CHANNEL_DEPTH') {
    const levels = 2 ** palette.space.bitsPerChannel;
    return `Every colour is one ${palette.name} can show, at ${String(levels)} levels each of red, green and blue${closing}`;
  }
  const { offered } = partitionEntries(palette.space.entries, keyColor);
  const cut = lean && offered.length > LEAN_PALETTE_COLOURS;
  const named = cut ? spread(offered, LEAN_PALETTE_COLOURS) : offered;
  return `Every component is drawn only in the ${String(offered.length)} colours of ${palette.name}${closing}: ${cut ? 'among them ' : ''}${named.join(' ')}`;
}

function limitText(limit: number | null, where: string): string {
  return limit === null ? '' : `at most ${String(limit)} ${limit === 1 ? 'colour' : 'colours'} ${where}`;
}

/** `count` of the entries, evenly spaced from the first. */
function spread(entries: readonly string[], count: number): readonly string[] {
  return Array.from({ length: count }, (_, at) => entries[Math.floor((at * entries.length) / count)] ?? '');
}
