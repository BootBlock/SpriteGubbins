import type { InventoryItem } from '../../types/inventoryItem.ts';
import { captionProse } from './captionProse.ts';

/** Words that say nothing about which component is meant, so a gloss made only of them is left out. */
const FILLER = new Set(['and', 'the', 'one', 'its', 'then', 'with', 'primary', 'direction', 'rest']);

const words = (text: string): readonly string[] =>
  (text.toLowerCase().match(/[\p{L}]{3,}/gu) ?? []).filter((word) => !FILLER.has(word));

/** The line as written: a line that holds the reader's own words stays theirs, and the app's lose their markup. */
export function lineOf({ authored, ownLook, description }: InventoryItem): string {
  return authored && !ownLook ? captionProse(description) : description;
}

/** An inventory line with its multipliers taken off, since a caption draws one component per element. */
export function withoutTally(text: string): string {
  return text.replace(/\s*×\d+/g, '').replace(/^\d+ /, '');
}

/** A line's list, as the words ahead of its colon and the words that say something of the component. */
type Gloss = readonly [lead: string, said: string];

/**
 * What the inventory line says of the `index`th component it draws and its name does not, or `''`.
 *
 * A line that lists its components after a colon (“Brows ×6: level, both raised, …”) is split, and
 * the component takes its own item of the list. `×N` inside the list stands for N of them. Where the
 * items do not add up to the line's count the list is not one item per component, so every component
 * of the line takes all of it. Its name says which of them it is.
 */
export function componentGloss(item: InventoryItem, index: number, name: string): string {
  const line = lineOf(item);
  const known = new Set(words([name, ...item.parts, item.label].join(' ')));
  const isNew = (text: string) => words(text).some((word) => !known.has(word));
  const [lead, said] = ownItem(line, item.count, index) ?? wholeLine(line);
  if (isNew(lead)) return `${lead}: ${said}`;
  return isNew(said) ? said : '';
}

function wholeLine(line: string): Gloss {
  const colon = line.indexOf(': ');
  return colon === -1
    ? ['', withoutTally(line)]
    : [withoutTally(line.slice(0, colon)), withoutTally(line.slice(colon + 2))];
}

function ownItem(line: string, count: number, index: number): Gloss | null {
  const colon = line.indexOf(': ');
  if (colon === -1) return null;
  const [list = '', ...notes] = line.slice(colon + 2).split(' — ');
  const items = list
    .split(/, (?:and )?| and (?=\p{L}+$)/u)
    .flatMap((entry) => Array.from({ length: Number(/×(\d+)$/.exec(entry)?.[1] ?? 1) }, () => entry));
  const own = items[index];
  if (items.length !== count || own === undefined) return null;
  return [withoutTally(line.slice(0, colon)), [withoutTally(own), ...notes].join(', ')];
}
