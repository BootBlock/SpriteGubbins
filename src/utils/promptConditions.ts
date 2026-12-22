import {
  deliberates,
  paintsNamedCheckerboard,
  returnsText,
  seesCanvasBeforeDelivery,
} from './targetCapabilities.ts';
import {
  isPlanView,
  LETTERING_IS_A_COMPONENT,
  LIGHTING_HAS_KEY,
  perComponentLimit,
  statesCameraElevation,
} from '../constants/promptText/index.ts';
import { planMirrorsPieces } from './planMirroring.ts';
import { seriesStatesOneCapability } from './seriesCapability.ts';
import { viewCoverage } from './viewCoverage.ts';
import type { OutputConfig } from '../types/output.ts';
import type { SubjectCategory } from '../types/subject.ts';
import type { SheetFacts } from './promptFacts.ts';

/**
 * Which of the template's conditional blocks this configuration keeps.
 *
 * The compiler's second phase. `applyConditionals` reads this record and nothing else, so it is the
 * whole of what decides which headings survive — and therefore what the section numbering, the
 * citations and every wrapper that names a section are resolved against. A gate written here rather
 * than at the value it guards is what stops a heading appearing with nothing under it.
 *
 * Every value is a string because that is the template engine's vocabulary; an empty one is false.
 * The flags read from `SheetFacts` rather than from `output` for the reason that record exists: a
 * stored field can name something its category cannot honour, and a gate asking the raw value is how
 * one prompt comes to require what another part of it forbids.
 */
