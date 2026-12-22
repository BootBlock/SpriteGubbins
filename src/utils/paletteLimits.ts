import { perComponentLimit, sheetLimit } from '../constants/promptText/index.ts';
import type { SheetFacts } from './promptFacts.ts';

/**
 * How many of a pinned palette's colours a sheet and one component may use, as the clause that closes a
 * brief's or a caption's palette sentence, or `''` where the machine sets no limit.
 */
export function paletteLimits(
  palette: NonNullable<SheetFacts['palette']>,
  keyColor: SheetFacts['keyColor'],
): string {
  const limits = [
    limitText(sheetLimit(palette, keyColor), 'on the whole sheet'),
    limitText(perComponentLimit(palette, keyColor), 'in any one component'),
  ].filter((limit) => limit !== '');
  return limits.length === 0 ? '' : `, with ${limits.join(' and ')}`;
}

function limitText(limit: number | null, where: string): string {
  return limit === null ? '' : `at most ${String(limit)} ${limit === 1 ? 'colour' : 'colours'} ${where}`;
}
