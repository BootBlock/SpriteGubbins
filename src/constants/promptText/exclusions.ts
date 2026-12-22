import type { SheetPlan } from '../../types/components.ts';
import type { SubjectCategory } from '../../types/subject.ts';
import { kindsIn } from '../../utils/sheetPlanValidation.ts';

/**
 * Whether this sheet lists a piece meant to repeat against its own copy — a `tile`.
 *
 * BACKGROUND's seam and landmark clauses are rules about such a piece, and only its parallax set lists
 * one: every band there is a tile, and nothing on the layer library is. Written unconditionally, both
 * clauses named a band on a sheet that draws none (issue #278). Read from the entries through
 * `kindsIn` rather than declared beside them, as `planDraws` reads its answer, so a plan that
 * gains or loses a looping piece changes what the two sentences say in the same edit.
 */
export const listsRepeatingPieces = (plan: SheetPlan): boolean => kindsIn(plan).includes('tile');

/**
 * What ICON's exclusion line bans in place of backgrounds on a sheet of full-bleed squares — the
 * scenery a backdrop must not become, and the edge nothing may cross or be drawn along.
 */
const ICON_SQUARE_SCENERY_BAN =
  'Any scene, environment, horizon, ground plane, floor tile, terrain or sky behind a subject, and any scenery beyond a square’s own backdrop; anything crossing a square’s edge, and any frame, border or bevel drawn along it';

/**
 * What the exclusions section bans, per category, stated for one sheet.
 *
 * This used to be one static line naming "backgrounds, environments, ground planes, floor tiles,
 * terrain, sky, props and scenery" for every sheet — including a building tileset, whose entire
 * inventory *is* floor tiles. That prompt required floor tiles in section 4 and prohibited them in
 * section 8, and a generator resolving the contradiction either way produced a sheet the other half
 * of the prompt called a failure.
 *
 * So the environment ban is stated by the categories for which an environment really is scenery, and
 * BUILDING and TERRAIN ban the things that are foreign to *them* instead. Same mechanism as the
 * inventory: the category owns its own rules rather than inheriting another's.
 *
 * **The background a line bans is always scenery, and the line says so** (issue #412). The lines opened
 * with a bare “Backgrounds” beneath “Absent from the image entirely:”, and section 0 requires a uniform
 * keyed field: read to the letter, the sheet's own background was excluded, and section 8 outranks what
 * the rest of the prompt describes.
 *
 * **Each line is handed the sheet, and one of them reads it.** What is foreign to a category is true of
 * every sheet it has, so twelve lines ignore the argument. BACKGROUND's closes with a clause about bands
 * meant to loop, and one of its two sheets draws no band — see {@link listsRepeatingPieces}.
 */
