import type { SheetPlan } from '../types/components.ts';
import type { AnatomyComponent } from '../types/anatomy.ts';
import type { DirectionalMode, DirectionSet } from '../types/output.ts';
import type { RigContract } from '../types/rigContract.ts';
import type { SheetSubject, SubjectCategory } from '../types/subject.ts';
import { anatomyFacingsFor } from './componentSet.ts';
import { drawnPlanFor } from './sheetPlanAbsence.ts';
import { entrySlots } from './entrySlots.ts';
import { inventoryItems } from './inventoryItems.ts';

/**
 * One name per component the sheet asks for, in the order section 4 lays them out.
 *
 * **This is the inventory expanded to individual components**, where `componentBreakdownFor` renders
 * the same walk as the prose a generator reads and `componentCountFor` sums it to a number. All
 * three have to agree, so all three walk the plan's own entries: a name list of a different length
 * from the count would map every sprite after the divergence onto the wrong component, which is the
 * failure the whole arrangement is arranged against. `componentSlots.test.ts` holds the two lengths
 * equal across every category, mode and direction set.
 *
 * **The expansion order is section 4's own, and it is stated in two places for one reason.** The
 * inventory's intro fixes it for the reader — facings are the outer axis, with an entry's ×N copies
 * together at each — and this fixes it for the file. Anatomy comes last, exactly as the prose
 * appends it, because grid position is the only thing identifying a component and interleaving would
 * renumber everything after it.
 *
 * **What a name is worth.** Where an inventory line names its components, it is those names:
 * `ComponentEntry.parts` carries them, so a character rig's fifteen pieces cut out as `04-left-upper-arm.png`
 * rather than `04-left-arm-1.png`, and an engine importer keying a piece by its slot has one to key
 * on. Where a line does not — the facings a directional sheet draws, and a genuine ×N run of
 * variants nothing tells apart — the name identifies the *line* and is suffixed by the facing or by
 * an ordinal. So `heads-south` is exact, `left-upper-arm` is exact, and
 * `base-material-tile-variants-3` is the third of five tiles that differ from their primary only in
 * surface scatter, which is what such a component is actually called.
 *
 * The names are authored on the entry rather than read back out of its prose, which is the parse the
 * `label` field exists to avoid — see `ComponentEntry.parts` for why that boundary is where it is.
 *
 * Pure, as everything in this directory is.
 */

/**
 * One plan's own components, before the subject's anatomy and before `uniqueSlotNames` runs.
 *
 * Exported for the one caller that needs the *undeduplicated* list: `sheetPlans.test.ts` asserts
 * that no two components of a plan answer to the same name, and it cannot ask `componentSlots` —
 * `uniqueSlotNames` guarantees the property that test exists to check, so the assertion would pass on
 * a plan whose second `outer-corner-transitions-1` had just been renamed to
 * `outer-corner-transitions-1-2`.
 * The test walking the entries itself is the other way to get this, and it was the first way: it
 * reached only the entries naming their own parts, which is fewer than a quarter of the table's, and it
 * missed the collision that actually matters — an authored name landing on a name another line
 * *derives*, which is a live risk because the authoring convention puts ordinals inside part names
 * (`mounting-bracket-1`) and the derived branch produces exactly that shape.
 */
export function planSlots(plan: SheetPlan): readonly string[] {
  return plan.groups.flatMap((group) => group.entries.flatMap((entry) => entrySlots(entry, plan.facings)));
}

export function componentSlots(
  category: SubjectCategory,
  subject: SheetSubject,
  mode: DirectionalMode,
  directions: DirectionSet,
  sheetIndex: number,
  additional: readonly AnatomyComponent[],
  rig: RigContract | null,
): readonly string[] {
  // The plan *as this subject draws it*, for the reason the count is: a name list of a different
  // length from the count maps every sprite after the divergence onto the wrong component, so the
  // two cannot be allowed to disagree about whether a cladding panel is on the sheet.
  const plan = drawnPlanFor(category, subject, mode, directions, sheetIndex, rig);
  const anatomyFacings = anatomyFacingsFor(category, subject, mode, directions, sheetIndex);
  return inventoryItems({ plan, anatomy: additional, anatomyFacings }).flatMap(({ slots }) => slots);
}
