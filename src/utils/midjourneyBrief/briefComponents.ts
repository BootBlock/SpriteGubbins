import type { InventoryItem } from '../../types/inventoryItem.ts';
import { withoutFacings } from '../withoutFacings.ts';
import type { ComponentDetail } from './briefDetail.ts';
import { briefProse } from './briefProse.ts';

/** The next longer form of each line, or `null` where it has none. */
const LONGER: Readonly<Record<ComponentDetail, ComponentDetail | null>> = {
  WHOLE: null,
  DEPICTION: 'WHOLE',
  OPENING: 'DEPICTION',
  NAME: 'OPENING',
};

/**
 * The inventory, one line to an entry and in reading order, every line in the same form.
 *
 * **A line states its group where the sheet has more than one**, because a line can lean on it: “the
 * same eight variants as the left arm” names a group, and two limbs can each list the same pieces.
 *
 * **Lines that read the same each take their next longer form, until they differ or are whole**, so
 * shortening a sheet never turns two components into one drawn twice. Two lines that are equal when
 * whole are the inventory's own repeat, and stay.
 */
export function briefComponents(items: readonly InventoryItem[], detail: ComponentDetail): readonly string[] {
  const grouped = new Set(items.flatMap(({ group }) => (group === null ? [] : [group]))).size > 1;
  return distinctLines(
    items,
    items.map(() => detail),
    grouped,
  );
}

function distinctLines(
  items: readonly InventoryItem[],
  details: readonly ComponentDetail[],
  grouped: boolean,
): readonly string[] {
  const lines = items.map((item, at) => componentLine(item, details[at] ?? 'WHOLE', grouped));
  const longer = details.map((detail, at) => {
    const line = lines[at] ?? '';
    return lines.indexOf(line) === lines.lastIndexOf(line) ? detail : (LONGER[detail] ?? detail);
  });
  return longer.every((detail, at) => detail === details[at]) ? lines : distinctLines(items, longer, grouped);
}

function componentLine(item: InventoryItem, detail: ComponentDetail, grouped: boolean): string {
  const line = ungroupedLine(item, detail);
  if (!grouped || item.group === null) return line;
  const group = briefProse(item.group);
  return line.toLowerCase().startsWith(group.toLowerCase()) ? line : `${group} — ${line}`;
}

function ungroupedLine(item: InventoryItem, detail: ComponentDetail): string {
  const inViews = item.facings !== 'run' && item.slotFacings.some((facing) => facing !== null);
  if (inViews) return `${inViewsName(item)}, ${perView(item)} in each view`;
  // The reader's own words, whole at every length. Only the multiplier is the app's.
  if (!item.authored) return item.description.replace(/ ×1$/, '');
  if (item.ownLook) return item.description.replace(/ ×1(?!\d)/, '').replace(' — ', ': ');
  return counted(shortened(briefProse(item.description), detail), item.count);
}

/** What a line drawn at every facing draws. The camera's sentences list the facings once for the sheet. */
function inViewsName({ authored, description }: InventoryItem): string {
  if (!authored) return description.replace(/ ×\d+(?:: [^:]*)?$/, '');
  return withoutFacings(briefProse(description));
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