export const CATEGORY_EXCLUSION_TEXT: Readonly<Record<SubjectCategory, (plan: SheetPlan) => string>> = {
  CHARACTER: () =>
    'Scenery backgrounds, environments, ground planes, floor tiles, terrain, sky, scenery, architectural modules, and any prop or equipment section [SEC:SUBJECT] does not name.',
  CREATURE: () =>
    'Scenery backgrounds, environments, ground planes, floor tiles, terrain, sky, scenery, architectural modules, riders, handlers and any harness section [SEC:SUBJECT] does not name.',
  OBJECT: () =>
    'Scenery backgrounds, environments, ground planes, floor tiles, terrain, sky, scenery, and any character, creature or hand interacting with the object.',
  ITEM: () =>
    'Scenery backgrounds, environments, ground planes, floor tiles, terrain, sky, scenery, and any character, creature or hand holding the item.',
  // No environment ban: this category's components *are* the environment. What is foreign to a
  // building sheet is the inhabitants and their belongings, so those are what it excludes.
  BUILDING: () =>
    'Characters, creatures, vehicles, loose props and clutter; sky, distant landscape and any backdrop behind the structure; and cast shadow onto the ground.',
  // The road surface is named alongside the ground plane because it is the one a vehicle attracts:
  // asked for a tank, a generator that has resisted every other backdrop will still lay a strip of
  // tarmac under the tracks. The motion and exhaust ban is this category's own: both are drawn
  // *outside* the vehicle's silhouette, so either one turns an extractable component into one that
  // bleeds past its cell.
  VEHICLE: () =>
    'Scenery backgrounds, environments, ground planes, road or runway surfaces, terrain, sky, scenery; any driver, pilot, crew or passenger; and any exhaust plume, dust trail, wake, motion blur, speed line or weapon effect.',
  // The *source* is this category's own hazard, and it is the one every other category never has:
  // asked for a muzzle flash, a generator draws the gun behind it; asked for an impact spark, it
  // draws the thing being hit. Neither is scenery, so the environment ban would not have caught it.
  // Note what is deliberately absent here — no ban on glow, emission, sparks or "effects", which
  // VEHICLE's line carries in as many words and which would forbid this sheet's entire subject.
  //
  // **Section 8's own static line had to give way for the same reason**, and that edit is part of
  // this category rather than incidental to it: it read "…glow bleeding beyond a component's
  // silhouette, particle effects", which was true of six categories and became false the moment a
  // seventh could ask for a spark shower in section 4 and be told in section 8 that particle effects
  // were absent from the image entirely. It was qualified to "any particle effect the inventory in
  // section 4 does not name", the same repair VEHICLE's audit line took, which left the ban exactly as
  // strong for the six whose inventories name none. It now reads two ways (audit finding P7): a glow
  // or particle effect "that neither section 1 nor the inventory in section 4 names" — section 1 read
  // apart from its *Overlay Style* line where another sheet draws its pieces in that style — and, on
  // the overlay sheet, whose section 1 describes the icons beneath it, one "that the inventory in
  // section 4 does not name", or that its *Overlay Style* line names, since that line is the style the
  // sheet's own pieces are drawn in (audit finding O1). Either way a named one belongs to its component
  // and ends at a hard edge with it.
  //
  // **Every noun in the source ban is bound to its own relation, and the closing sentence names the
  // effect types that collide with one.** The ban began as a seven-noun list with a single modifier
  // trailing all of it — "any character, creature, hand, weapon, muzzle, projectile or object the
  // effect plays against or issues from" — which is the weakest attachment English offers, and this
  // is the category that cannot afford it: an effect is usually *named after* what it comes out of,
  // so four of the nine `Effect Type` options this app offers share a word with that
  // list. `Muzzle Flash / Discharge` against "muzzle", `Slash / Weapon Trail` against "weapon",
  // `Projectile Body & Trail` against "projectile", and `Environmental Ambience` against
  // "environments" at the head of the line. Section 1 is the sole authority for the subject's
  // design, so a reader matching on the noun finds the subject itself named in the exclusions —
  // and section 8 now closes by saying an attribute above that names an excluded element is already
  // overruled, which is the instruction that reading was previously missing.
  // `exclusions.test.ts` derives those four from the pool rather than listing them, so a tenth
  // option named after a banned noun fails the build until this sentence names it too.
  //
  // **The closing sentence answers each of the four on its own ground**, which is why it is two
  // clauses rather than one. Three are named after a *source* and are rescued by saying the source
  // is what is absent; `Environmental Ambience` is not — it collides with "environments" in the
  // scenery clause at the head of the line, which bans a backdrop rather than a source, so a single
  // "never its source" would have named it and then answered a question nobody asked.
  EFFECT: () =>
    'Scenery backgrounds, environments, ground planes, floor tiles, terrain, sky, scenery; whatever the effect issues from or lands on — character, creature, hand, weapon, muzzle, launcher, projectile or struck surface; any damage number, health bar, cursor or other interface element; and any lens flare. A muzzle flash, weapon trail or projectile body is the effect itself and is drawn, never the source it is named after; an environmental ambience is the drifting motes, never the setting they drift in.',
  // The lettering ban is this category's own, and it is the one exclusion here that repeats section 0
  // deliberately. Every real-world member of this category is labelled, so a generator asked for a
  // button has to be told twice that the words go on at runtime — an atlas with "CONFIRM" baked into
  // a sprite can only ever be used for that one string, in that one language.
  INTERFACE: () =>
    'Scenery backgrounds, environments, ground planes, floor tiles, terrain, sky, scenery; any character, creature or hand reaching for the interface; any gameplay art, portrait or map inside a frame; and any lettering, numeral, caption or legend on a component.',
  // No environment ban either, and for a sharper version of BUILDING's reason: the ground plane the
  // other five categories forbid is this one's entire deliverable. The landmark clause is scoped to
  // tiles meant to repeat, because the feature library's focal outcrop is deliberately distinctive
  // and is placed once.
  //
  // **The composed-landscape clause used to sit in the middle of this line and has moved to the
  // sheet's `assemblyFailure`** — `TERRAIN_ASSEMBLY_FAILURE` in `sheetPlans/terrain.ts` — which supplies
  // the fourth bullet of the list this line opens. What a terrain sheet attracts is a view of the
  // ground instead of separable tiles, and that is this category's assembly failure rather than a
  // second kind of scenery — it was written here only because this was the one record that had a
  // per-category line to write it in. Leaving it in both
  // would have section 8 excluding one thing twice in one list, in two wordings, three bullets apart
  // — which is far enough that neither copy looks like a restatement of the other.
  TERRAIN: () =>
    'Characters, creatures, vehicles, buildings and their fittings; sky, horizon and distant landscape; and, on any tile meant to repeat, a landmark distinctive enough to be recognised twice across a laid field.',
  // The name plate is this category’s own, and it repeats section 0 deliberately for the reason
  // INTERFACE’s lettering ban does: every real dialogue portrait is shown beside a name, so a
  // generator asked for one has to be told twice that the words go on at runtime. The second-person
  // ban is the other one no other category needs — a portrait prompt attracts the conversation it
  // is drawn for, and an over-the-shoulder figure is neither scenery nor a prop.
  PORTRAIT: () =>
    'Scenery backgrounds, environments, ground planes, floor tiles, terrain, sky, scenery; any second person or hand, and anything drawn over the sitter’s shoulder; any prop, weapon or held object entering the crop; any speech bubble, name plate, caption or dialogue box; and any decorative frame, vignette or border around the head.',
  // The lettering ban is stated in full rather than by reference, and it is the sharpest version of
  // it in this record: a stack count, a cooldown and a keybind are the three things a real icon
  // appears to carry and the three an engine draws at runtime. The plate ban is this category’s
  // boundary with INTERFACE — an icon is the mark, and the slot it sits in belongs to the other
  // sheet.
  //
  // **The rescue defers to the inventory rather than listing what it rescues**, and that is the
  // correction rather than the wording. It named a selected ring, a highlight halo and a tier mark:
  // three of the sheet's four overlay families, leaving out the cooldown sweep — which is the one
  // whose banned word, `timer`, the docblock above says the ban was written for. Section 4 orders
  // `Cooldown sweep ×2` and section 8 told the generator to leave a timer out, with the sentence that
  // resolves that collision for its three siblings passing over it. A list can be a proper subset of
  // the plan; a reference cannot, so a fifth overlay piece is covered the moment the plan lists it.
  // `utils/sheetPlans.test.ts` holds the general form: no category's exclusion line may name a
  // component of its own plans, because a line that names one can name all but one.
  //
  // **The figure ban defers to the inventory too** (R4 of `docs/todo/done/icon-catalogue.md`). Exclusions
  // outrank what the subject asks for, so a flat “any hand, character or creature” took the bust off
  // the character panel's icon and would take the hand off every emote. A catalogue entry whose
  // subject is a figure declares `figure`, and the line now bans only the figure no entry names and
  // says outright that a named one is drawn. The input-prompt sentence went with the *Icon Family*
  // option that offered button caps.
  //
  // **The ban on backgrounds follows the sheet's look** (R5 of `docs/todo/done/icon-catalogue.md`). A
  // full-bleed square (`SheetPlan.backdrop`) is painted to its edge, backdrop included, so “Scenery backgrounds”
  // would forbid half of every icon; on that sheet the line bans the scenery beyond each square's own
  // backdrop and anything crossing a square's edge instead, and says the backdrop is no slot plate —
  // which is what keeps the *Explicit Exclusions* option against a plate true under both looks. The
  // overlay sheet declares no backdrop, so its pieces keep the isolated wording under either look.
  ICON: (plan) =>
    `${plan.backdrop === 'OWN_SQUARE' ? ICON_SQUARE_SCENERY_BAN : 'Scenery backgrounds, environments, ground planes, floor tiles, terrain, sky, scenery'}; any hand, character or creature an entry in section [SEC:INVENTORY] does not name, holding or presenting the subject; any slot plate, tooltip or interface panel drawn behind or around a component; and any lettering, numeral, stack count, timer or key name on a component. The lettering ban above is on what a component carries, never on what this sheet draws: an entry the inventory in section [SEC:INVENTORY] names is a component in its own right, and one that is a mark an engine lays over a finished icon is still drawn — clear in its own cell, never applied to an icon here. A hand, face or figure an entry names is part of that icon’s subject and is drawn as the entry describes it.${plan.backdrop === 'OWN_SQUARE' ? ' A square’s own backdrop is part of its icon, never a slot plate or a background scene, and is drawn.' : ''}`,
  // No environment ban, for a third version of BUILDING’s reason: the scenery the other categories
  // forbid is this one’s entire deliverable. What is foreign to a backdrop is the *playfield* — the
  // things a player acts on — and playable geometry is named first because it is the one that costs
  // a bug report rather than a redraw: a ledge painted into the far band is a ledge somebody will
  // try to stand on.
  //
  // **The seam clause reaches only a sheet that lists a band meant to loop** (issue #278). It was
  // scoped in words, to bands meant to loop, exactly as TERRAIN’s landmark clause is scoped to tiles
  // meant to repeat — but TERRAIN lays tiles on both of its sheets, and the layer library draws no band
  // at all, so there the words named a piece the sheet does not have. The clause now follows
  // `listsRepeatingPieces`, and the list closes on the lettering where it does not.
  BACKGROUND: (plan) =>
    `Any character, creature or vehicle drawn at the playfield’s own scale, or near enough the camera to read as an actor rather than as scenery; any platform, ledge, walkway or other geometry a player could stand on or collide with; any pickup, door or interactive object; ${listsRepeatingPieces(plan) ? 'interface, logo and lettering; and, on any band meant to loop, a visible join where it repeats or a landmark distinctive enough to be recognised twice across a scroll' : 'and interface, logo and lettering'}. A bird at distance, a wrecked hull, a derelict station on the horizon and anything else the inventory in section [SEC:INVENTORY] names are scenery, and are drawn.`,
  // The one category whose line ends by *rescuing* something the list it sits in would otherwise
  // take, which is BACKGROUND's move and matters more here than anywhere: this bullet's own list
  // sits three lines above one saying the only lettering permitted is the inventory's, and without
  // the closing sentence a reader meets both immediately before an inventory of ninety-four letters.
  //
  // **Where the caption ban went is the half worth recording.** A draft ended this line with “any
  // caption, key, index number or codepoint written beside a component to name it” — which is
  // exactly what the conditional bullet further down the same list now says, and a list stating one
  // thing twice in two wordings is the duplication `AssemblyFailure.exclusion` is written against.
  // The template's own bullet is the right home for it, because that boundary is the *contract's*
  // rather than this category's.
  FONT: () =>
    'Scenery backgrounds, environments, ground planes, terrain, sky and scenery; any page, card, panel, plate or ruled line drawn behind or beneath a component; any hand, quill, brush or nib drawing the letters; and any decorative flourish, swash or ornament the inventory in section [SEC:INVENTORY] does not name. The characters the inventory names are the subject of the sheet, and are drawn.',
};

