/**
 * The structured component inventory a sheet asks for.
 *
 * This exists because the inventory used to be **prose keyed on `DirectionalMode` alone**, with the
 * component count maintained as a separate number beside it. Two consequences followed, and both
 * shipped:
 *
 * - The subject's category had no influence on the inventory at all, so a CHARACTER could be handed
 *   a tileset's floors and walls, and an OBJECT could be handed a humanoid's arms and legs. Nothing
 *   in the types said those pairings were nonsense.
 * - The count and the list it counted were maintained independently, so they could disagree.
 *
 * Structuring the inventory fixes the second directly — the count is a sum over these entries, never
 * a literal — and gives the first something to check: an entry declares what *kind* of thing it is,
 * so "a CHARACTER sheet must contain no tiles" becomes a property of the data rather than a search
 * for words in generated prose.
 */

/**
 * What sort of component an inventory entry contributes.
 *
 * The point of the union is `categoryPermits` in `utils/sheetPlanValidation.ts`: each subject
 * category admits some kinds and not others, so a contaminated plan fails a structural check rather
 * than being spotted by eye in the output. Kept coarse deliberately — this classifies entries well
 * enough to catch a whole inventory belonging to another category, which is the failure that
 * actually happened, and finer distinctions would be modelling for its own sake.
 *
 * **`frame` is the one kind that classifies a position in *time* rather than a piece of the
 * subject**, and it earns its place by the same test as the rest: excluding it from the other six
 * categories catches a real misfiling, because a sequence of frames filed under OBJECT would be
 * sitting in a plan whose every other entry is a part that coexists with the rest. It runs the other
 * way too, and that is the half that matters more — EFFECT admits *nothing else*, so a part
 * breakdown that drifts onto an effect sheet fails the check rather than shipping an explosion with
 * a hatch and a footing.
 */
import type { Direction } from './rendering.ts';
import type { DeclinableFieldKey } from './subject.ts';

export const COMPONENT_KINDS = ['anatomy', 'appendage', 'mechanism', 'structure', 'tile', 'frame'] as const;

export type ComponentKind = (typeof COMPONENT_KINDS)[number];

/**
 * How one inventory entry stands to the subject attribute it is bound to — see
 * {@link AttributeBinding}, which names the field.
 *
 * **Two independent questions, and one value answers both**, which is why this is a union rather
 * than a pair of flags free to disagree. Section 1 has to know whether its paint rule is excepted on
 * this sheet — does the inventory draw the attribute as pieces of its own? — and `planAsDrawn` has
 * to know whether the entry survives a reader who says the subject has none of it. The two answers
 * are not the same question asked twice: an entry can be on the sheet *because of* the attribute
 * without drawing it, which is the case a pair of booleans let a plan get wrong and this union does
 * not.
 *
 * **The test of which value an entry takes is what the bound field describes**, with the pool as the
 * evidence rather than the criterion. INTERFACE's `clothing` field is what is applied along the
 * widget's edge, so the nine-slice set's corner ornament carries `'DRAWS_IT'` and its divider rail
 * carries nothing — a rule between two sections is not an edge treatment, and nothing the pool
 * offers is a divider.
 */
export type AttributeRole =
  /**
   * The entry is the attribute and nothing else — VEHICLE's `Cladding panel or fairing ×1`,
   * BACKGROUND's `Atmosphere veil ×1`, INTERFACE's `Corner ornament ×1`, TERRAIN's
   * `Focal feature ×1`.
   *
   * `planAsDrawn` drops the entry for a subject that has none: the count, the inventory prose and the
   * manifest's slot names all follow, because all three walk one structure. Where the bound field is
   * `clothing`, section 1 also excepts the attribute from its paint rule while the entry is there —
   * which is a question about that field alone, since the rule it excepts from is the rule about
   * fitted, applied and worn attributes.
   */
  | 'DRAWS_IT'
  /**
   * The entry draws the attribute among other things — OBJECT's `Fittings: handle ×1, latch or catch
   * ×1, mounting bracket ×2` is the *Mounting / Framework* the reader chose in its brackets and a
   * handle and a latch besides, and BUILDING's `Façade fittings` line is the *Awning & Addons* in
   * its awning and a sign board and a projecting fixture besides.
   *
   * Section 1 excepts the attribute as above, and the entry **cannot be taken away**: dropping it
   * would take a handle and a latch with it, and keeping it orders a mounting bracket for a subject
   * that has no mount. So **a field declaring an `absentOption` may carry none of these at all**, and
   * `sheetPlanAbsence.test.ts` fails on one. The remedy is to split the line,
   * which is what VEHICLE's rig fittings and INTERFACE's trim were: two entries where the cladding
   * panel and the corner ornament each stand alone, and the lamp housing and the divider rule beside
   * them are ordinary components that were never the reader's to decline.
   */
  | 'DRAWS_IT_PARTLY'
  /**
   * The entry draws none of the attribute and is on the sheet **only because the subject has one**.
   *
   * TERRAIN's blend set is the case, and it is the reason this value exists rather than the two
   * above being made to serve. Its scatter layer is *paint* — pebbles and tufts on the tiles, never
   * a decal laid over them — so section 1 must go on saying so, and an entry claiming `'DRAWS_IT'`
   * would have the prompt order the pebbles as loose sprites. But the five base-material variants
   * and the two second-material variants differ from their primaries in the scatter **and in nothing
   * else**, so a reader who declines it is handed seven tiles ordered to differ in a property
   * section 1 has just said the subject does not have. They are dropped for the same reason a
   * cladding panel is, and section 1's exception stays off.
   *
   * **What is left has to be a plainer sheet rather than an incomplete one**, which is the test any
   * pool declaring an `absentOption` is held to. Dropping the seven leaves one tile per material
   * beside the fourteen transitions — the sixteen the transition group's own intro says an autotiler
   * indexes — so the deliverable is whole and the reader has simply asked for less variation.
   */
  | 'VARIES_IN_IT'
  /**
   * The entry draws none of the attribute and is **drawn in the style it names** — ICON's overlay
   * pieces, every one drawn in the *Overlay Style* (audit finding O1).
   *
   * The field used to name one overlay the set was built around, and seven of its twelve values named
   * a piece the fixed library never drew while section 1 told the overlay sheet its inventory drew it.
   * A style is the honest reading of a field whose sheet draws the same pieces whatever is chosen: it
   * changes how each piece looks and never which pieces exist. So section 1 states the attribute as the
   * style of every component in section 4 (`CLOTHING_STYLES_COMPONENTS`) rather than as a component,
   * and the entry is never dropped, because a set with no style still has a disabled veil.
   */
  | 'DRAWN_IN_IT';

/**
 * Which subject field an entry is conditional on, and how — the pair {@link AttributeRole} is half of.
 *
 * **The field is named rather than assumed, because two of them declare an absence** (issue #293).
 * `clothing` was the first and was the only one for as long as the machinery was written against it:
 * the mechanism read `absentOptionFor(category, 'clothing')` and no entry had to say which attribute
 * it drew, because there was only one it could be. TERRAIN's *Focal Feature* is the second, and it is
 * a different kind of thing entirely — the one distinctive piece a field is composed around, which
 * only the feature library draws, while the blend set forbids a mark a viewer could pick out twice
 * across a laid field. Naming the field is what lets one plan hold entries bound to both.
 *
 * **A field, not a value.** The value that means *there is none* is the pool's own, declared once in
 * `FieldOption.absentOption`, so an entry says what it is conditional on and the category says what
 * declining it looks like. An entry naming a value as well would be that string written in two
 * places, free to drift from the option the reader is actually shown.
 *
 * **One binding per entry**, which is the arrangement rather than a limit reached for: an entry drawing
 * two declinable attributes could be dropped for either and would then be a line no reader can
 * account for. The remedy is the one `'DRAWS_IT_PARTLY'` already names — split the line — and
 * `sheetPlanAbsence.test.ts` holds every plan to it.
 */
