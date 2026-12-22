import type { InventoryItem } from '../../types/inventoryItem.ts';
import { capitalised } from '../capitalised.ts';
import { componentGloss, lineOf, withoutTally } from './componentGloss.ts';
import { facingPhrase } from '../facingPhrase.ts';
import { withoutFacings } from '../withoutFacings.ts';

/** One component in words: what it is, which no budget may take away, and what more is known of it. */
export interface CaptionComponent {
  readonly name: string;
  readonly detail: string;
}

/** Every component the inventory draws, in reading order, one for each of its slots. */
export function captionComponents(
  items: readonly InventoryItem[],
  planView: boolean,
): readonly CaptionComponent[] {
  return items.flatMap((item) =>
    item.slots.map((slot, index) => {
      const facing = item.slotFacings[index] ?? null;
      if (facing !== null) return turned(item, index, facingPhrase(facing, planView));
      const component = item.count === 1 ? single(item) : oneOfSeveral(item, slot, index);
      return item.ownLook ? uncut(component) : component;
    }),
  );
}

/** A component the reader described: its detail joins the name, because the budget cuts only the app's words. */
function uncut({ name, detail }: CaptionComponent): CaptionComponent {
  return { name: detail === '' ? name : `${name} — ${detail}`, detail: '' };
}

/** One facing of a line drawn at several. The line names the facings, which the phrase replaces. */
function turned(item: InventoryItem, index: number, facing: string): CaptionComponent {
  const facings = item.facings === 'run' ? 1 : item.facings.length;
  const copies = item.count / facings;
  const line = lineOf(item);
  const subject = untallied(item, withoutFacings(line));
  // `viewsOf` names its line in the plural and `atEachYaw` in the singular, and only one is drawn here.
  const plural = item.authored && line.includes(': ');
  const copy = copies > 1 ? `, ${String((index % copies) + 1)} of ${String(copies)}` : '';
  return {
    name: `${plural ? `One of the ${uncapitalised(subject)}` : capitalised(subject)}${copy}, ${facing}`,
    detail: '',
  };
}

/** A line that draws one component is that component's own description, its name ahead of the dash. */
function single(item: InventoryItem): CaptionComponent {
  const text = untallied(item, lineOf(item)).replace(/ — U\+[0-9A-F]{4,}$/, '');
  if (!item.authored) return { name: capitalised(text), detail: '' };
  const [name = '', ...detail] = text.split(' — ');
  return { name: capitalised(spoken(name)), detail: detail.join(', ') };
}

/** One of the components a line draws together: named by its part, or by its place among them. */
function oneOfSeveral(item: InventoryItem, slot: string, index: number): CaptionComponent {
  const place = `${String(index + 1)} of ${String(item.count)}`;
  if (!item.authored) {
    return { name: `${capitalised(untallied(item, item.description))}, ${place}`, detail: '' };
  }
  const name = item.parts.length > 0 ? spoken(slot) : `${spoken(item.label)}, ${place}`;
  return { name: capitalised(name), detail: componentGloss(item, index, name) };
}

/** `text` without its multiplier. On the reader's own line only the one the app wrote at its end goes. */
function untallied(item: InventoryItem, text: string): string {
  return item.authored ? withoutTally(text) : text.replace(/ ×\d+$/, '');
}

/** A slot name such as `left-upper-arm-2` as words. A name that is already prose is left alone. */
function spoken(name: string): string {
  return name.includes(' ') ? name : name.replaceAll('-', ' ');
}

function uncapitalised(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}