/**
 * The exemption a guard and an audit carry for the pieces the subject itself named.
 *
 * Section 4 appends whatever the `additional_anatomy` field holds to the inventory, under the
 * category's own label for it, counted and slotted like every entry above. So a guard reading
 * “every entry below is X” is a claim about a list this record does not wholly write — and it is
 * false wherever that pool offers something which is not X. The field is a combo box, so free text
 * always can be.
 *
 * EFFECT is where that first cost something: a shockwave ring is not a frame, so the unqualified
 * guard called the sheet's last components “an error in this specification, not an instruction to
 * follow”, and the unqualified audit failed the sheet for drawing them. The carve-out was written
 * into EFFECT alone, on the reading that a character's extra horn is still anatomy and a vehicle's
 * extra pod is still a part. That is true of those two options and not of the pools they sit in:
 * `Floating Rune Sigil ×3` and `Mainspring Escapement ×1, Satchel ×1` are CHARACTER's,
 * `Empty Saddle ×1, Stirrup ×2, Rein Strap ×1` is CREATURE's, and `Speaking Mouth Shapes ×4` is
 * PORTRAIT's — which is the one that was reported.
 *
 * So the exemption is available to every category, rather than to the ones somebody has judged to
 * need it. That judgement is what rots: it has to be re-made every time a pool gains an option, and
 * nothing fails when it is not.
 *
 * **It is a function of the sheet, not a sentence the record states.** The block it exempts is
 * conditional — `componentBreakdownFor` appends nothing when the subject named no pieces, and
 * `anatomyFacingsFor` returns `null` on every sheet of a series but the one that draws the pieces —
 * the first, and on ICON none, whose overlay sheets list the pieces in a group of their own under the
 * same label (`drawsAdditionalAnatomy`) — and that is what keeps a tail off the
 * articulation sheets that would have nothing to hang it on. An unconditional clause
 * therefore shipped an exception with no members on the commonest prompt the app composes — the
 * default subject names none — and on every later sheet of a series besides: the character and
 * creature articulation sheets under each of their five direction sets, and the font's three
 * continuation sheets. There §1's line is blanked and the count excludes the pieces, so the sentence
 * told a reader that some entry below is not what it had just said it was, and gave them nowhere to
 * look. `promptValues` passes the label where the sheet lists the block and `null` where it does
 * not, so the sentence is the one this record has always stated unless there is something to
 * except.
 *
 * **It names the heading the reader will actually meet**, which is the category's own label for the
 * field — `#### Extra Expressions — 4`, `#### Attached Modules — 1` — rather than a class the prompt
 * never uses. “Additional elements” read as a cross-reference while the clause was EFFECT's alone,
 * because that is EFFECT's label; it is the label of no other category, and twelve of the thirteen
 * would have been pointed at a name their own prompt does not contain.
 *
 * **It costs the guard nothing it was doing.** What a reader acts on is the sentence after this
 * clause — an entry describing a floor tile or a wall “is an error in this specification” — and the
 * subject's own words are never another category's plan leaking into this one, which is the
 * contamination that sentence exists to catch.
 *
 * **The guard clause is as short as it is because one shipped preset used to pay for it.** It lands
 * in every prompt whose sheet lists the block, and
 * `Side-On Rail Gun Car` — then naming `Towed Trailer Section ×1` — was the only preset in the
 * library sitting near a ceiling: 3,582 estimated tokens against the 3,600 `MAX_BUDGET_SHARE`
 * leaves of Qwen's documented 4,500. A first draft read “apart from the additional elements the
 * subject itself named, which are listed and counted separately at the end”, which measured 3,610
 * and failed `presetCoverage.test.ts`. The tail was the half to drop rather than the exemption:
 * section 4 heads the appended block with that same label and a count, and says outright that the
 * pieces come last, so the clause was restating what the reader meets a little further down the
 * same section. The audit clause was not measured by that preset at all — Qwen declares
 * `deliberates: false`, so section 9 is not in its prompt — and it is the wording EFFECT already
 * carried.
 *
 * **That card now names no attached module, so it emits no exemption and prices nothing.** The
 * change that took the module away is recorded at the preset and at `promptTemplate.ts`: the same
 * five tokens of headroom that sized this clause could not hold a one-sentence addition to section
 * 0, and giving the margin back was the answer rather than sizing a second template wording against
 * the same card. `guardExemption` returns `''` where the sheet lists no block, so with
 * `additional_anatomy` at `NONE` this clause is not in that prompt at all, and the figures above are
 * a record of what was measured rather than a check that still runs.
 *
 * **`guardExemptionBudget.test.ts` measures this clause directly instead** (issue #249), because a
 * preset was only ever an accidental proxy for a constraint about this wording against a ceiling. It
 * compiles every configuration the app composes unprompted with each option its category's pool
 * offers for the field, against every target whose ceiling holds some of the library, and holds the
 * leanest prompt carrying the exemption to the same `MAX_BUDGET_SHARE` allowance. When it was
 * written that was `Vector Flat Keycard Set` with `Spare String ×3`, at 3,274 of Qwen's 3,600.
 * **What it does not do is price this wording to the token.** A clause that grew by the
 * twenty-eight tokens the first draft's tail cost passes, deliberately: the slack is what stops the
 * next wording change being sized against a card, and what fails is growth past it.
 *
 * **The audit clause below is not priced by that test in any sense that could fail**, and the reason
 * is the targets rather than the test. It reaches section 9 only on a target that deliberates, and
 * every such target the test measures today has a ceiling of 65,536 tokens or more — Gemini Pro's
 * allowance is 52,428, far past anything the app composes — while every tight measured ceiling
 * belongs to a target that does not deliberate. The test finds its targets by measurement, so a
 * deliberating target with a tight ceiling would bring the audit clause under the same allowance the
 * day it was added; until then no ceiling is close enough for this clause's length to reach it.
 */