export interface AttributeBinding {
  readonly field: DeclinableFieldKey;
  readonly role: AttributeRole;
}

/**
 * How a component of a placement sheet stands to the tile square (`ComponentEntry.tile`).
 *
 * **`SPANS`: drawn to the whole square**, so its own box is the square it was drawn against: ICON's
 * highlight halo, selected ring, rarity glow and three-quarter cooldown sweep. A generator draws each of
 * these a few percent larger or smaller than the next — on the first real overlay sheet the halo and
 * the glow came back 10% and 17% wider than the veil — so the Quantise tab places each against its own
 * box rather than against one measured square, which would cut the larger ones off at the file's edge.
 *
 * **`MEASURES`: spans the square and is the square**, a solid shape whose box is the tile: the disabled
 * veil alone. The tile square every other piece is placed against is measured from it
 * (`latticeSquares`), since a halo or a glow drawn round the edge reaches past the square by its glow.
 */
export type TileRole = 'MEASURES' | 'SPANS';

/**
 * One line of the inventory, and how many components that line is worth.
 *
 * `count` is carried rather than parsed back out of `text`: an entry reading "Wall top corners ×4"
 * is one line and four components, and reading the words to work that out is exactly the arithmetic
 * that used to be done twice and disagree.
 */
export interface ComponentEntry {
  /**
   * What this line's components are called outside the prompt — `heads`, `left-arm`, `wall-top`.
   *
   * `text` is written for the generator and reads as prose; this is written for a *file*, and the
   * two cannot be one field. The sprite manifest names each cut-out sprite from the entry it belongs
   * to, and an identifier derived by slugging the prose would be at the mercy of its wording:
   * `the-same-eight-variants-as-the` is what "The same eight variants as the left arm, redrawn for
   * the right side" comes to, and rewording the sentence would silently rename the file.
   *
   * Lower-case, hyphen-separated and unique within its plan — `sheetPlans.test.ts` holds all three.
   * The one exception is a plan a rig contract rebuilds (`rigContractPlan`), whose labels are the
   * engine's piece names verbatim: `parseRigContract` holds those unique and safe as a file name,
   * but not to this spelling.
   * Where an entry is worth more than one component, `componentSlots` takes the names from {@link
   * ComponentEntry.parts}, or suffixes this with the facing or the ordinal where the line has none —
   * so this names the line rather than any one component of it.
   */
  readonly label: string;
  /**
   * What each of this line's components is called, one name per component, in reading order.
   *
   * `label` names the *line*; this names the *components*, and the two are different things wherever
   * a line is worth more than one component whose parts are told apart by what they are rather than
   * by where they sit. Without it `componentSlots` had nothing to suffix a label with but an ordinal,
   * so a fifteen-piece character rig cut into a sprite pack arrived as `04-left-arm-1.png` through
   * `06-left-arm-3.png` — three files whose names carry nothing the index beside them does not
   * already say, while the sheet's own inventory calls them the upper arm, the lower arm and the
   * hand. An engine importer keys a piece by its slot, so every one of them had to be renamed by
   * hand against a table held somewhere else.
   *
   * **Absent is the honest answer for a genuine ×N line**, and that is the distinction to hold: the
   * blend set's `Base material tile variants ×5: the primary redrawn, differing only in surface
   * scatter` has no name to give its second variant that its third does not equally answer to, and
   * an ordinal is what such a component is actually called. The test is whether the parts are
   * *distinguishable by name*, never whether there are several of them — so a named part that itself
   * comes in ×N copies takes an ordinal inside its own name (`mounting-bracket-1`), which says both
   * halves.
   *
   * **It is authored rather than parsed back out of `text`.** Reading the names from the prose is
   * exactly the parse the `label` field exists to avoid: `Fittings: handle ×1, latch or catch ×1,
   * mounting bracket ×2` is one sentence and four components, and rewording it would silently rename
   * four files. It also may not *invent* a name the prose does not fix — the blend set's four outer
   * corner transitions are drawn "once per corner" with no corner named, so naming them here would
   * have the manifest assert an order the prompt never asked for.
   *
   * Each name is lower-case and hyphen-separated like `label`, the list is exactly `count` long, and
   * no two components of one plan answer to the same name — `sheetPlans.test.ts` holds all three.
   */
  readonly parts?: readonly string[];
  readonly text: string;
  /**
   * That `text` holds a look the reader wrote, as an icon of their own does. A target that shortens the
   * inventory to fit its limit cuts the app's words alone, so it states this line whole.
   */
  readonly ownLook?: true;
  readonly count: number;
  readonly kind: ComponentKind;
  /**
   * Which subject attribute this entry is on the sheet for, and how it stands to it — see
   * {@link AttributeBinding} for the field half and {@link AttributeRole} for the four answers to the
   * second. Absent is the answer for every entry an attribute is merely painted onto, which is most
   * of them.
   *
   * **Two fields are bound today, and each is bound for its own reason.** `clothing` is the first.
   * Section 1 states that every fitted, applied and worn attribute it lists is painted onto the
   * component it sits on and never drawn as a separate piece. That rule was written for a
   * character's armour and fixed in the template, and the `clothing` key is a different thing in
   * each category: *Armour & Cladding* on a vehicle, *Applied Atmosphere* on a background, *Ornament &
   * Trim* on an interface, *Awning & Addons* on a building, *Mounting / Framework* on an object. Every
   * one of those is a piece the inventory draws in its own right — so the prompt told the generator the
   * cladding was paint and then listed a cladding panel as a component, which is exactly the
   * §1-forbids / §4-requires contradiction the per-category plans exist to remove. ICON's *Overlay
   * Style* is neither paint nor a piece: it is the style its overlay pieces are drawn in
   * (`'DRAWN_IN_IT'`).
   *
   * `face_head` is the second, on TERRAIN alone, and no paint rule is involved (issue #293). Its
   * *Focal Feature* is the one distinctive piece a field is composed around, which the feature library
   * draws as `Focal feature ×1` and the blend set cannot draw at all — a tile carrying a landmark is a
   * mark a viewer picks out twice across a laid field, which that sheet's own outro forbids. So the
   * pool offers `No Focal Feature` and this binding is what takes the entry off.
   *
   * **The paint-rule exception is declared here, on the entry, so nothing states it twice.** The
   * sentence section 1 emits is a fact about one *sheet* — does this inventory draw the attribute
   * separately? — and `planDraws` in `utils/sheetPlanAbsence.ts` derives that from the
   * entries below, rather than a flag on the plan asserting something no entry anchors. A plan that
   * drops its cladding panel therefore stops claiming the exception in the same edit — which is
   * also how a subject declaring none stops being told the attribute is excepted, since that
   * sentence is derived from the plan *as drawn*.
   *
   * **It is a property of the sheet and not of the category**, which is what BUILDING shows: its
   * module library draws the awning as a façade fitting, while its directional views and its tile
   * set have no fitting at all and paint whatever the reader asked for onto the bay. Both readings
   * are right for the sheet they belong to.
   *
   * **No entry binds `worn_details`**, on any of the thirteen categories: that field is the
   * marks, motifs, runes and texture a surface holds, and every plan paints them. BUILDING is the
   * one worth naming, because its *Facade Details* reach the same `Façade fittings` line the awning
   * does — the flag rides on the awning, which is what *Awning & Addons* offers, and the sign board
   * beside it is a fitting either field could claim. `additional_anatomy` is excepted by its own
   * machinery in `utils/componentSet.ts`, which appends the reader's pieces to the inventory and
   * counts them, and ITEM is the category that has neither: its *Scabbard / Holster* pool offers
   * `NONE` and neither plan draws a carry piece, so its guidance sends a reader who needs a
   * separable carrier to *Detachable Parts* instead — see `sheetPlans/item.ts`.
   */
  readonly attribute?: AttributeBinding;
  /**
   * How each component of this line stands to the tile square of a placement sheet
   * (`SheetPlan.placement`) — one role for every component, or one per component in order, `null` for
   * a component drawn within the square at a place of its own. See {@link TileRole}.
   */
  readonly tile?: TileRole | readonly (TileRole | null)[];
  /**
   * What this entry is the opposite-side copy of, named as the inventory names it — `the left arm`.
   *
   * **The declaration section 5's Mirroring subsection is emitted from.** That subsection is a rule
   * about pieces this sheet draws twice, once a side, and it was fixed text inside the cut-out rig
   * section — so it described “the left and right sets” on all four rigged categories, and two of
   * them have none. The OBJECT rig is a housing, a base, a panel, a subassembly and two fittings;
   * the VEHICLE rig's sided pieces are a near-side and a far-side drive unit, which are two views of
   * one machine under a fixed camera rather than a mirror pair. Both sheets were being told which
   * mirroring they permitted between sets they do not hold.
   *
   * **It is declared rather than read out of the labels**, for the reason {@link
   * ComponentEntry.parts} is. `left-arm` and `right-arm` differ by a prefix nobody wrote down, and a
   * rule keyed on it would answer `MIRRORED_SIDES` for a tile set's `outer-left` and `outer-right`
   * wall corners — which are a mirror pair of *tiles* rather than the subject's two sides — and
   * would answer nothing at all for an entry named some other way round.
   *
   * **Whether a pair is a mirror is a judgement about the drawing, not about the words.** A rig's
   * left and right arm are drawn at one facing, so one silhouette is the other reflected; a
   * vehicle's near and far track are foreshortened differently by the camera that sees them, so
   * neither is a reflection of the other and the far one may not be produced by flipping the near
   * one. Only the plan can say which it has, which is why the VEHICLE rig declares none.
   *
   * **Section 5 reads whether it is set, never what it says.** What the value is for is
   * `mirroredLimb`, which builds this entry's `text` from it — `The same eight variants as the left
   * arm, redrawn for the right side` — so the field is the phrase that sentence is written around
   * and carries its own article and no trailing stop. The pose-library and rig entries that write
   * both sides out declare it beside prose that already names the side, which is why most
   * declarations are read by nothing but the predicate.
   */
  readonly mirrors?: string;
}

