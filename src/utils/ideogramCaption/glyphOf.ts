import type { InventoryItem } from '../../types/inventoryItem.ts';

/**
 * The character a line of a font sheet draws, or `null` where the line is not one character.
 *
 * Read from the line's own words, which name every letter and digit outright (“Capital A”) and every
 * mark by codepoint (“Full stop — U+002E”). The reader's own additions, a ligature or an ornament,
 * are `null` and are described as objects.
 */
export function glyphOf({ authored, description }: InventoryItem): string | null {
  if (!authored) return null;
  const codepoint = /U\+([0-9A-F]{4,6})$/.exec(description)?.[1];
  if (codepoint !== undefined) return String.fromCodePoint(Number.parseInt(codepoint, 16));
  return /^(?:Capital|Lower-case|Digit) (\S)$/.exec(description)?.[1] ?? null;
}