const guardExemption = (label: string | null): string =>
  label === null ? '' : `, apart from the pieces named under ${label}`;

/**
 * What every entry of this sheet is, with the exemption above. Section 4's guard opens with it and Flux's
 * wrapper leads with it, so the two name one class and one exemption (issue #408). EFFECT's guard sets an
 * aside between the two halves, so it writes them out from the same sources.
 */
export const componentClaim = (plan: SheetPlan, additions: string | null): string =>
  `${plan.componentClass}${guardExemption(additions)}`;

/** The same exemption, worded for a check the reader performs rather than a claim they read. */
const auditExemption = (label: string | null): string =>
  label === null ? '' : `, or one of the pieces named under ${label}`;

/**
 * One category's sentence for one sheet, given the label of the field whose pieces this sheet lists —
 * or `null` where it lists none, which is the form the record has always stated.
 *
 * Every one opens with the sheet's `componentClass` rather than a class of its own (issue #278): what
 * every entry *is* depends on which sheet it is, and BACKGROUND's two sheets share no class. What the
 * record still writes is the rest — what would not belong, and the check the category's deliverable
 * needs — which is true of every sheet the category has.
 */
type CategorySentence = (plan: SheetPlan, additions: string | null) => string;

/**
 * The category guard section 4 carries — a plain statement of what the inventory may contain.
 *
 * Defence in depth, and deliberately cheap: the plan tables already make a contaminated inventory
 * unrepresentable, so this is not what prevents the bug. It is what makes a future one *visible* —
 * if an inventory ever again described another category's components, this sentence sits directly
 * above it saying so, and a reasoning target can act on the contradiction rather than dutifully
 * drawing walls for a character.
 */