/** A headed run of entries — the inventory's own structure, as section 4 renders it. */
export interface ComponentGroup {
  /** `null` renders the entries as a plain bullet list with no sub-heading above them. */
  readonly heading: string | null;
  /** Prose before the bullets, where the group needs framing rather than just listing. */
  readonly intro?: string;
  readonly entries: readonly ComponentEntry[];
  /**
   * Where each piece of this group ends, in the subject's own words, straight after the bullets.
   *
   * **Section 4's boundary paragraph gives way to it** (issue #402). The paragraph states the rule in
   * general terms — a piece stops at its join, with a clean edge — and a group that knows its own joins
   * states it better: a trunk names each join, which is what a generator can check a drawing against,
   * and two sheets need a different rule altogether. BACKGROUND's layer library overlaps its pieces
   * rather than butting them, and PORTRAIT's feature cut lays its pieces over a head drawn with their
   * regions clear, which the paragraph's "never the whole subject" forbids. Printed together they were
   * one rule stated twice or two rules disagreeing, inside the inventory Sol forwards verbatim. So a
   * group carries it here rather than in {@link outro}, and the compiler reads its presence to decide
   * which of the two statements the sheet gets.
   */
  readonly ends?: string;
  /** Prose after the bullets — a constraint that applies to the group as a whole. */
  readonly outro?: string;
  /**
   * That this group is the subject's own additional anatomy, which the plan lists among its entries
   * rather than leaving `componentBreakdownFor` to append it after them.
   *
   * **ICON's overlay sheets list the reader's *Extra Overlay Pieces* this way.** Those pieces belong to
   * the overlay library, and the library is cut across as many overlay sheets as it fills with them, so
   * which sheet draws which piece is the series' decision (`iconOverlaySheets`). Listed as a group, each
   * piece is drawn in the *Overlay Style* and laid out by the cell sentence the sheet opens with, as
   * every library piece is.
   *
   * The flag is what lets the readers of the anatomy find these pieces where no block is appended: the
   * category guard's exemption (`promptValues`) and the field's note (`additionalAnatomyNote`).
   */
  readonly additional?: true;
}

/**
 * Which facings one sheet draws.
 *
 * A **facing tuple** is a sheet whose components are *views*: the directional core draws one head at
 * each of exactly these yaws, and its inventory names them entry by entry. The tuple is written by
 * the series builder from the direction set the user actually chose, which is what makes the
 * Directions control steer the sheet rather than being discarded — and it is a tuple rather than a
 * set name because one series can carry a *part* of a set: an eight-compass core is two sheets, the
 * cardinals and then the diagonals, and a set name cannot say which half a sheet holds.
 *
 * `'run'` is a sheet drawn to **one facing per generation**: the chosen direction set is a run list,
 * `primaryDirection` says which run this is, and the batch holds one copy of this sheet per facing.
 * A cut-out rig's pieces, a pose library, a tileset and the articulation variants are all runs —
 * their inventories are written for a single facing, so a set of eight is eight generations, never
 * one sheet asked for eight of everything.
 *
 * It sits on the sheet rather than beside the mode because one series holds both kinds: the
 * character's directional pairing is a multi-view core followed by a run-list articulation sheet,
 * and anything keyed on the mode alone has no way to answer for both.
 */
export type SheetFacings = 'run' | readonly [Direction, ...Direction[]];

