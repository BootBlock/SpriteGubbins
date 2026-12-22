import type { SettingComponents, SubjectCategory } from '../../types/subject.ts';

/**
 * Which parts of a picture's setting each category's sheets are asked to draw, so the two negative
 * blocks can leave them unnegated (issue #407).
 *
 * `gradient background`, `scene background` and `ground plane` are scenery on most sheets and the
 * subject itself on the rest: BACKGROUND lists a sky, whose pool offers “one unbroken gradient”, and a
 * ground-meeting strip, and TERRAIN lists nothing but ground. `cropped` is the same case on PORTRAIT,
 * whose guard asks for every drawing at one crop. A negative channel names a thing and never a
 * placement — the limit `FRAME_IS_A_COMPONENT` and `LETTERING_IS_A_COMPONENT` already answer — so the
 * term comes out where it names the subject, and section 0, which can say “background”, keeps the rule.
 *
 * **`ground` agrees with section 8**: the category's own exclusion line bans ground planes exactly
 * where this answers no, and `settingComponents.test.ts` holds the two together. That is why BUILDING
 * answers yes — a modular tileset's floor tiles are the floor the player walks on — while its exclusion
 * line still bans a backdrop behind the structure, so `backdrop` stays no.
 *
 * ICON's full-bleed squares carry a backdrop as well, but its isolated marks and overlay pieces do not,
 * so that answer is the sheet's own (`SheetPlan.backdrop`) rather than one for the category here.
 */
const NONE: SettingComponents = { backdrop: false, ground: false, crop: false };

export const SETTING_COMPONENTS: Readonly<Record<SubjectCategory, SettingComponents>> = {
  CHARACTER: NONE,
  CREATURE: NONE,
  OBJECT: NONE,
  ITEM: NONE,
  BUILDING: { ...NONE, ground: true },
  VEHICLE: NONE,
  EFFECT: NONE,
  INTERFACE: NONE,
  TERRAIN: { ...NONE, ground: true },
  PORTRAIT: { ...NONE, crop: true },
  ICON: NONE,
  BACKGROUND: { ...NONE, backdrop: true, ground: true },
  FONT: NONE,
};