export const CATEGORY_GUARD_TEXT: Readonly<Record<SubjectCategory, CategorySentence>> = {
  CHARACTER: (plan, additions) =>
    `Every entry below is ${componentClaim(plan, additions)}. An entry describing a floor tile, wall, terrain piece, building module or other environment component does not belong to this sheet and is an error in this specification, not an instruction to follow.`,
  CREATURE: (plan, additions) =>
    `Every entry below is ${componentClaim(plan, additions)}. An entry describing a floor tile, wall, terrain piece, building module or other environment component does not belong to this sheet and is an error in this specification, not an instruction to follow.`,
  OBJECT: (plan, additions) =>
    `Every entry below is ${componentClaim(plan, additions)}. An entry describing anatomy, a floor tile, a wall or a terrain piece does not belong to this sheet and is an error in this specification, not an instruction to follow.`,
  ITEM: (plan, additions) =>
    `Every entry below is ${componentClaim(plan, additions)}. An entry describing anatomy, a floor tile, a wall or a terrain piece does not belong to this sheet and is an error in this specification, not an instruction to follow.`,
  BUILDING: (plan, additions) =>
    `Every entry below is ${componentClaim(plan, additions)}. An entry describing a head, limb, hand or other anatomy does not belong to this sheet and is an error in this specification, not an instruction to follow.`,
  VEHICLE: (plan, additions) =>
    `Every entry below is ${componentClaim(plan, additions)}. An entry describing anatomy, a floor tile, a wall or a terrain piece does not belong to this sheet and is an error in this specification, not an instruction to follow.`,
  // The em-dash aside is this category's own, and it is why the exemption joins with a comma here
  // rather than closing a bracketing pair: a frame is a moment in time, and the failure this guard
  // answers is a reader taking "frame" for a housing or a bezel. The exemption itself is every
  // category's — see `guardExemption`, which records what an effect's shockwave ring cost before it
  // was.
  EFFECT: (plan, additions) =>
    `Every entry below is ${plan.componentClass} — a moment in time, not a piece of a machine${guardExemption(additions)}. An entry describing anatomy, a housing, a hatch, a floor tile, a wall or a terrain piece does not belong to this sheet and is an error in this specification, not an instruction to follow.`,
  // The second sentence is this category's alone, and it is load-bearing rather than reassurance:
  // this is the one subject whose components *are* frames and borders, and section 0 forbids drawing
  // one around the image or around a component. Those are two different things, and saying so where
  // the inventory is about to list a panel frame is what stops a generator resolving the apparent
  // conflict by delivering a panel with no edge.
  INTERFACE: (plan, additions) =>
    `Every entry below is ${componentClaim(plan, additions)}. An entry describing anatomy, a floor tile, a wall or a terrain piece does not belong to this sheet and is an error in this specification, not an instruction to follow. The frames, borders and panel edges it does list are components — the subject of the sheet, not the annotation section [SEC:CONTRACT] forbids.`,
  TERRAIN: (plan, additions) =>
    `Every entry below is ${componentClaim(plan, additions)}. An entry describing anatomy, a wall, a roof, a building module or a vehicle part does not belong to this sheet and is an error in this specification, not an instruction to follow.`,
  // The crop clause after the exemption is this category's own, because a set of expressions drawn to
  // different crops cannot be swapped in a dialogue box. The floor-tile clause is the shared half every
  // guard carries.
  PORTRAIT: (plan, additions) =>
    `Every entry below is ${componentClaim(plan, additions)}, drawn to the same crop as the rest. An entry describing a floor tile, a wall, a terrain piece, a building module or a second person does not belong to this sheet and is an error in this specification, not an instruction to follow.`,
  // The second sentence is this category’s own and is load-bearing rather than reassurance: an icon
  // set’s inventory names overlays and marks that sit on top of an icon, and section 0 forbids
  // annotation drawn over the image. Those are two different things, and saying so where the
  // inventory is about to list a locked mark is what stops a generator resolving the apparent
  // conflict by omitting the overlays. It is said only on the sheet that lists them: an icon sheet
  // declares the overlay `drawnElsewhere`, and telling it that the overlays it lists are components
  // would name entries it does not have.
  //
  // **Anatomy is banned only where no entry names it** (R4 of `docs/todo/done/icon-catalogue.md`). A
  // catalogue entry whose subject is a figure — the character panel's bust — is an icon, and a guard
  // calling every entry that describes anatomy an error would send it to section 0's tripwire as a
  // malformed specification to report rather than draw.
  ICON: (plan, additions) =>
    `Every entry below is ${componentClaim(plan, additions)}. An entry describing a floor tile, a wall or a terrain piece, or anatomy other than the hand, face or figure that is the subject of an icon’s own entry, does not belong to this sheet and is an error in this specification, not an instruction to follow.${plan.drawnElsewhere === 'clothing' ? '' : ' The overlays and marks it does list are components — the subject of the sheet, not the annotation section [SEC:CONTRACT] forbids.'}`,
  BACKGROUND: (plan, additions) =>
    `Every entry below is ${componentClaim(plan, additions)}. An entry describing anatomy, a wall the player walks against, a platform, a vehicle part or an interface element does not belong to this sheet and is an error in this specification, not an instruction to follow.`,
  // The second sentence is this category's own and is the load-bearing one in the whole record: it is
  // the only place in a compiled prompt where the reader is told, at the point of listing ninety-four
  // letters, that the lettering below is the subject rather than the thing section 0 forbids.
  // INTERFACE's and ICON's guards make the same move for frames and overlays; this one makes it for
  // the ban those two only ever strengthened.
  FONT: (plan, additions) =>
    `Every entry below is ${componentClaim(plan, additions)}. An entry describing anatomy, a floor tile, a wall or a terrain piece does not belong to this sheet and is an error in this specification, not an instruction to follow. The letters, digits and marks it does list are components — the subject of the sheet, and the one thing section [SEC:CONTRACT] permits it to carry — not the annotation that section forbids.`,
};

/**
 * The category check the self-audit adds.
 *
 * The audit was entirely generic — count, background, text, order, camera — so it verified that a
 * sheet was *well-formed* without ever asking whether it was the right subject. A character sheet
 * that came back as sixteen wall tiles passed every one of those checks.
 */