/**
 * What a size stated for a sheet is a size **of**.
 *
 * The studio's `spriteTargetSize` is one free-text box and it names two different quantities. On a
 * sheet whose components are whole deliverable units — a tile, an icon cell, a glyph, a frame, a
 * façade bay, a parallax band — the size the reader types is one of those components, and the
 * shipped presets say so in the value: `32 × 32 px per tile`, `16 × 16 px per badge`,
 * `96 × 128 px per bay`. On a sheet whose components are the parts one subject is cut into, it is
 * the subject those parts assemble into, and the presets say that too: `48 × 96 px assembled`,
 * `32 × 48 px per figure`, `64 × 64 px per icon cell` on an ITEM part library whose entries are a
 * grip, a shaft and a working end. Every preset in the library falls on one side or the other, and
 * none contradicts its own sheet.
 *
 * **The test is whether the whole has one definite size**, not whether the entries are called parts.
 * A nine-slice set is cut into corners, edges and a centre and it is still `COMPONENT`, because what
 * they assemble into is "a panel at any width and height" — there is no assembled size to state. A
 * tile field, a façade of repeated bays and a parallax band are indefinite for the same reason. A
 * character, a creature, an object, a vehicle and an item each have one, so their part libraries,
 * their directional views and their rigs all state it.
 *
 * **It is declared per sheet rather than derived from {@link ComponentKind}**, which cannot answer
 * it: `structure` covers an OBJECT housing, which is a part, and a BUILDING façade bay, which is a
 * unit its own preset prices individually. Nor is it a property of the category or the sheet mode —
 * `SINGLE_DIRECTION_POSE_LIBRARY` draws a head, a torso and limb variants for a CHARACTER and whole
 * glyphs for a FONT, which is the pairing that made the field mean two things in the first place.
 *
 * `utils/componentTargetSize.ts` is the seam every reader comes through, and it reads this.
 */
export type TargetQuantity = 'COMPONENT' | 'ASSEMBLED';

/**
 * Whether each component of a sheet is a piece that ends where it meets another, or a whole drawing.
 *
 * **It decides which separation rule the prompt states** (issue #402). Section 4's boundary paragraph
 * tells the generator that every entry is "a severed part", never the whole subject, and that it stops
 * at its join; section 0's first item and section 9's joins check say the same. That is the rule for a
 * figure's trunk and limbs, an object's housing and hatch, a tile that butts against the next — and it
 * contradicts a sheet whose entries are the subject itself: a rigid object "drawn whole … never cut
 * into parts", an effect's frames, a portrait's expressions, an icon set, a font's glyphs. A `WHOLE`
 * sheet is told instead that each entry is one complete drawing, apart from every other.
 *
 * **Declared rather than derived.** {@link TargetQuantity} comes close and is a different question: a
 * nine-slice's corners are `COMPONENT`-priced pieces that end at their joins, and a rigid object's
 * views are `COMPONENT`-priced whole drawings. {@link SheetPlan.componentClass} states the answer in
 * prose, which the compiler cannot read.
 */
export type ComponentExtent =
  /** A piece of one assembled whole — a part, a segment, a tile, a band — that stops at its joins. */
  | 'PIECE'
  /** A complete drawing in its own right — the subject in one state or view, a frame, a glyph, an icon. */
  | 'WHOLE';

/**
 * Whether a sheet's components are the parts and views of one subject, or the different members of one
 * set.
 *
 * **It decides which rule the identity-consistency section states.** That section told every sheet its
 * components were "the same single subject" and held its silhouette, its colour blocking and its
 * material constant across all of them — and, across a series, that a component on another sheet must
 * "read as the same object". That is the rule for a figure's limbs, a vehicle's views, an effect's
 * frames and a building's modules, and the opposite of what an icon sheet asks: each entry is a
 * different icon whose own colour outranks the set's. A `ONE_SET` sheet is told instead what its
 * members share — edge, rendering, light and palette use — and that what tells one member from the
 * next is never held constant. Section 1's identity lock reads it too: a set's earlier sheet drew
 * other members of the set, never "the same individual".
 *
 * **Declared rather than derived, and a different question from {@link ComponentExtent}.** A rigid
 * object's views are `WHOLE` and `ONE_SUBJECT`; a nine-slice's corners are `PIECE` and `ONE_SUBJECT`,
 * being one frame cut up; an icon set is `WHOLE` and `ONE_SET`; and a terrain blend set's tiles are
 * `PIECE` and `ONE_SET`, being two materials by design. Nor is it the category's: INTERFACE's state
 * library is a kit of different widgets, while its nine-slice is the pieces of one frame.
 */
export type SheetIdentity =
  /** Every component is a part, a view, a state or a frame of one subject, which they all hold constant. */
  | 'ONE_SUBJECT'
  /** Every entry is a different member of one set, sharing a manner of drawing rather than a design. */
  | 'ONE_SET';

/**
 * How each component of a sheet is oriented relative to the one camera the sheet states.
 *
 * **It decides what the CAMERA section says, and whether it states a yaw at all.** That section held
 * every component at the sheet's object yaw — "Front — object yaw 0° … both sides are edge-on" — and
 * called a component "turned off it because the piece reads better that way" a defect. That is the
 * rule for a figure's trunk, a vehicle's views and an object's states, which are one subject turned
 * beneath one camera. It is the wrong rule for an icon set, whose entries are different subjects: a
 * potion reads best upright, a sword laid corner to corner, a map pin turned to the isometric grid,
 * and ICON offers three-quarter and isometric styles and a diagonal *Subject Framing*. And it is the
 * wrong rule for the overlay pieces the engine lays over a finished icon in screen space, which have no
 * yaw and must take no projection: a square ring drawn under an isometric camera comes back a diamond.
 *
 * A sheet that is not `SHEET_YAW` drops the subject's own left and right, the one-sided-feature
 * default, the yaw block and the primary assembly direction, and section 0's precedence order drops
 * the object orientation and pivot compatibility, which mean nothing there.
 *
 * **Declared rather than derived, and a different question from {@link SheetIdentity}.** A font is one
 * set drawn square to a front camera, and a terrain blend set is one set laid flat under whatever camera
 * the map uses; both are `SHEET_YAW`. Only a run plan may declare anything else: a sheet of views turns
 * one subject to each of its yaws by definition, which is why {@link ViewSheetPlan} narrows the field.
 */
export type ComponentOrientation =
  /** Every component is turned to the object yaw, or each of the yaws, the sheet states. */
  | 'SHEET_YAW'
  /** Each entry's subject is posed for its own clearest read beneath the one camera the sheet shares. */
  | 'OWN_POSE'
  /** Every component is a flat shape lying in the picture plane, square to the screen, with no camera angle. */
  | 'PICTURE_PLANE';

/**
 * What the SUBJECT section describes, relative to the components a sheet draws.
 *
 * **It decides how the SUBJECT section introduces its list, and what it says the list governs.** That
 * section called itself "the sole authority for the subject's design" and closed "Do not infer props,
 * weapons or equipment from the role: if it is not listed above, it does not exist" — the rule for one
 * designed subject, and untrue above an icon sheet whose sixteen entries each state a design the list
 * never mentions, and whose "role" field is a display size. On the overlay sheet the list is not even
 * about the components: it describes the icons the pieces are laid over, and a cooldown wedge told that
 * every listed material is "painted onto" it came back in forged steel and oiled leather.
 *
 * **Declared rather than derived.** {@link SheetIdentity} comes close and is a different question: a
 * font is one set whose list is the typeface every glyph is drawn in, so it is `ONE_DESIGN`; an icon
 * sheet is one set whose entries carry their own designs, so it is `SHARED_BY_SET`.
 */
export type SubjectScope =
  /** The list is the whole design every component draws, and nothing it does not state exists. */
  | 'ONE_DESIGN'
  /** The list states what every member of the set shares; each member's own design is its entry. */
  | 'SHARED_BY_SET'
  /** The list describes the set the components are laid over, and never the components themselves. */
  | 'LAID_OVER';

