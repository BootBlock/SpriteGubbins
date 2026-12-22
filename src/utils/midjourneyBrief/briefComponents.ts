import type { InventoryItem } from '../../types/inventoryItem.ts';
import type { ComponentDetail } from './briefDetail.ts';
import { briefProse } from './briefProse.ts';

/** The next longer form of each line, for two components a shorter one would leave with one name. */
const LONGER: Readonly<Record<ComponentDetail, ComponentDetail>> = {
  WHOLE: 'WHOLE',
  DEPICTION: 'WHOLE',
  OPENING: 'DEPICTION',
  NAME: 'OPENING',
};

/**
 * The inventory, one line to an entry and in reading order, every line in the same form.
 *
 * A line whose shorter form reads the same as another's keeps the next longer one, so shortening a
 * sheet never turns two components into one drawn twice.
 */
export function briefComponents(items: readonly InventoryItem[], detail: ComponentDetail): readonly string[] {
  const lines = items.map((item) => componentLine(item, detail));
  return items.map((item, at) => {
    const line = lines[at] ?? '';
    return lines.indexOf(line) === lines.lastIndexOf(line) ? line : componentLine(item, LONGER[detail]);
  });
}

function componentLine(item: InventoryItem, detail: ComponentDetail): string {
  const inViews = item.facings !== 'run' && item.slotFacings.some((facing) => facing !== null);
  if (inViews) return `${inViewsName(item)}, ${perView(item)} in each view`;
  // The reader's own words, whole at every length. Only the multiplier is the app's.
  if (!item.authored) return item.description.replace(/ ×1$/, '');
  return counted(shortened(briefProse(item.description), detail), item.count);
}

/** What a line drawn at every facing draws. The camera's sentences list the facings once for the sheet. */
function inViewsName({ authored, description }: InventoryItem): string {
  if (!authored) return description.replace(/ ×\d+(?:: [^:]*)?$/, '');
  return briefProse(description).replace(/(?:: [^:]*|, at each of the yaws .*)$/, '');
}

function perView({ count, facings }: InventoryItem): string {
  const copies = facings === 'run' ? count : count / facings.length;
  return copies === 1 ? 'one' : String(copies);
}

/**
 * An authored line at one length. A dash opens what is drawn, and a second dash a note on it; a line
 * with no dash lists its components after a colon.
 */
function shortened(text: string, detail: ComponentDetail): string {
  const plain = text.replace(', in the primary direction', '').replace(/ ×1(?!\d)/g, '');
  const [name = '', depiction, ...notes] = plain.split(' — ');
  if (depiction === undefined) {
    return detail === 'WHOLE' || detail === 'DEPICTION' ? name : (name.split(': ')[0] ?? name);
  }
  switch (detail) {
    case 'WHOLE':
      return `${name}: ${[depiction, ...notes].join(', ')}`;
    case 'DEPICTION': {
      const colour = /its dominant colour (.+)$/.exec(notes.join(', '))?.[1];
      return `${name}: ${depiction}${colour === undefined ? '' : `, ${colour}`}`;
    }
    case 'OPENING':
      return `${name}: ${depiction.split(', ')[0] ?? depiction}`;
    case 'NAME':
      return name.split(': ')[0] ?? name;
  }
}

/** The line with its count, where it draws several and its own words no longer say how many. */
function counted(line: string, count: number): string {
  return count === 1 || /×\d|^\d/.test(line) ? line : `${line} (${String(count)})`;
}