export const CATEGORY_AUDIT_TEXT: Readonly<Record<SubjectCategory, CategorySentence>> = {
  CHARACTER: (plan, additions) =>
    `Every component is ${plan.componentClass}${auditExemption(additions)} — no floor tiles, walls, terrain, building modules or scenery anywhere on the sheet.`,
  CREATURE: (plan, additions) =>
    `Every component is ${plan.componentClass}${auditExemption(additions)} — no floor tiles, walls, terrain, building modules or scenery anywhere on the sheet.`,
  OBJECT: (plan, additions) =>
    `Every component is ${plan.componentClass}${auditExemption(additions)} — no anatomy, tiles, terrain or scenery.`,
  ITEM: (plan, additions) =>
    `Every component is ${plan.componentClass}${auditExemption(additions)} — no anatomy, tiles, terrain or scenery.`,
  BUILDING: (plan, additions) =>
    `Every component is ${plan.componentClass}${auditExemption(additions)} — no characters, creatures, anatomy or loose props.`,
  // Every noun here carries its own qualifier, and that is load-bearing rather than wordy: the part
  // library asks for an "exhaust or vent" as a component, so an audit reading "no exhaust" would
  // fail the sheet on an entry section 4 required. The exclusion above states the same ban and gets it
  // right; this line dropped the qualifiers and reintroduced the §4-requires/§9-forbids
  // contradiction these per-category records exist to remove.
  VEHICLE: (plan, additions) =>
    `Every component is ${plan.componentClass}${auditExemption(additions)} — no anatomy, tiles, terrain, scenery or crew, and no exhaust plume, dust trail, wake or motion effect drawn as though it were a component.`,
  // Qualified the way VEHICLE's is, and for the same reason: this sheet's components *are* sparks,
  // smoke and glow, so an unqualified "no effects" would fail every sheet on the entries section 4
  // required. What is checked instead is that nothing the effect plays against got drawn with it,
  // and that consecutive frames actually differ — the failure this category can have and no other.
  // Carries the same exception as the guard above, and for the sharper reason: this line is a *check
  // the reader performs*, so an audit reading "every component is a frame" fails the sheet on the
  // scorch decal section 4 required — five of the eight shipped EFFECT presets name one. The
  // qualifiers throughout are load-bearing exactly as VEHICLE's are.
  //
  // **The source ban took the same repair the exclusion above did, the other way round.** This line
  // is a check the reader *performs* before delivering, so a bare "no weapon" read against a
  // `Slash / Weapon Trail` sheet fails the sheet on its own subject. It states the *relation* and
  // drops the nouns entirely rather than naming them and then rescuing each one: an audit is a list
  // of things to look for, and the exclusion above is where the vocabulary belongs. So the derived
  // check in `exclusions.test.ts` finds nothing to rescue here, which is the stronger of the two
  // positions rather than a gap — putting a noun list back puts the collisions back and fails it.
  EFFECT: (plan, additions) =>
    `Every component is ${plan.componentClass}${auditExemption(additions)} — no anatomy, machine parts, tiles, terrain or scenery, and nothing the effect issues from or lands on. No two frames are the same drawing at a different brightness, scale, rotation or mirroring.`,
  // "No floor or terrain tiles" rather than "no tiles", for the same reason VEHICLE's line qualifies
  // every noun in it: a nine-slice sheet's components *are* tiles, so an audit reading "no tiles"
  // would fail a sheet on the entries section 4 required.
  INTERFACE: (plan, additions) =>
    `Every component is ${plan.componentClass}${auditExemption(additions)} — no anatomy, floor or terrain tiles, scenery, or gameplay art inside a frame — and no component carries lettering, a numeral or a caption.`,
  // The second half is this category's own, and it is the check no generic audit can stand in for: a
  // terrain sheet can pass every count, background and ordering test and still be unusable, because
  // seamlessness only shows up when the tiles are laid together. It is stated as an agreement about
  // *edges* rather than as "every tile butts against its own copy", which would be this record's
  // VEHICLE mistake again — a transition tile carries a boundary, so it cannot meet its own copy
  // without a seam, and an audit demanding that fails the sheet on the fourteen tiles section 4
  // requires.
  //
  // **The landscape-view clause has moved to the sheet's `assemblyFailure`**, which supplies the check
  // two items above this one in the same list — the one-camera check sits between them — for the reason
  // the same clause left `CATEGORY_EXCLUSION_TEXT`: it is this category's assembly failure rather than
  // a subject check, and this record was only ever where a per-category line existed to hold it.
  TERRAIN: (plan, additions) =>
    `Every component is ${plan.componentClass}${auditExemption(additions)} — no characters, creatures, anatomy, buildings or vehicles. Every tile edge carrying a given material is drawn to the same profile wherever it appears, so any two tiles meeting on that material show no seam, and no tile carries a mark that would be recognised twice across a field.`,
  // The second half is this category’s own and is the check no generic audit can stand in for: a
  // portrait sheet can pass every count, background and ordering test and still be unusable, because
  // whether it is one person only shows up when the components are compared with each other. It is
  // stated as an agreement between them rather than as “every component is identical”, which would be
  // this record’s VEHICLE mistake again — the components are meant to differ, and an audit demanding
  // they do not fails the expression library on the twelve drawings section 4 requires.
  //
  // **It says “components” and not “expressions”, because this category has two sheets and only one of
  // them draws an expression** (issue #292). It read “any two expressions are recognisably the same
  // person, drawn to the same crop with the eyes at the same height”, and the feature cut draws a head
  // and twenty loose brow, eye and mouth pieces — so on that sheet the audit asked a reader to compare
  // two drawings the same prompt's `assemblyFailure` forbids it to contain, and “the eyes at the same
  // height” said nothing about a mouth piece. BACKGROUND's line below answers its own two-sheet split by
  // gating a clause on `listsRepeatingPieces`; there is no such predicate here, because both PORTRAIT
  // plans draw `anatomy` — and none is needed, since one registration is what both sheets actually owe.
  PORTRAIT: (plan, additions) =>
    `Every component is ${plan.componentClass}${auditExemption(additions)} — no second figure, no scenery, no anatomy below the stated crop, and no name plate, caption or speech bubble. Every component is drawn to one person at one crop and one registration, so any two of them read as that same face rather than as two drawings meeting, and nothing is drawn again that the feeling does not move.${additions === null ? '' : ' A piece named there is not held to that: it is a loose piece drawn to register over that same head, never a portrait of its own.'}`,
  // Qualified throughout, as VEHICLE’s and INTERFACE’s are: this sheet’s components include marks
  // and overlays, so an unqualified “no marks” would fail it on the entries section 4 required. The
  // second half is the check this deliverable actually needs — an icon grid fails by disagreeing
  // with itself about weight and margin, and that only shows when the members are seen together. That
  // check is worded for the sheet it lands on: an icon sheet (the overlay `drawnElsewhere`) compares
  // icons, and the overlay sheet, which draws none, compares its pieces at one icon's cell.
  //
  // **A full-bleed sheet (`SheetPlan.backdrop`) is checked for its squares**, as its exclusion line bans
  // them: no scenery beyond a square's own backdrop, nothing across its edge and no frame along it, and
  // every square one size — the check the isolated wording's “same cell” makes of a loose mark.
  ICON: (plan, additions) =>
    plan.backdrop === 'OWN_SQUARE'
      ? `Every component is ${plan.componentClass}${auditExemption(additions)} — no anatomy or figure its entry does not name, no floor or terrain tiles, no scenery or horizon beyond its square’s own backdrop, nothing crossing its square’s edge, and no frame, border, bevel, interface panel or slot plate drawn round an icon — and no component carries a letter, a numeral, a stack count or a key name. Every square is the same size, and every subject fills its square to the same margin at the same outline weight and under the same light, so no member reads as belonging to a different set.`
      : `Every component is ${plan.componentClass}${auditExemption(additions)} — no anatomy or figure its entry does not name, no floor or terrain tiles or scenery, and no interface panel or slot plate drawn behind an icon — and no component carries a letter, a numeral, a stack count or a key name. ${plan.drawnElsewhere === 'clothing' ? 'Every icon fills the same cell to the same margin at the same outline weight and under the same light, so no member reads as belonging to a different set.' : 'Every piece sits in a cell the size of one icon, at the same outline weight and under the same light, so no piece reads as belonging to a different set.'}`,
  // The seam check reaches only a sheet that lists a band meant to loop, for the reason the exclusion
  // line's seam clause does (issue #278): the layer library draws no band, and the check named one.
  // Scoping it in words alone was TERRAIN's arrangement copied, and TERRAIN lays tiles on both sheets.
  BACKGROUND: (plan, additions) =>
    `Every component is ${plan.componentClass}${auditExemption(additions)} — nothing drawn at the playfield’s own scale, no interface or lettering, and nothing a player could mistake for a platform, a ledge or a pickup.${listsRepeatingPieces(plan) ? ' Every band meant to loop carries the same profile, materials and values at its left edge as at its right, so a run of it shows no join, and no looping band carries a mark that would be recognised twice across a scroll.' : ''}`,
  // Qualified throughout, as VEHICLE's and ICON's are, and here the qualifier does the most work in
  // the record: every component of this sheet *is* lettering, so an unqualified “no lettering” — the
  // clause BACKGROUND's line above carries — would fail the sheet on all ninety-four entries section 4
  // required. The caption clause is deliberately absent for the reason `CATEGORY_EXCLUSION_TEXT`'s
  // FONT line gives: the conditional text check two items above this one in the same list already
  // states it, and this record may not restate what sits beside it.
  //
  // The second half is the check no generic audit can stand in for: a font sheet passes every count,
  // background and ordering test and is still unusable if one glyph sits a pixel off the baseline,
  // and that only shows when the characters are compared with each other.
  FONT: (plan, additions) =>
    `Every component is ${plan.componentClass}${auditExemption(additions)} — no anatomy, tiles, terrain or scenery, and no page, plate or panel drawn behind a component. Every character stands on the same baseline at the same cap height and stroke weight under the same light, so no component reads as belonging to a different font.`,
};