/**
 * In what position this sheet's inventory draws each part that moves.
 *
 * **The statement that relates a plan's entries to the rig section beside them.** `rigMode` decides
 * whether section 5 asks for a cut-out rig, and a cut-out rig's first rule is that every piece is
 * drawn in its neutral rest orientation, straight along its own long axis and never pre-bent. A pose
 * library, an articulation sheet and a part library each ask for the opposite in section 4 — `Upper
 * arms: neutral lowered, forward-diagonal, raised`, `Access panel, lid or hatch: closed, part-open,
 * fully open`, `Turret, weapon or working mount: stowed, traversed, elevated` — and nothing related
 * the two, so the pairing compiled: section 4 requiring the orientations, section 5 forbidding them,
 * and section 9 auditing for "straight and unposed". One prompt disagreeing with itself, which the
 * generator then resolves however it likes.
 *
 * It is a property of the *sheet* and not of the mode, which is why it could not be another row of
 * the rig table `rigModes.ts` used to key on `DirectionalMode`: a CHARACTER on
 * `CORE_DIRECTIONAL_VARIANTS` draws a trunk at each chosen yaw on its first sheet and thirty-four
 * limb variants on its last, so one mode holds both answers.
 *
 * **Its reader asks the question of a whole series**, though, because a pairing is one deliverable
 * whose sheets assemble together — `resolveRigMode` argues that, and it is why the character
 * pairing above answers as its articulation sheet does rather than sheet by sheet.
 *
 * **It is declared rather than derived**, for the reason {@link ComponentEntry.parts} is: reading
 * the answer out of an entry's prose or its part names would put the plan's rig at the mercy of its
 * wording, and `Feet: flat planted, forward-step/heel-strike, rear-step/toe-off` is three positions
 * of one part where `Floor ×4: one base tile and three low-frequency variants` is four different
 * tiles.
 *
 * **A view is not a position.** The directional plans draw one head at each yaw section 3 lists,
 * which is the camera turning rather than the part, so they answer `'UNSTATED'` — and that is what
 * keeps a cut-out rig's trunk drawable at every facing of a chosen set.
 *
 * The answer is about the inventory alone, so a category that articulates about nothing still gives
 * a truthful one — a BUILDING entrance module is drawn closed and open, and an INTERFACE button body
 * in four states. It changes nothing there: `resolveRigMode` does read it for every category, and
 * the `supportsRigMode` guard beside it is what makes the answer `NONE` regardless, because
 * `CATEGORY_RIG_MODES` has already settled that those sheets carry no rig at all.
 */
export type InventoryPosing =
  /** A part that moves appears once per position or state it takes: the artwork settles the motion. */
  | 'PER_POSITION'
  /** Every part that moves appears once, at rest: a rig settles the motion, and section 5 says how. */
  | 'AT_REST'
  /** No part is drawn twice for a position it takes, so the inventory settles nothing about motion. */
  | 'UNSTATED';

/**
 * How one sheet's **assembly failure** — its pieces drawn already put together — is forbidden in the
 * three sections of the prompt body that state it.
 *
 * **The sheet's rather than the category's, and BACKGROUND is why** (issue #278). These forms name the
 * pieces themselves — the bands stacked, the tiles laid, the pieces fitted — and BACKGROUND's two
 * sheets share no such noun: its parallax set draws nine bands and its layer library draws none, so a
 * per-category record told the layer library not to draw “the bands stacked into the finished scene”.
 * BUILDING and INTERFACE had the same split in a milder form. BUILDING's record named both of its
 * deliverables at once, so its module library and its directional views were told not to draw a laid
 * stretch of the tiles neither sheet has; INTERFACE's named only the assembled screen, which left the
 * nine-slice set's own failure — a panel drawn with its pieces already fitted together — unnamed. The
 * two terms the wrappers carry stay on `CategoryAssembly`, which says why they can.
 *
 * **The three forms are not one sentence spliced three times, and that is the point of having three
 * fields.** Section 4's is an *instruction* about what not to draw, section 8's an *exclusion* listed
 * beside the shadows and the text, and section 9's a *check the reader performs* against the delivered
 * image. `CATEGORY_AUDIT_TEXT` records what the third of those costs when its nouns are left
 * unqualified — an audit reading "no exhaust" failed a VEHICLE sheet on a component section 4 required
 * — so each form is worded for the job it does and none is derived from another.
 *
 * **A form may use a word `CategoryAssembly.negatives` may not.** A negative prompt reads a phrase word
 * by word, so a weighted `frame` suppresses every entry on an EFFECT sheet, where “the frames overlaid
 * into one composited picture” is a clause stating a relation between them — and banning that relation
 * bans nothing the sheet requires.
 */
export interface AssemblyFailure {
  /**
   * Section 4's closing instruction, filling `[DEFINE:CATEGORY_ASSEMBLY_INSTRUCTION]` — a whole
   * sentence, ending the paragraph that has just said not to merge, substitute, pad or omit.
   *
   * **It names the drawing, never the capability**, because section 6 asks this same component set to
   * assemble cleanly into the finished thing and one prompt may not disagree with itself. So the
   * wording is what the sheet must not *depict* — the parts fitted together — and it deliberately
   * avoids the phrase {@link SheetPlan.assembly} uses for what the set assembles *into*.
   */
  readonly instruction: string;
  /**
   * Section 8's bullet, filling `[DEFINE:CATEGORY_ASSEMBLY_EXCLUSION]` — a noun phrase under "Absent
   * from the image entirely:", sentence case and closed with a full stop like the three fixed bullets it
   * sits among. It is the fourth of the list's six; `CATEGORY_EXCLUSION_TEXT` is the first, and the
   * subject's own free-text exclusions are the conditional last.
   *
   * **It may not restate `CATEGORY_EXCLUSION_TEXT`**, three bullets up the same list. TERRAIN's line
   * carried this claim before this field existed and gave it up when it arrived; a sheet saying the
   * same thing twice in one list in two wordings is what that move exists to prevent — and the distance
   * between the two is what makes it easy to do rather than a reason it could not happen.
   */
  readonly exclusion: string;
  /**
   * Section 9's check, filling `[DEFINE:CATEGORY_ASSEMBLY_AUDIT]` — a lower-case clause completing
   * "Every component stops at its own joins — no entry arrives with a neighbouring piece attached, and
   * …" on a sheet of pieces, and "Every component is one complete drawing, apart from every other, and
   * …" on a sheet of whole drawings (see {@link ComponentExtent}), so it carries no capital and no
   * closing full stop.
   *
   * **Its nouns are qualified**, for the reason recorded on `CATEGORY_AUDIT_TEXT`: this is the one form
   * the reader applies to the delivered sheet component by component, so a bare noun that a component
   * answers to fails the sheet on an entry section 4 required. It may not restate `CATEGORY_AUDIT_TEXT`
   * either — that is the same list's next check but one, with the one-camera check between them.
   */
  readonly audit: string;
}

/**
 * What every sheet states, whichever facings it draws — the half {@link SheetPlan}'s two shapes share.
 *
 * The assembly sentence lives here rather than in a table of its own because it is the same
 * decision as the inventory — a set of floor and wall tiles assembles into a floor field, and a set
 * of limb segments assembles into a stride. Splitting them across two `Record`s keyed by different
 * things is how one of them came to describe a tileset while the other described a character.
 */
