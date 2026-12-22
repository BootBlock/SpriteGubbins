import type { ComponentDrawing } from '../types/componentDrawing.ts';
import type { ComponentEntry, SheetFacings } from '../types/components.ts';
import { slugify } from './slugify.ts';

/**
 * One entry's components: named by its own parts where it states them, by the facing where a sheet
 * draws one per facing, and by an ordinal where neither applies.
 *
 * **`parts` wins over the facing suffix**, because it is the more specific claim and the only one
 * authored per entry: a line that names its components has said what they are, and deriving a facing
 * name over the top of that would answer a question the entry already answered. No entry carries
 * both today — every directional entry comes from `viewsOf` or `atEachYaw`, neither of which names
 * parts — so the precedence is a statement about which fact is authoritative rather than a branch
 * anything currently takes.
 *
 * **The facing is stated here, beside the name it suffixes**, so that no reader parses it back out of
 * the name. A suffix cannot be read back: `straight-transition-north` is a part of a tile set, which
 * is turned to no facing at all.
 *
 * The facing is slugged rather than used as it stands, because one of them is two words: the classic
 * vocabulary's `right side` would otherwise put a space in a file name and in an identifier.
 */
export function entryDrawings(entry: ComponentEntry, facings: SheetFacings): readonly ComponentDrawing[] {
  if (entry.parts !== undefined) return entry.parts.map((name) => ({ name, facing: null }));
  if (facings !== 'run' && entry.count === facings.length) {
    return facings.map((facing) => ({ name: `${entry.label}-${slugify(facing)}`, facing }));
  }
  if (entry.count === 1) return [{ name: entry.label, facing: null }];
  return Array.from({ length: entry.count }, (_, index) => ({
    name: `${entry.label}-${String(index + 1)}`,
    facing: null,
  }));
}
