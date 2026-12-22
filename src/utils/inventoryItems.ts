import type { ComponentDrawing } from '../types/componentDrawing.ts';
import type { InventoryItem } from '../types/inventoryItem.ts';
import { anatomyDrawings } from './anatomyDrawings.ts';
import { anatomyEntryText } from './anatomyEntryText.ts';
import { entryDrawings } from './entryDrawings.ts';
import type { SheetFacts } from './promptFacts.ts';
import { slugify } from './slugify.ts';
import { uniqueSlotNames } from './uniqueSlotNames.ts';

/** A line before its names are made unique, which only the whole sheet can settle. */
interface Line extends Omit<InventoryItem, 'slots' | 'slotFacings'> {
  readonly drawings: readonly ComponentDrawing[];
}

/**
 * The sheet's inventory as data: section 4's lines in section 4's order, the subject's own anatomy
 * last, each with the name and the facing of every component it draws.
 *
 * **The one walk that expands an inventory to individual components.** `componentSlots` is the names of
 * this list, so a target that states its components as data and the manifest that names the cut-out
 * sprites cannot disagree about which component is the nth.
 *
 * It takes the three facts it reads rather than the whole record, so that a caller holding only a
 * configuration does not have to resolve the rest.
 */
export function inventoryItems({
  plan,
  anatomy,
  anatomyFacings,
}: Pick<SheetFacts, 'plan' | 'anatomy' | 'anatomyFacings'>): readonly InventoryItem[] {
  const lines: readonly Line[] = [
    ...plan.groups.flatMap((group) =>
      group.entries.map((entry) => ({
        label: entry.label,
        description: entry.text,
        authored: group.additional !== true,
        ownLook: entry.ownLook === true,
        parts: entry.parts ?? [],
        count: entry.count,
        kind: entry.kind,
        group: group.heading,
        facings: plan.facings,
        drawings: entryDrawings(entry, plan.facings),
      })),
    ),
    ...(anatomyFacings === null
      ? []
      : anatomy.map((component) => {
          const drawings = anatomyDrawings(component, anatomyFacings);
          return {
            label: slugify(component.name),
            description: anatomyEntryText(component, anatomyFacings),
            authored: false,
            ownLook: false,
            parts: [],
            count: drawings.length,
            kind: null,
            group: null,
            facings: anatomyFacings,
            drawings,
          };
        })),
  ];

  const names = uniqueSlotNames(lines.flatMap(({ drawings }) => drawings.map(({ name }) => name)));
  let start = 0;
  return lines.map(({ drawings, label, ...line }) => {
    const slots = names.slice(start, start + drawings.length);
    start += drawings.length;
    return {
      ...line,
      // A reader's piece whose name makes no identifier is called what its first drawing is.
      label: label === '' ? (slots[0] ?? '') : label,
      slots,
      slotFacings: drawings.map(({ facing }) => facing),
    };
  });
}