interface SheetPlanFields {
  /**
   * What this sheet carries, as the split drawer titles it and the inventory heading names it.
   *
   * Every plan has one, including the single-sheet ones: a run row reading only its facing tells a
   * user working through a rig nothing about what is on it, and a name is the half that does not
   * change between runs.
   */
  readonly name: string;
  /**
   * Prose under the inventory heading, before the first group: how the whole sheet's drawings are laid
   * out, where the groups below share one grid.
   *
   * **ICON's overlay sheets state their grid, cell and placement here**, above the library's headed
   * groups, because a sentence about the whole sheet printed under one group's heading read as that
   * group's. An icon sheet has one unheaded group, so its grid sentence opens that group's intro instead.
   */
  readonly opening?: string;
  readonly groups: readonly ComponentGroup[];
  /** Completes "The component set must assemble cleanly into: …". */
  readonly assembly: string;
  /**
   * Which quantity a target size stated for this sheet names — see {@link TargetQuantity}.
   *
   * It sits beside {@link SheetPlan.assembly} because it is the same fact read a second way: the
   * sentence says what the components assemble into, and this says whether that whole is the thing
   * the reader is pricing. A plan whose assembly names something of no fixed size answers
   * `'COMPONENT'`.
   */
  readonly targetQuantity: TargetQuantity;
  /**
   * Whether this sheet's components are pieces that end at their joins or whole drawings — see
   * {@link ComponentExtent}.
   */
  readonly extent: ComponentExtent;
  /**
   * Whether this sheet's components are one subject's or one set's members — see {@link SheetIdentity}.
   *
   * It sits beside {@link SheetPlan.extent} because both are facts about the inventory as a whole that
   * the compiler reads to choose a paragraph, and neither can be read off the other.
   */
  readonly identity: SheetIdentity;
  /**
   * How this sheet's components are oriented beneath its camera — see {@link ComponentOrientation}.
   *
   * Beside {@link SheetPlan.identity} for the same reason that sits beside the extent: a fact about the
   * inventory as a whole that the compiler reads to choose which paragraphs the CAMERA section states.
   */
  readonly orientation: ComponentOrientation;
  /**
   * What the SUBJECT section describes, relative to this sheet's components — see {@link SubjectScope}.
   */
  readonly subjectScope: SubjectScope;
  /**
   * In what position this sheet draws each part that moves — see {@link InventoryPosing}.
   *
   * It sits beside {@link SheetPlan.targetQuantity} because it is the same kind of statement: a fact
   * about the inventory that a table outside this directory has to read. `rigModes.ts` is that
   * reader, and what it decides is which rigs the sheet can be asked for.
   */
  readonly posing: InventoryPosing;
  /**
   * Section 0's worked example of one consistent scale, in the pieces **this sheet** draws.
   *
   * "One consistent scale across every component" is an abstract rule, and the example after the
   * colon is what makes it land — so the example has to name pieces the sheet actually contains.
   * It was written once, for a character, and reached every category: a vehicle sheet was told to
   * keep a hand in proportion to a torso it has neither of. The repair filed it by category, which
   * is the level above the one it belongs to, and left the same defect on every category with more
   * than one kind of sheet: a CHARACTER directional core draws heads, torsos and pelvises and was
   * still asked for a hand in proportion to a torso, two items above the paragraph telling the
   * generator to draw this sheet's inventory and nothing else.
   *
   * **What a sheet draws is a property of the sheet**, so the example is answered here beside
   * {@link SheetPlan.assembly}, which is the same kind of statement for the same reason. `utils/sheetPlans.test.ts` grounds each one in its own plan's
   * entries, as `sheetPlans/landmarks.test.ts` grounds a sheet of views' landmark in its own.
   *
   * **Two shapes, and which one a sheet takes is decided by whether its components are pieces of
   * each other.** Most name the smallest and the largest piece the sheet draws — a fitting against
   * the body it is mounted on. The sheets whose components are *not* parts of one another — an
   * effect's frames, a portrait's expressions, an icon family, a font's glyphs, a blend set's tiles
   * — have no such pair, so what has to hold instead is that the repeats agree, and each of those
   * states that. Of those, only the icon sheets draw every member to one square rather than to one
   * scale, which {@link SheetPlan.fit} declares.
   *
   * It reads on from "One consistent scale across every component: ", so it is a lower-case clause
   * with no trailing stop.
   */
  readonly scaleExample: string;
  /**
   * What section 2's `RETRO_16_BIT` profile states the height of on this sheet — "… is roughly 64–96
   * pixels tall".
   *
   * The profile was written once, for a character, and read by all thirteen categories: a FONT sheet
   * of twenty-six glyphs and a TERRAIN blend set of twenty-three tiles were each told the height of a
   * full figure, which is an instruction with no referent on either. That is the defect
   * {@link SheetPlan.scaleExample} removed from section 0.
   *
   * **The sheet's rather than the category's, and BACKGROUND is why** (issue #275). The unit was held
   * per category, and BACKGROUND has no noun true of both of its sheets: its parallax set draws nine
   * bands and its layer library draws none, so `one parallax band` measured a panel with no band on
   * it. No piece is safe on both either — the focal landmark is on each inventory, and the *Focal
   * Landmark* field offers `No Landmark`.
   *
   * **One answer per series, which is the half of the old argument that still holds.** A profile is
   * chosen once and every sheet of a series is generated under it, so a unit that changed between the
   * sheets of one deliverable would state sheet one's height of a wall bay and sheet two's of a floor
   * tile — two scales for one building, which is exactly the disagreement section 0's rule exists to
   * stop. A series is one (category, mode) pairing and a batch never spans two modes, so two sheets
   * that can never share a batch are free to name different units. `sheetPlans.test.ts` holds both
   * halves: every sheet of a series names the same unit, and every word of that unit is written
   * somewhere in the series' own sheets or in the category's selector label — the label being the only
   * place `creature` and `building` are written, as `sheetsProseFor` in `src/test/categoryProse.ts`
   * records. That is also why a unit need not be drawn on *this* sheet — FONT's lower-case sheet is
   * set against the cap height its capitals sheet draws.
   *
   * **The six categories whose components are parts of one subject take `a full X`**, which is
   * CHARACTER's own shipped wording and not a form chosen fresh. The alternative, `the whole X`, echoes
   * the exclusion those categories already carry — "The vehicle itself, whole or partly built" — and a
   * scale reference that reads back as the prohibition beside it is the collision
   * `the finished scene` would have been for BACKGROUND, whose sections 4, 8 and 9 each forbid drawing
   * it by that name. A height in pixels of the whole fixes how large its pieces are without fixing how
   * the page is laid out.
   *
   * **Neither share rung takes it**, for the reason `shareText` in `promptText/renderStyle.ts` records,
   * and **nor does `CUSTOM`**: its assembled wording points at the stated size, which names the
   * assembly on every sheet that reaches it, and the layer library is the sheet where that assembly
   * (a screen) and this unit (a piece of one) part company.
   *
   * It completes "… is roughly 64–96 pixels tall", so it is a singular noun phrase carrying its own
   * article, with no leading capital and no trailing stop.
   */
  readonly scaleUnit: string;
  /**
   * What every entry of this sheet is, as section 4's guard and section 9's category check each open
   * by saying — “Every entry below is …” and “Every component is …”.
   *
   * **The sheet's rather than the category's, and BACKGROUND is why** (issue #278). Both sentences were
   * written per category, and BACKGROUND's called every entry “a band of this one backdrop, or a loose
   * piece laid over one” above a layer library that draws no band — so the guard over that inventory
   * placed its sky, its masses and its edge occluders in neither class, which is what its next sentence
   * calls “an error in this specification, not an instruction to follow”. Two other categories named a
   * class one of their sheets does not hold, in the milder form of a disjunction with an empty half:
   * BUILDING's “structural or tile component” over a module library and directional views that hold no
   * tile, and TERRAIN's “ground tile or a landform piece” over a blend set that holds no landform piece.
   *
   * **One phrase for both sentences**, because they state one fact and two wordings of it are what
   * drift. Each category's record still writes the rest of both — what would not belong, and the check
   * that category's deliverable needs — because that part is true of every sheet the category has.
   *
   * It completes both openings and stands before the additions exemption, so it is a noun phrase with
   * no leading capital and no trailing stop. `sheetPlans/sheetClaims.test.ts` fails on a word in it, or
   * in {@link SheetPlan.assemblyFailure}, that names a piece only another sheet of the category draws, a
   * piece the sheet leaves off for a subject declining any of its category's absent options, or a component
   * kind no entry of the sheet has; `utils/promptCompiler.test.ts` pins the compiled wording wherever a
   * category's sheets differ in it.
   */
  readonly componentClass: string;
  /**
   * How this sheet's assembled whole is forbidden in sections 4, 8 and 9 — see {@link AssemblyFailure}.
   *
   * It sits beside {@link SheetPlan.assembly} because it is the other half of the same statement: that
   * sentence is what the pieces must be *able* to build, and these forms are the drawing of it the sheet
   * must not carry.
   */
  readonly assemblyFailure: AssemblyFailure;
  /**
   * A declinable attribute this sheet's components carry none of, because another sheet of its series
   * draws its pieces in it — ICON's `clothing`, the *Overlay Style*, which the overlay sheet draws every
   * piece in and every icon sheet leaves off its icons for the engine to lay those pieces on at runtime.
   *
   * **Declared rather than derived**, because what the entries say cannot answer it. Section 1's paint
   * rule says every applied attribute is painted onto the component it sits on, and a sheet whose
   * entries bind none of the attribute is usually a sheet that paints it — a vehicle's directional
   * views paint the cladding its part library draws as panels. Only the plan knows that its icons are
   * drawn bare, so it says so here, and section 1 then excepts the attribute in those words
   * (`CLOTHING_DRAWN_ELSEWHERE`), which hold only where a sibling's entries are `'DRAWN_IN_IT'`.
   * `sheetPlans.test.ts` holds a plan declaring it to a series in which another sheet does draw in the
   * attribute and this one does not.
   *
   * **`clothing` alone**, because it is the one attribute section 1's paint rule is about and so the
   * one the compiler has a sentence for; a second key would be a declaration nothing reads.
   */
  readonly drawnElsewhere?: 'clothing';
  /**
   * That every component of this sheet is a square tile painted to its edge, carrying its own backdrop
   * — so the background the CONTRACT section fixes is only the gutters between tiles (R5 of
   * `docs/todo/done/icon-catalogue.md`).
   *
   * **Declared by the full-bleed icon sheets alone.** Section 0 calls the background "uniform", with "no
   * gradient, texture, vignette", and ICON's exclusion line bans scenery backgrounds; read over a
   * painted square, both forbid the backdrop the look exists to draw. This field opens the
   * `OWN_BACKDROP` block that says the backdrop belongs to the component and the key fills only the
   * gutters, switches ICON's exclusion and audit text to their square wording, and takes
   * `gradient background` out of the Qwen and Stable Diffusion negatives (R13). ICON's guard follows
   * the look through the sheet's `componentClass` instead, since it bans no background.
   *
   * **Never the overlay sheet, under either look.** Its pieces are laid over a finished tile by the
   * engine, so each has to stay open around its own shape: a veil or a ring arriving with a backdrop
   * would hide the icon it is laid on.
   *
   * **Not TERRAIN either, though a ground tile is painted edge to edge.** A ground tile has no subject in
   * front of a backdrop: the whole square is the ground, and its edges are the seams its neighbours meet,
   * which TERRAIN's own plans state. A block calling part of it a soft backdrop "never a scene" would
   * contradict the material the tile is, and the background item already fills only the space between
   * tiles there.
   *
   * **`OWN_SQUARE` alone**, because the square is the one shape a declarer draws; a second value would be
   * a declaration nothing reads.
   */
  readonly backdrop?: 'OWN_SQUARE';
  /**
   * That every component of this sheet is drawn to one square of the same size, whatever it depicts —
   * rather than to one scale, at which a small thing stays small beside a large one.
   *
   * **It decides how section 2's two share rungs state their share** (audit finding P10). They said the
   * largest component occupies a share of its cell and every other is drawn to that same scale, which is
   * the rule for a figure's pieces, a font's glyphs and an effect's frames — a hand stays smaller than its
   * torso, a full stop smaller than a capital. An icon set is the opposite: a coin and a sword each fill
   * their square to the one margin the set keeps and *Subject Framing* states, and a coin drawn at a
   * sword's scale is a speck. A declaring sheet is told instead that every component is drawn to one
   * square of one size, which occupies the share.
   *
   * **Declared rather than derived, and narrower than {@link SheetIdentity}.** `ONE_SET` covers a font, a
   * blend set, a backdrop's layers and an interface kit, all drawn to one scale; and the agreement shape
   * of {@link SheetPlan.scaleExample} covers an effect's frames, which grow and shrink at one scale. Only
   * ICON's sheets draw each member to a square of its own, the overlay pieces included, since each is
   * drawn to the square of the icon it is laid over.
   *
   * **`SAME_SQUARE` alone**, for the reason {@link SheetPlan.backdrop} gives: the other answer is the
   * absence, and a second value would be a declaration nothing reads.
   */
  readonly fit?: 'SAME_SQUARE';
  /**
   * That the engine applies the opacity and blending of this sheet's components, so every one of them is
   * drawn opaque at full strength (audit finding P8).
   *
   * **Every overlay sheet's, under both looks.** Its disabled veil, cooldown wedge, highlight halo and rarity
   * glow are translucent in use, and were asked for as a veil and a glow on an opaque key colour, beside
   * section 0's rule that no part of a component comes near that colour — a soft glow fading into a white
   * key cannot keep clear of it, and a half-transparent veil keyed off a field is half lost. A declaring
   * sheet is told in section 0 that each piece is drawn opaque, a veil or a wedge as one solid shape and a
   * glow as stepped bands with hard edges, and that the engine applies the opacity; the self-audit checks
   * it, and section 7's glow exclusion asks a named glow for the same hard edge.
   *
   * **On a transparent background too.** Real alpha could be delivered there, but the engine applies its
   * own opacity to the piece, and a piece arriving already faded would be faded twice, and come back from
   * the quantiser as a fringe of half-keyed pixels. So the rule is one rule, and section 0 says the alpha
   * channel is fully opaque on every component.
   *
   * **`ENGINE_APPLIED` alone**, for the reason {@link SheetPlan.backdrop} gives.
   */
  readonly opacity?: 'ENGINE_APPLIED';
  /**
   * That every component of this sheet is a tint mask: drawn in neutral greys alone, each colour the
   * prompt names drawn as its lightness, for the engine to multiply a team or faction colour over at
   * runtime (audit finding M1).
   *
   * **An ICON icon sheet's, where the roster asks for one** (`IconRoster.colourMode`). Section 1 states
   * it beneath the colours it lists, so the set's colours and an entry's own become values rather than
   * hues and the prompt never asks for a colour and a grey at once; the inventory's colour sentence and
   * the self-audit say the same. The overlay sheet never declares it, because its pieces mark an icon's
   * state rather than its side, and are drawn in the colours section 1 gives them.
   *
   * **`ENGINE_MASK` alone**, for the reason {@link SheetPlan.backdrop} gives.
   */
  readonly tint?: 'ENGINE_MASK';
  /**
   * That this sheet draws a frame or a border as part of a component, so Midjourney's `--no` may not
   * name either (audit finding T2) — the per-sheet half of `FRAME_IS_A_COMPONENT`, which answers for a
   * category whose every sheet draws one.
   *
   * **An ICON overlay sheet holding the selected ring, the highlight halo or the rarity glow declares
   * it**, because those are edges round a square by construction; an overlay sheet the cut leaves
   * without them declares it only where one of its own entries names a frame. **An icon sheet declares it where an entry names a frame or a border**
   * (`namesAFrame`) — a map pin's dashed border, a portrait in a gilded oval frame — and on every other
   * icon sheet the plate and frame a generator adds are negated like any decorative surround.
   *
   * **`DRAWN` alone**, for the reason {@link SheetPlan.backdrop} gives.
   */
  readonly frames?: 'DRAWN';
  /**
   * That this `'run'` sheet appends none of the subject's additional anatomy, even where it opens its
   * series (`anatomyFacingsFor`). A run sheet that does not declare it appends the anatomy where it is
   * the first sheet of its series, the trunk every other run series opens on.
   *
   * **Every ICON sheet declares it.** An icon sheet draws none of the reader's *Extra Overlay Pieces*,
   * and an overlay sheet lists the share of them it draws among its own entries, in a group marked
   * {@link ComponentGroup.additional} (audit finding T6, and the overlay sheet's cells): the library and
   * the extras are cut across the overlay sheets as one run, so no sheet appends the whole field.
   *
   * **Declared on each sheet rather than found by walking the series**, because `anatomyFacingsFor` is
   * asked on every compile, count and slot list, and a series walk there slowed every ICON prompt.
   */
  readonly anatomy?: 'ELSEWHERE';
  /**
   * How many cells each way this sheet's square grid is laid out in, where that is fixed whatever the
   * sheet holds — so the native-grid scale is fitted to those cells rather than to the drawings (audit
   * finding T5), and the Quantise tab reads the grid's step where the sprites give none to measure.
   *
   * **An ICON icon sheet declares `ICON_GRID_COLUMNS`**, because it states one cell, 1/4 of the sheet's
   * width each way, on every sheet of a series. Fitted to its own drawings instead, a sheet of two asked
   * a pixel-art icon to be drawn wider than that cell, and two sheets of one set at different scales.
   * The grid rather than its count, because a step is the sheet's side over the cells each way, which a
   * count of cells does not say.
   *
   * **ICON's overlay sheets declare it too**, so they take the icon sheets' grid and scale, and the
   * Quantise tab reads their pieces cell by cell ({@link SheetPlan.placement}).
   */
  readonly cellGrid?: number;
  /**
   * That each component is drawn at its place on the thing it is laid over, one to a cell of
   * {@link SheetPlan.cellGrid}, and what that place is measured against.
   *
   * - `WITHIN_TILE`: the Quantise tab places a piece against the tile square every icon of the set is
   *   drawn to, centred in the cell at the share section 2 states (`TILE_SHARE`), and maps that square
   *   onto the file, as the icons' *Fill square* cut does. ICON's overlay sheets under the full-bleed look.
   * - `WITHIN_CELL`: it places a piece against the whole cell, a square of the cell's side, and maps the
   *   cell onto the file, as the icons' *Scale evenly* cut does. ICON's overlay sheets under the isolated
   *   look.
   *
   * Either way the prompt draws each piece within that centred share of its cell, where it sits over
   * the icon, so section 2's one square holds on every overlay sheet.
   *
   * **Why the overlay sheet needs it.** A corner badge drawn in its corner of a square with no backdrop
   * was cut to its own bounding box, and every cell anchor then centred it, so the mark lost its corner.
   * Placed in a stated cell, the Quantise tab finds the cells from the gaps between the pieces
   * (`cellLattice`) and keeps each piece where it was drawn (`SpriteFit` `IN_PLACE`). Rejected without
   * a `cellGrid` by `sheetPlanValidation`, because a place in a cell needs a cell.
   */
  readonly placement?: 'WITHIN_CELL' | 'WITHIN_TILE';
}