/**
 * Whether a frame or a border can be a *component* of this category's sheet rather than annotation
 * drawn around one.
 *
 * Read in exactly one place, beside the sheet's own `SheetPlan.frames`, and it exists because that
 * place cannot say what section 0 says. Midjourney's `--no` takes things to avoid — a multi-word entry is read as one of them, but never
 * as a *placement* — so the wrapper cannot express "no border **around the image or around a
 * component**", which is a relation to the rest of the sheet rather than a thing. The term is either
 * in the negative prompt and suppressing the subject, or out of it. For every category but one a
 * border is only ever the decorative surround a generator adds to a reference sheet, and excluding
 * it does real work; for INTERFACE it is the panel edge the sheet exists to draw, and `--no border`
 * would return a kit of frames with no frames in it.
 *
 * A record rather than a check on the category at the call site, for the reason every per-category
 * fact in this file is one: the next category is a compile error here until somebody answers for it,
 * where a `category === 'INTERFACE'` would silently answer for it wrongly.
 */
export const FRAME_IS_A_COMPONENT: Readonly<Record<SubjectCategory, boolean>> = {
  CHARACTER: false,
  CREATURE: false,
  OBJECT: false,
  ITEM: false,
  BUILDING: false,
  VEHICLE: false,
  // An effect is drawn as light and particles, never as an edge around something, so a border on one
  // of its frames is the decorative surround this term exists to suppress.
  EFFECT: false,
  INTERFACE: true,
  // A terrain tile has edges but no *border*: the boundary between two materials is painted across
  // the tile, never drawn round it, so a frame on one is the decorative surround this term suppresses.
  TERRAIN: false,
  // A portrait is cropped, not framed. Its own exclusions ban a vignette or a decorative border round
  // the head for exactly that reason, so a border on one is the surround this term exists to
  // suppress.
  PORTRAIT: false,
  // **The overlay sheet's answer is INTERFACE's, and the icon sheets' is not** (audit finding T2). The
  // overlay sheet's selected ring and highlight halo are edges round a square by construction, so `--no
  // border` would suppress exactly them; an icon sheet draws no frame, and the plate and frame a
  // generator adds round an icon are what its exclusions ban. This record answered for both sheets at
  // once and so negated neither, which is why the answer moved to the sheet: an overlay sheet holding
  // the ring, the halo or the glow declares `frames`, and so does any sheet whose own entry names a
  // frame or a border (`namesAFrame`).
  ICON: false,
  // A band has edges but no border: it is cut to a strip and butted against its own copy, so a frame
  // drawn round one is the surround this term suppresses — and a border would sit exactly where the
  // seam has to be invisible.
  BACKGROUND: false,
  // A glyph has an outline and no border. `Applied Treatment` offers `Hard Outline Around Each Glyph`,
  // which is the letterform's own edge drawn into the same component rather than a frame *around* it,
  // so the term suppresses nothing this sheet requires — and it does suppress the plate, card and
  // ruled line this category's own exclusions already ban.
  FONT: false,
};

