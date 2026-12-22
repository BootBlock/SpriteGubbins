import type { CaptionBox, CaptionElement } from '../../types/ideogramCaption.ts';
import type { InventoryItem } from '../../types/inventoryItem.ts';
import type { RigContract, RigSlot } from '../../types/rigContract.ts';
import type { CaptionComponent } from './captionComponents.ts';
import { glyphOf } from './glyphOf.ts';
import { shortenedTo } from './shortenedTo.ts';

/** What the elements of one caption are built from, each list parallel to the sheet's components. */
export interface CaptionElementSources {
  readonly components: readonly CaptionComponent[];
  readonly boxes: readonly CaptionBox[];
  readonly items: readonly InventoryItem[];
  readonly rig: RigContract | null;
  /** Whether the components are characters, which the schema has an element type of its own for. */
  readonly lettering: boolean;
}

/** One element to a component, in reading order, with at most `detailLength` characters of detail. */
export function captionElements(
  { components, boxes, items, rig, lettering }: CaptionElementSources,
  detailLength: number,
): readonly CaptionElement[] {
  const glyphs = items.flatMap((item) => item.slots.map(() => (lettering ? glyphOf(item) : null)));
  return components.map(({ name, detail }, index): CaptionElement => {
    const bbox = boxes[index];
    if (bbox === undefined) throw new Error(`Component ${String(index + 1)} has no box on the sheet.`);
    const slot = rig?.slots[index];
    const more = shortenedTo(detail, detailLength);
    const desc = `${name}${slot === undefined ? '' : pieceText(slot)}${more === '' ? '' : ` — ${more}`}`;
    const text = glyphs[index] ?? null;
    return text === null ? { type: 'obj', bbox, desc } : { type: 'text', bbox, text, desc };
  });
}

/** A rig piece's own geometry. Where it hangs in the assembled figure is the engine's to know. */
function pieceText({ piece_size: size, piece_pivot: pivot, joint_edge: edge }: RigSlot): string {
  return `, ${String(size.width)} × ${String(size.height)} px, joint at the ${edge} edge, pivot ${String(pivot.x)} px across and ${String(pivot.y)} px down`;
}