export function promptConditions(
  category: SubjectCategory,
  output: OutputConfig,
  facts: SheetFacts,
): Record<string, string> {
  const {
    rigMode,
    plan,
    rig,
    coveredDirections,
    coveredMirrorPairs,
    projection,
    cameraElevation,
    batch,
    emitComponentMap,
    emitPromptFeedback,
    hardware,
    palette,
    keyColor,
    reference,
    validationPass,
    styleSettings,
    sizing,
    anatomyFacings,
    additionalAnatomyLine,
    clothingIsAComponent,
    clothingStylesComponents,
    clothingDrawnElsewhere,
    oneSidedFeatures,
    interiorDetail,
  } = facts;
  const views = viewCoverage(coveredDirections);

  const config: Record<string, string> = {
    RENDER_STYLE: output.renderStyle,
    RIG_MODE: rigMode,
    // Which quantity section 2's target-size line names. A cut-out rig sheet draws a head, a torso,
    // a pelvis and twelve limb segments, so a size stated for it is the figure those assemble into —
    // and the shipped rig presets say so in the value itself, while the line above them called it a
    // component size. One line contradicting itself, left for the generator to resolve.
    //
    // **Not `RIG_MODE`, even though section 5 is gated on that.** A FONT or ICON sheet may carry
    // `CUTOUT_RIG` as a stored value while drawing whole glyphs, and a pose-library sheet may carry
    // it as a perfectly legitimate request — its pieces do get bound to bones. The question here is
    // which sheet is drawn, and the resolved plan in `facts` is that sheet — its base, its mode and its
    // index already resolved, so a rigid object's views answer for themselves. It asks the plan alone,
    // so it is right while the field is empty too — which is what this gate needs, since the
    // `[OPTIONAL:…]` inside it is what decides whether there is a line at all.
    ASSEMBLED_TARGET: plan.targetQuantity === 'ASSEMBLED' ? 'yes' : '',
    // Which separation rule sections 0 and 9 state (issue #402). A piece is "carrying another" when
    // it arrives with its neighbour attached, and that is no rule for a sheet whose entries are the
    // subject itself — a rigid object's states, an effect's frames, a font's glyphs. Those are told
    // instead that each entry is one complete drawing. See `ComponentExtent`.
    COMPONENTS_ARE_WHOLE: plan.extent === 'WHOLE' ? 'yes' : '',
    // Which identity rule the identity-consistency section states, and which sentence section 1's
    // identity lock opens on. A sheet of one subject's parts and views holds its silhouette, colour
    // blocking and material constant; a sheet of one set's members — an icon set, a font, a blend set —
    // holds its manner of drawing constant and never what tells one member from the next. Asked of the
    // resolved plan, so INTERFACE's state library and its nine-slice answer apart. See `SheetIdentity`.
    COMPONENTS_ARE_ONE_SET: plan.identity === 'ONE_SET' ? 'yes' : '',
    // Which camera section 3 states and how each component is oriented beneath it, and which items
    // section 0's precedence order ranks. A sheet turned to its yaws keeps the left-and-right rules, the
    // yaw block and the primary assembly direction; an icon sheet shares the camera and poses each
    // subject for its own read; the overlay sheet's pieces lie flat in the picture plane under no camera
    // at all. Asked of the resolved plan, so the overlay sheet and the icon sheets of one series answer
    // apart. See `ComponentOrientation`.
    ORIENTATION: plan.orientation,
    // How section 1 introduces its list and what it says the list governs: the whole design of one
    // subject, what a set's members share above entries that each carry their own design, or the set a
    // sheet of overlay pieces is laid over. See `SubjectScope`.
    SUBJECT_SCOPE: plan.subjectScope,
    // Whether section 4's generic paragraph is this sheet's one statement of where a piece ends. A
    // sheet of whole drawings has no joins to end at, and a group carrying `ends` names its joins in
    // the subject's own words — so printing the paragraph as well would state one rule twice, ten
    // lines apart, inside the inventory Sol forwards verbatim.
    BOUNDARY_PARAGRAPH:
      plan.extent === 'PIECE' && plan.groups.every((group) => group.ends === undefined) ? 'yes' : '',
    // Gates four places at once: the precedence clause in section 0, the three surface lines and the
    // surface-discipline block in section 2 — negated — and the paragraph that replaces them. One
    // flag, because a style either states the surface itself or leaves those settings to state it.
    // The two are answers to the same question, which is why they may not both be printed: a solid
    // single-colour silhouette arrived under a sixteen-colour floor and an outline promising that
    // "forms separate by value and hue contrast alone", and no setting a user could reach agreed
    // with it.
    VALIDATION_PASS: validationPass === null ? '' : 'yes',
    // A second, narrower flag, because only one of the two passes takes the light with it. A clay
    // render is lit — the key light is what makes its volumes readable, which is the whole of what
    // it is run to check — while a flat fill of one colour has no surface for a light to fall on.
    // Asked of the style's shading, which is where `RENDER_STYLE_TRAITS` records that difference.
    LIGHTING_STATED: styleSettings.lighting === null ? '' : 'yes',
    // Narrower again: whether that lighting has a key light, and so a direction for every component to
    // share. Sections 3 and 9 asked every sheet for "one light direction" and a "key-light direction",
    // and under a flat albedo or an unlit model the prompt has just said there is none (audit finding
    // P9). Off the key, they ask every component to be lit alike instead. See `LIGHTING_HAS_KEY`.
    KEY_LIGHT: styleSettings.lighting !== null && LIGHTING_HAS_KEY[styleSettings.lighting] ? 'yes' : '',
    // Whether the target component size names a native pixel grid this sheet delivers enlarged.
    // Gates three places at once: the carve-out in section 0's resampling rule, the block in
    // section 2 that states the grid and the multiple, and the self-audit's check on what the
    // finished sheet holds. One flag, because a sheet either has a native grid to present or does
    // not — and the carve-out without the figure would be section 0 permitting an enlargement
    // nothing else in the prompt asks for. The pixel-discipline minimum is a fourth mention and is
    // deliberately not gated: it changes its unit rather than disappearing, which is why it reads
    // the same `nativeScale` instead of this flag.
    NATIVE_GRID: sizing.nativeScale === null ? '' : 'yes',
    // Read from the resolved profile rather than from the stored id, so a configuration naming a
    // machine this build no longer has emits no heading rather than an empty one — the same
    // reasoning that makes `resolveMode` the single answer about the sheet mode.
    HARDWARE_PROFILE: hardware === null ? '' : 'yes',
    // Gates three places at once: the colour clause in section 0, the palette block in section 2,
    // and the self-audit's colour check — and, negated, the palette-strategy line the pinned palette
    // supersedes. One flag, because a pinned palette either governs the sheet's colour or does not.
    PALETTE: palette === null ? '' : 'yes',
    // A second, narrower flag, because the self-audit's per-component check cites a number section 2
    // does not always print: seven of the nineteen palettes state no per-component cap on a magenta
    // field, and eight on a black or white one, where the grey Game Boy's cap restates its list; an audit
    // asking the reader to compare against an allowance that was never given cannot be worked.
    // Read through `perComponentLimit` rather than off `colorsPerComponent`, so the gate answers
    // whether the line was *emitted* rather than whether the field was set — and handed the key for
    // the same reason, since the key decides how many entries the block lists and so whether a
    // per-component figure is any tighter than that.
    PALETTE_PER_COMPONENT: palette !== null && perComponentLimit(palette, keyColor) !== null ? 'yes' : '',
    // Whether the background is a colour at all. Gates section 0's reservation of that colour and the
    // self-audit's check on it; a transparent field has no colour for a component to be drawn in.
    KEY_COLOUR: keyColor === null ? '' : 'yes',
    // Whether each component is a square carrying its own backdrop (R5 of `docs/todo/done/icon-catalogue.md`),
    // which is what the full-bleed icon sheets declare. Gates section 0's sentence handing the backdrop
    // to the component and the gutters to the key, and the self-audit's check on it; without the pair,
    // the background item's “no gradient, texture, vignette” forbids the backdrop the sheet asks for.
    // Asked of the plan, so the overlay sheet of the same set, which declares none, is never told it.
    OWN_BACKDROP: plan.backdrop === 'OWN_SQUARE' ? 'yes' : '',
    // Whether the engine applies this sheet's opacity, which the overlay sheet declares (audit finding
    // P8). Gates section 0's rule that every piece is drawn opaque at full strength — a veil as a solid
    // shape, a glow as hard-edged bands — and the self-audit's check on it. See `SheetPlan.opacity`.
    ENGINE_OPACITY: plan.opacity === 'ENGINE_APPLIED' ? 'yes' : '',
    // A tint mask (audit finding M1): ICON's icon sheets under the roster's `TINT_MASK` are drawn in greys
    // for the engine to tint, so section 1 turns every colour it names into a value, and the self-audit
    // checks that no hue is left.
    TINT_MASK: plan.tint === 'ENGINE_MASK' ? 'yes' : '',
    // Whether the subject states the interior-detail treatment section 2's surface-detail level defers
    // to (audit finding P11). Read off the fact, which is already `null` on a sheet whose section 1
    // describes the set it is laid over. See `utils/statedInteriorDetail.ts`.
    INTERIOR_DETAIL_STATED: interiorDetail === null ? '' : 'yes',
    // Read from the resolved reference rather than the stored id, for the reason `HARDWARE_PROFILE`
    // is: a configuration naming a look this build no longer ships emits no heading rather than an
    // empty one.
    STYLE_REFERENCE: reference === null ? '' : 'yes',
    // Nested inside that block in the template, so this only ever decides the naming *sentence* —
    // never the characteristics, which are what actually carry the look. Conjoined here anyway, so
    // the compiler's answer does not depend on the template's nesting: this flag means "name a game"
    // and there is no game to name, which is true of the value whatever encloses it.
    STYLE_REFERENCE_NAMED: reference !== null && output.nameStyleReference ? 'yes' : '',
    // The rules about views *disagreeing* — landmarks, occlusion, no mirroring, the directional
    // audit — only bite where one sheet carries more than one facing. On a single-facing sheet they
    // would be forty lines of instruction about a comparison the generator cannot make.
    MULTI_DIRECTION: coveredDirections.length > 1 ? 'yes' : '',
    // Narrower again: which views the sheet's own yaws give it, so a check comparing the side view
    // with the front, or the rear view with the front view, is stated only where both are drawn —
    // and the check a sheet of other views needs is stated in its place. See `viewCoverage`.
    SIDE_VIEW: views.sideView ? 'yes' : '',
    FRONT_AND_REAR_VIEWS: views.frontAndRearViews ? 'yes' : '',
    TURNED_AWAY_VIEWS: views.turnedAwayViews ? 'yes' : '',
    DIAGONAL_VIEWS_ONLY: views.diagonalViewsOnly ? 'yes' : '',
    // An oblique drawing has no camera elevation to state. See `statesCameraElevation`.
    CAMERA_ELEVATION_STATED: statesCameraElevation(projection) ? 'yes' : '',
    // Which of the two things a turn can be said to do. Below the vertical a yaw hides one set of
    // surfaces and reveals another, and section 3's occlusion rules and section 9's audit of them
    // both hold; at the vertical the same top surface faces the camera at every yaw, so the pair
    // become an instruction to produce a difference the stated camera cannot make and a check that
    // fails the sheet for not producing it. A generator that honours the camera fails the audit, one
    // that honours the audit abandons the camera, and which arrives is not something the user chose.
    PLAN_VIEW: isPlanView(cameraElevation) ? 'yes' : '',
    // Whether this sheet draws any piece twice, once for each of the subject's two sides — which
    // decides which of section 5's two Mirroring subsections it carries. The rule was fixed text
    // inside the rig section, so it described “the left and right sets” on all four rigged
    // categories and two of them hold none. Asked of the plan rather than of the category, because
    // that is the level the fact belongs to: `planMirrorsPieces` reads the entries' own
    // declarations, so a category added to the rig table is answered without anything being
    // extended.
    MIRRORED_SIDES: planMirrorsPieces(plan) ? 'yes' : '',
    // Whether the engine's own rig is loaded and this is the sheet it describes — read off the
    // facts, never re-derived here. A contract is carried by every sheet of a batch, and this gate
    // decides whether section 5's geometry block survives while `promptValues` decides what fills
    // it: two readings of one question is how a heading comes to stand over an empty block.
    RIG_CONTRACT: rig === null ? '' : 'yes',
    // Narrower than MULTI_DIRECTION for the same reason that flag exists at all: the anti-reflection
    // pair rules only bite where the sheet holds both members of a reflection pair, and on the
    // classic sets — which never do — they would be instruction about views the sheet does not hold.
    MIRROR_PAIRS: coveredMirrorPairs.length > 0 ? 'yes' : '',
    // Whether the compiler can name what this subject carries on one flank, which decides section 3's
    // ledger and which of section 9's two chirality checks the sheet gets. Only the option pools can
    // answer it: nothing in `Holstered Sidearm & Pouch` distinguishes it from `Tactical Kevlar &
    // Plates` but knowing what the words mean, so the fields are unfiltered combo boxes and a typed
    // value derives nothing. **That is why the delegation survives as the other branch** rather than
    // being deleted — a subject the compiler cannot read still has to be checked, and asking the model
    // to pick a witness is all that is left for it. See `utils/oneSidedFeatureLedger.ts` for what the
    // named branch says instead, and why it is the better half.
    // Only a sheet turned to its yaws carries the ledger at all: the subject's own left and right are
    // stated there and nowhere else, so on a sheet posed any other way there is no side to name.
    ONE_SIDED_FEATURES: plan.orientation === 'SHEET_YAW' && oneSidedFeatures.length > 0 ? 'yes' : '',
    // Section 1's "painted onto, never a separate piece" rule names its exceptions, and this one is a
    // line that is often not there — cleared, `NONE`, or on an articulation sheet, which draws limbs
    // for a trunk the core sheets carry. Naming an absent line is worse here than anywhere else in
    // the prompt: the sentence is the one that decides how many components the sheet has. Read off
    // the *rendered* value rather than the raw field, so the gate answers whether the line was
    // emitted rather than whether the user typed something.
    ADDITIONAL_ANATOMY: additionalAnatomyLine,
    // The rule's other exception, and the one the template used to deny it had: six categories draw
    // the `clothing` value as pieces of their own, so a fixed "single exception" sentence had section
    // 1 calling a vehicle's cladding paint while section 4 listed a cladding panel. Both halves of
    // the answer are resolved in `sheetFacts` — whether the sheet draws it, and whether the line was
    // emitted at all.
    CLOTHING_IS_A_COMPONENT: clothingIsAComponent ? 'yes' : '',
    // The exception's style shape (audit finding O1): ICON's overlay sheet draws every piece in the
    // *Overlay Style*, so section 1 states it as the style of section 4, and section 7's glow and
    // particle licence reads that line, since a `Stepped Glow Bands` style asks for the glow it names.
    CLOTHING_STYLES_COMPONENTS: clothingStylesComponents ? 'yes' : '',
    // The exception's third shape (R3 of `docs/todo/done/icon-catalogue.md`): a sheet whose components carry
    // none of the attribute because another sheet of its series draws it. ICON's icon sheets are the
    // case — the overlay sheet draws its pieces in the *Overlay Style*, and the icons are drawn bare for
    // the engine to lay those pieces on — so the paint rule stated over them would order the style painted
    // onto every icon.
    // The sentence is scoped to the overlay's own pieces: a padlock or a crack an icon's entry or another
    // field asks for is part of that icon and is drawn (audit finding P5). Section 7's glow and particle
    // licence reads section 1 apart from that line for the same reason, or `Stepped Glow Bands` would be
    // handed back to every icon the sentence has just taken it from (P7).
    CLOTHING_DRAWN_ELSEWHERE: clothingDrawnElsewhere ? 'yes' : '',
    // Which shape that exception sentence takes. On a multi-view sheet the anatomy turns with the
    // trunk — section 4 lists each piece at every one of the sheet's facings and counts it per view
    // — so the sentence must say so, or section 1 promises a single drawing the inventory below it
    // multiplies. A run sheet keeps the single-drawing sentence.
    ANATOMY_PER_VIEW: anatomyFacings !== null && anatomyFacings !== 'run' ? 'yes' : '',
    // Whether this sheet is one of several, which is a property of the configuration rather than a
    // switch the user sets: the splitter's runs differ from the studio's own configuration only in
    // fields `output` already carries, so a sheet compiled from the drawer and the same sheet
    // compiled from the studio are the same prompt and say the same thing about their batch. A
    // configuration that is one whole deliverable says nothing at all, and its prompt is unchanged.
    SERIES: batch.sheets.length > 1 ? 'yes' : '',
    // Which claim section 6 may make about the sentence above it. `SheetPlan.assembly` answers for
    // one sheet, and the paragraph called it “the finished series’ capability” on every series — true
    // of a batch that is one plan run once per facing, and false of one that is several plans, where
    // the ten sheets of a character series carry three different answers between them and each was
    // presented as the whole. See `seriesStatesOneCapability`, which asks the batch rather than
    // assuming either shape.
    SERIES_ONE_CAPABILITY: seriesStatesOneCapability(batch) ? 'yes' : '',
    IDENTITY_LOCK: output.identityLock,
    SOCKETS: output.sockets,
    // Each companion is read twice by the template: once for its own section, and once more by the
    // closing line, which names every deliverable that is on, in the order they are written — the
    // map before the report, because the report closes the reply and says nothing follows it — so
    // the last thing the target reads is not "generate the sheet now" alone.
    EMIT_COMPONENT_MAP: emitComponentMap ? 'yes' : '',
    EMIT_PROMPT_FEEDBACK: emitPromptFeedback ? 'yes' : '',
    // The self-audit tells the reader to check the sheet before it is delivered. A
    // single-pass diffusion endpoint has no such step, so on those targets it is the most
    // rule-list-shaped block in the template sitting where attention is weakest. Same reasoning as
    // MULTI_DIRECTION above, applied to what the *target* can do rather than what the sheet holds.
    DELIBERATES: deliberates(output.targetModel) ? 'yes' : '',
    // Which audit a deliberating target gets: pixels checked before delivery and a failed component
    // redrawn, or a plan checked before the render and the render delivered as it comes back. A
    // target that hands its render to a tool can obey "redraw rather than deliver" only with a
    // second image, so the gate is the target's declared sight of its canvas, not `deliberates`.
    SEES_CANVAS: seesCanvasBeforeDelivery(output.targetModel) ? 'yes' : '',
    // How a transparent field is asked for: by forbidding a drawn checkerboard, or, where the vendor
    // warns that naming one can paint it, by describing the empty space alone.
    PAINTS_NAMED_CHECKERBOARD: paintsNamedCheckerboard(output.targetModel) ? 'yes' : '',
    // Section 0's category tripwire ends "say so rather than resolving it", which names a channel a
    // pure image endpoint does not have. It is the same argument as DELIBERATES above, applied to
    // the other capability: an instruction that cannot be carried out spends tokens in the
    // highest-weighted section of the prompt to buy nothing. What it guards against is this app's
    // own bug — the category and the inventory are compiled from one value, so they can only
    // disagree if something here is wrong — and only a target with a text channel can report that.
    RETURNS_TEXT: returnsText(output.targetModel) ? 'yes' : '',
    // The one gate in this record that is a fact about the *subject* rather than about the target or
    // the sheet, and the only one that relaxes a rule instead of adding one. Sections 0, 8 and 9 each
    // ban text on the sheet, and on a glyph set that is the ban section 4 requires the reader to
    // break — so each of the three carries a second wording that states where the exemption stops
    // rather than going quiet. `LETTERING_IS_A_COMPONENT` is where the judgement lives, including why
    // it is a record and not a test on the category here.
    LETTERING_IS_A_COMPONENT: LETTERING_IS_A_COMPONENT[category] ? 'yes' : '',
  };

  return config;
}