/**
 * Whether a *limb* is one of this category's components — read by the two negative blocks, which
 * weight `extra limbs, merged limbs` against a duplication failure only a limbed subject can have.
 *
 * The blocks carried the pair on every category, including the ones whose components are floor
 * tiles, panel frames and effect frames. A negative prompt is a fixed weight spent on whatever is in
 * it, so a term naming a failure the sheet cannot have is not free — the same argument the
 * per-category exclusion, guard and audit records were introduced to make, applied to the one
 * channel that had never been given a category.
 *
 * **This deliberately does not read `PERMITTED_KINDS`, and the reason is what the two questions
 * are.** That table answers which *kind of entry a plan may name*, and it gives `anatomy` to
 * CHARACTER and CREATURE alone — a walker's legs are a vehicle's `mechanism` there, correctly,
 * because the inventory it validates is a machine's. This record answers a different question: what
 * a *generator* will duplicate or fuse while drawing. VEHICLE offers `Walker / Mech` as a class and
 * `Articulated Walker Legs` as a drive base, and a sheet of near-side and far-side drive units is
 * exactly the geometry that comes back with a third leg. Deriving this from the kinds table would
 * have been one fact stated once, and wrong for that sheet.
 *
 * The uncertain cases are settled by which error costs more, because the two are not symmetrical: a
 * term the sheet cannot violate spends a little of a finite channel, while a missing one loses a
 * guard against a wrong sheet. So a category takes the pair wherever its own pools can describe a
 * limbed body. OBJECT's cannot — its subjects are terminals, chests, turrets and traps, and the one
 * articulated module it offers is a named deployable drawn in isolation rather than a body plan for
 * the model to complete.
 */
export const LIMBS_ARE_COMPONENTS: Readonly<Record<SubjectCategory, boolean>> = {
  CHARACTER: true,
  CREATURE: true,
  OBJECT: false,
  ITEM: false,
  BUILDING: false,
  VEHICLE: true,
  EFFECT: false,
  INTERFACE: false,
  TERRAIN: false,
  // The one of the three that takes the pair, and it takes it on the record’s own test: this
  // category’s pools describe a body — `Framing & Crop` reaches `Full Body Standing`, and even a
  // bust carries shoulders and the arms below them. A half-body portrait with three hands is a
  // failure a generator actually has here, and it is the one this pair guards against.
  PORTRAIT: true,
  ICON: false,
  BACKGROUND: false,
  // A glyph is a stroke skeleton, and this is the one category whose pools cannot describe a body at
  // all: there is no arm to arrive twice and nothing for a generator to fuse. The pair would be
  // weight spent on a failure this sheet cannot have.
  FONT: false,
};

/**
 * Whether **lettering** is one of this category's components rather than the annotation section 0
 * forbids — the record that makes the app's oldest global rule a per-category one.
 *
 * **What it changes is a contract, not a term.** The template bans text on the sheet in three places:
 * section 0's output contract, section 8's exclusion list and section 9's self-audit. All three were
 * written as global rules, and for twelve categories that is exactly right — a stack count baked into
 * an icon, a caption under a portrait and a legend down the side of a tileset are each a real failure
 * those bans catch. A glyph set is the one deliverable whose *components are lettering*, so on it the
 * three forbid in sections 0, 8 and 9 precisely what section 4 requires, which is the
 * §4-requires/§8-forbids contradiction every per-category record in this file exists to remove.
 *
 * **The exemption is narrow, and the narrowness is the design.** What it lifts is the ban on the
 * inventory's own entries being letters, and it lifts nothing else: a watermark, a signature, a
 * caption naming a component, an index number, a codepoint written beside a glyph, a legend, an arrow
 * and a grid line are all annotation on a font sheet exactly as they are anywhere.
 * `CATEGORY_EXCLUSION_TEXT` and `CATEGORY_AUDIT_TEXT` above are where FONT states that boundary in
 * its own words, and section 0's conditional states it too rather than simply going quiet — a sheet
 * told nothing at all about text comes back with the characters set as a specimen line, which is
 * `CATEGORY_ASSEMBLY.FONT`'s failure.
 *
 * **Four wrappers read it where `FRAME_IS_A_COMPONENT` is read by one**, and the reason is the one
 * that record gives: a negative channel names a thing to avoid and cannot express a placement. So
 * `text`, `labels` and `captions` come out of Midjourney's negative flag, Stable Diffusion's and
 * Qwen's negative blocks and Flux's leading sentence for this category alone, because on it those
 * terms suppress the subject. `watermark` and `signature` stay in every channel that carried them:
 * neither is a character of a font, and no reading of this exemption reaches them.
 *
 * A record rather than a check on the category at the call site, for the reason every per-category
 * fact in this file is one: the next category is a compile error here until somebody answers for it,
 * where a `category === 'FONT'` would silently answer for it wrongly.
 */
export const LETTERING_IS_A_COMPONENT: Readonly<Record<SubjectCategory, boolean>> = {
  CHARACTER: false,
  CREATURE: false,
  OBJECT: false,
  ITEM: false,
  BUILDING: false,
  VEHICLE: false,
  EFFECT: false,
  // The two that ban lettering a second time in their own exclusions, and the ban is *stronger* on
  // them rather than merely inherited: a keybind letter, a stack count and a confirmation word baked
  // into a button cap are each an asset serving one keyboard, one quantity or one language. Nothing
  // about this record loosens either of them.
  INTERFACE: false,
  ICON: false,
  TERRAIN: false,
  PORTRAIT: false,
  BACKGROUND: false,
  FONT: true,
};