/** A sheet drawn to one facing per generation — see {@link SheetFacings}. */
interface RunSheetPlan extends SheetPlanFields {
  readonly facings: 'run';
}

/** A sheet of views, drawing its pieces at each facing of the tuple — see {@link SheetFacings}. */
export interface ViewSheetPlan extends SheetPlanFields {
  readonly facings: readonly [Direction, ...Direction[]];
  /** A sheet of views turns its pieces to each of its yaws, so it is never posed any other way. */
  readonly orientation: 'SHEET_YAW';
  /**
   * Which end of each piece this sheet draws at several yaws is its front, and which its rear — what
   * section 3 states as the evidence that a view turned rather than was redrawn.
   *
   * A generator cannot check that a component rotated unless it knows which part of it points
   * forward, and "front" is not the same landmark for a creature, a doorway and a pistol. So the
   * sentence is written for the pieces, never generically: "its forward-facing surface" is precisely
   * the loose wording that let three views face the same way.
   *
   * **It is the sheet's, not the category's** (issue #286). It was a record keyed by category, and a
   * category's sheets stopped sharing their pieces once a base could choose them: an octopus's
   * directional core was told which end of a body and a hindquarters leads above an inventory of heads
   * and mantles, and a rotorcraft's which end of a drive unit and a turret leads above rotors and
   * pylons. A sentence naming a piece its own inventory does not list is a rule the generator has
   * nothing to attach, so `sheetPlans/landmarks.test.ts` grounds every piece it names in the sheet's
   * own prose.
   *
   * **Only a sheet of views carries one**, because the block it fills is gated on a sheet covering
   * more than one facing, which a run never does. So the type asks for it exactly where it can be
   * read, and a category with no sheet of views — a tile set, an effect, a glyph — has no sentence to
   * write and none to leave standing as filler.
   */
  readonly landmark: string;
}

/**
 * One sheet: what it asks for, how many facings it draws, and what its components must assemble into —
 * a run or a sheet of views, told apart by {@link SheetFacings}.
 */
export type SheetPlan = RunSheetPlan | ViewSheetPlan;

/**
 * Every sheet one (category, sheet-mode) pairing takes, in the order they are generated.
 *
 * **A pairing is a series because a sheet has a ceiling and a deliverable does not.**
 * `PRACTICAL_COMPONENT_CEILING` is a fact about what one generation returns before it starts merging
 * and dropping pieces, so anything larger has to arrive as more than one image — and until this type
 * existed, the only thing a plan could do when it outgrew a sheet was shrink. That is what pinned
 * the directional core at three views: a CHARACTER at forty-three components had no headroom, and
 * three views is the most a single sheet could hold, which is also the only set of views that cannot
 * reach the camera-facing one.
 *
 * A non-empty tuple, so the first sheet is a `SheetPlan` rather than a `SheetPlan | undefined` —
 * every pairing produces at least one sheet, and a series that produced none would be a plan that
 * asks for nothing.
 */
export type SheetSeries = readonly [SheetPlan, ...SheetPlan[]];
