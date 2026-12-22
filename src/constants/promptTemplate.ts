/**
 * The heading of the STYLE section's native-grid block, named here because a second file has to point
 * at it.
 *
 * `utils/modelWrapperText/sol.ts` tells Sol to carry that block across its hand-off to the image
 * tool word for word, and a hand-typed copy of the heading in the wrapper would go stale the first
 * time this one is reworded — silently, since a pointer at a heading that no longer exists reads as
 * an instruction rather than as a fault. One constant, substituted into the template below, is what
 * makes the two the same string rather than two strings a test has to keep level. The CONTRACT
 * section names it too, so that its native-grid carve-out points at a block Sol forwards rather than
 * at a section number the image model never receives.
 *
 * It, `RIG_GEOMETRY_HEADING`, `SCOPE_AND_PRECEDENCE_HEADING` and `ONE_SIDED_FEATURES_HEADING` are
 * the only headings extracted this way, because they are the only ones another file names. A heading
 * cited solely by the prose around it stays written where it is read. All four sit above the
 * template's own documentation rather than between it and the constant, which would leave that long
 * comment attached to a short string.
 */
export const NATIVE_GRID_HEADING = 'The native grid, and the scale it is delivered at';

/**
 * The heading of the RIG section's piece-geometry block, which states every size the native grid counts
 * in when a rig contract is loaded.
 *
 * On that sheet the native-grid block states no size of its own: it points at this block, so
 * `utils/modelWrapperText/sol.ts` tells Sol to forward both, and names this one by the same constant
 * for the reason the one above gives (issue #397).
 */
export const RIG_GEOMETRY_HEADING = 'Piece geometry — the rig these pieces are drawn for';

/**
 * The heading that divides the CONTRACT section into what the image must be and how to read everything else.
 *
 * Above it are the numbered items, which describe the delivered image and cite no other section, so
 * they stay true wherever they travel. Below it are the series note, the category tripwire and the
 * precedence rules, which are addressed to the model reading this specification. On most targets
 * that is the model that draws, and the heading costs nothing. On the ChatGPT target it is not:
 * `utils/modelWrapperText/sol.ts` tells Sol to forward the numbered items as written and to settle
 * this block itself, so the image tool is never sent a tripwire that asks it to reply in text, or
 * eight citations of sections it never receives (issue #403).
 */
export const SCOPE_AND_PRECEDENCE_HEADING = 'Scope and precedence';

/**
 * The heading of the CAMERA section's ledger of the one-sided features this subject carries.
 *
 * `utils/modelWrapperText/sol.ts` names it among what Sol must forward to the image tool as written,
 * for the reason `NATIVE_GRID_HEADING` is extracted: a pointer at a heading that has since been
 * reworded reads as an instruction rather than as a fault.
 */
export const ONE_SIDED_FEATURES_HEADING = 'The one-sided features this subject carries';

/**
 * The prompt, before substitution.
 *
 * Its own module so the compiler stays logic and this stays text: the template can then be diffed,
 * reviewed and argued about on its own, which is what it needs — every line here is a rule a
 * generator will follow, and the difference between a usable sheet and an unusable one is usually
 * one sentence.
 *
 * Rendered by `utils/templateEngine.ts`; the markers are documented there. The CONTRACT section sits
 * first deliberately, because attention weighting favours early tokens: it states what the delivered
 * image must be as a whole — the count, the background, the pixel density and the ban on text —
 * rather than what any one component must be. On a target that deliberates, the LAYOUT section's
 * self-audit checks them again. That is the first of the repetitions this file makes on purpose, and
 * each of the others below says what bought it, because a copy of a rule competes for the attention
 * every rule stated once is given. A copy stays only where it does a job the others cannot, and a
 * copy that does none is the diluting one.
 *
 * **Nothing here writes a label for a subject field, and nothing here names a body part.** The
 * SUBJECT section's sixteen lines take their labels from `[DEFINE:*_LABEL]`, which the compiler fills
 * from the category's own field definitions, because a label fixed in this file is a label written
 * for one category and read by all six: a tank's *Service Condition* reached the model as "Age / Vitality",
 * its turret as "Anatomy base", and its vision slit as "Head & sensory features" — every value
 * correct and every label from the category the sixteen keys were first designed for. The same
 * defect wore a different shape wherever the prose reached for a worked example, so the CONTRACT
 * section's scale rule now takes `[DEFINE:SCALE_EXAMPLE_DESCRIPTION]`, and the RIG section and the
 * LAYOUT section's rig checks talk about *segments* rather than limbs. **A new rule that wants a
 * concrete example needs one that is true of a building and a pistol**, or a per-category map in
 * `constants/promptText/` to hold six.
 *
 * **Nothing here names this sheet's assembled whole either, and that was the last of the fixed
 * words to go.** The INVENTORY, EXCLUSIONS and LAYOUT sections each state the same failure —
 * exploded parts drawn as one finished thing — and all three said it in a figure's vocabulary on
 * every category, so a terrain sheet was told not to draw an assembled *figure* while the composed
 * landscape it actually comes back as went unnamed. The three take
 * `[DEFINE:CATEGORY_ASSEMBLY_INSTRUCTION]`, `[DEFINE:CATEGORY_ASSEMBLY_EXCLUSION]` and
 * `[DEFINE:CATEGORY_ASSEMBLY_AUDIT]` from the sheet's `SheetPlan.assemblyFailure`, because they
 * name the pieces and a category's sheets do not share them (issue #278); `CATEGORY_ASSEMBLY` holds
 * the same claim for the two negative channels. **They are three defines rather than one spliced
 * three times**, because an instruction, an exclusion and a check the reader performs are three
 * different jobs — the check in particular has to qualify every noun it uses, or it fails a sheet
 * on a component the INVENTORY section required, which is the mistake `CATEGORY_AUDIT_TEXT` records
 * having made.
 *
 * **Neither of those two lists writes its own numerals**, because both are assembled conditionally
 * and a hand-numbered list cannot survive that: the layout section's rig and pixel-art checks appear
 * independently, so numbering them 7 and 8 emitted `…6. 8.` on a pixel-art sheet without a cut-out
 * rig — on the targets that see that list at all, since the whole of it sits behind
 * `[IF:DELIBERATES]`. `[N].` is numbered at render time by `applyNumbering`, so an item that is
 * dropped takes its number with it.
 *
 * **No section writes its own numeral either, and for the same reason one section further out.** A
 * heading declares itself — `## [SECTION:EXCLUSIONS]. EXCLUSIONS` — and prose cites it as
 * `section [SEC:EXCLUSIONS]`; `applySectionNumbers` walks the surviving headings and resolves both.
 * The rig section is conditional and nine of the thirteen categories have no rig at all, so a
 * hand-numbered document ran `## 4.` straight into `## 6.` on every prompt those categories ever
 * compiled — a gap in the numbering of a document that cites its own sections several hundred times.
 * That defect had already been met once, at the adherence report, and answered by writing its heading
 * twice with each copy behind a gate; that does not survive a second conditional section, and it left
 * the citations to be kept in step by hand regardless. **A section number is therefore never written
 * down anywhere in this file**, and that includes this documentation, which cites a section by its
 * key: the RIG section is the sixth on a rig sheet and absent from every other, so from ASSEMBLY on
 * no section has a number that is true of every prompt. `promptTemplate.test.ts` fails on a number in
 * the template, and `tests/docblock-section-citations.test.ts` on one anywhere in this file.
 *
 * **A line carrying one of those markers runs past this project's 110 columns, and is left that
 * way.** The marker is a dozen characters in the source and one digit in the output, so the line
 * breaks here are the breaks the *model* reads: re-wrapping the source to 110 would re-wrap the
 * emitted paragraphs to something narrower and ragged, and change the prompt for every subject to
 * tidy a file. Prettier does not reformat inside a template literal, so nothing forces the issue.
 *
 * **Three passages beyond that repeat something deliberately, and they divide by what they repeat.**
 * The CAMERA section's chirality rules and the closing invariants repeat a *derived* fact rather than
 * a rule; the EXCLUSIONS section's closing paragraph repeats a rule, and the paragraph further down
 * says what bought it.
 *
 * The derived fact is the leading side, and which side a yaw leads with is stated inside each
 * facing's own paragraph by `FACING_TEXT`, three sentences deep and mixed in with what the yaw
 * hides; the ledger states the same answer as one line per facing, beside the
 * rule that consumes it. **Only the ledger is computed** — from `leadingSide` — and `FACING_TEXT` is
 * thirteen hand-written sentences, so what stops the two drifting is `chirality.test.ts`, which
 * parses the side each of those sentences puts in bold and fails unless the arithmetic agrees. That
 * distinction matters to whoever edits the wording next: the prose is the half that can go wrong,
 * and a test rather than a derivation is what catches it. The closing
 * `RENDER-CRITICAL INVARIANTS` section is there for the same reason at the other end of the
 * document: OpenAI's image guidance says outright to *repeat any requirement that must stay fixed*,
 * and `utils/modelWrapperText/sol.ts` records why that guidance and the *lean prompt* guidance are
 * both true — they address the model reading this specification and the model rendering from it, and
 * the second of those never sees anything but what survived the hand-off. That is why the Sol
 * directive names this section, and the CAMERA section's one-sided-feature ledger, among what it may not
 * shorten: a block it does not name is prose it is told to cut first.
 *
 * **That closing section carries the directional invariants and nothing else, and the omissions are
 * the decision.** It is gated on `MULTI_DIRECTION`, and it does not restate the count, the
 * background or the ban on text. Those three are the CONTRACT section's opening items *and* checks
 * of the layout section's audit, so a third copy would do no job those two do not, which makes it
 * the diluting kind described above — and they are not what the reported failure was. The chirality rules are: they sit three subsections
 * deep in the CAMERA section, they are the newest thing here, and there is nothing else between them
 * and `Generate the sheet now`. On a single-facing sheet there is no distance to close, because the
 * rules that survive there are the CAMERA section's own two paragraphs. The budget is what forced the
 * question and it is worth recording: `presetCoverage.test.ts` holds a shipped preset to four fifths
 * of its target's documented ceiling, and the first draft of this section — five items, ungated —
 * spent the last of that headroom on a sheet with one facing, for lines that sheet did not need.
 *
 * **The adherence report is a third mention of those checks, and it deliberately does not restate
 * them.** It points at the layout section's list instead, because the two are asking for different
 * things from the same checks — that list audits *before* delivery so the sheet can still be fixed,
 * and the report audits what was actually delivered so the *template* can be. Writing the list out
 * again there would be a copy that does no job the pointer does not, the diluting kind described above,
 * in the section least able to afford it.
 *
 * **The delivered canvas shape is stated in the CONTRACT section as well as in the layout section, and the
 * placement is the whole of the change.** Measured across a run pack of 27 real GPT-5.6 Sol sheets,
 * twelve came back at 3:2 where the prompt asked for a wide 16:9. This document stated the ratio in
 * exactly one place — the layout section's arrangement sentence — which is inside no block
 * `utils/modelWrapperText/sol.ts` names and inside no check the self-audit runs. (`midjourney.ts`
 * appends an `--ar` flag as well, from the same field, and reaches a target this pack never ran.)
 * It is also the one
 * figure in that pack lost at the level of the *file*: a reader who gets the wrong shape cannot
 * re-crop it, because the components were laid out for the shape that came back. So it now sits
 * with the count, the key colour and the text ban — the properties of the delivered image that
 * survive on 26 or 27 of those 27 sheets — and the self-audit checks it beside them. **Naming the
 * CONTRACT section's numbered items is what carries it across the Sol hand-off**, which is why nothing was
 * added to that wrapper's list: it protects every one of them, so a contract item is protected by
 * being one. The layout sentence keeps the ratio as well, deliberately — all eight compositions in the
 * pack that carried that sentence delivered a 16:9 sheet, so it is the half that already worked.
 * **What none of this establishes is what Sol returns now**, which needs a re-run of the pack and
 * cannot be settled from here.
 *
 * **The item is one sentence because the argument above is for a maintainer and not for a
 * renderer**, and because the thirteen estimated tokens it costs did not fit. Qwen's documented
 * 4,500-token ceiling is the tightest the app compiles against, and the library's only worked
 * example for it — `Side-On Rail Gun Car` — sat five tokens under the four fifths
 * `presetCoverage.test.ts` allows a preset. So a contract item stating the shape and nothing else
 * still broke that card, and the previous answer to this, recorded at `MAX_BUDGET_SHARE`, was to
 * measure the template's wording against the ceiling rather than choose it for the sheet. That
 * cannot be the answer twice: the preset gave the margin back instead, and says so in its own file.
 *
 * **The CONTRACT section reserves the key colour for the background, and until it did a pinned
 * palette could offer it to a component (#277).** The item fixing the background said what the
 * field is and never that a component may not be it, while the Quantise tab removes the field by
 * distance wherever it sits — so a component drawn in the key, or near enough to it, is cut away
 * with the background. A palette turned that from a risk into an instruction: the ZX Spectrum lists
 * `#FF00FF`, and every channel-depth ladder reaches all three coloured keys. The reservation is
 * stated once, for every sheet whose field is a colour, and it closes on *whatever colour anything
 * below names* because the SUBJECT section, the identity lock and the STYLE section can all name
 * one. The parts of the STYLE section that name colours are then **derived** from the same answer
 * rather than left to lose to it: `describePalette` leaves out every entry `keyReaches` takes, and
 * `outlineDescription` asks for a very dark grey where the style says pure black and the field is
 * pure black. The self-audit checks it beside the background item. Both are gated on `KEY_COLOUR`,
 * since a transparent field has no colour to reserve, and together they still leave `Side-On Rail
 * Gun Car` inside the Qwen share `presetCoverage.test.ts` allows it.
 *
 * **A transparent field has its own failure, and the CONTRACT section says what it is.** The
 * reservation above protects a colour the keying pass will remove; the `[IF:KEY_COLOUR!=yes]`
 * clause beside it protects the *absence* of one, because "fully transparent alpha" is a phrase a
 * generator can satisfy by painting a picture of transparency. OpenAI name that outcome in their
 * GPT Image 2.5 prompting guide — "A drawn checkerboard is not transparency" — and give the check
 * the self-audit's own clause restates: "does the file contain an alpha channel rather than a
 * painted background?". A drawn field defeats the Quantise tab exactly as a component in the key
 * colour does, so the two clauses are the same guard on the two states the field can be in, and one
 * of them is always emitted. https://developers.openai.com/api/docs/guides/image-prompting
 *
 * **Google advise the opposite wording for the same outcome, so `[IF:PAINTS_NAMED_CHECKERBOARD]` states
 * the clause without the word.** Their transparency tips say to "Avoid mentioning" a checkerboard,
 * because "The model can paint gray-and-white squares into the RGB pixels." On a target that declares
 * it, both clauses describe the empty space and name nothing that could be drawn there.
 * https://aistudio.google.com/docs/image-generation
 *
 * **A full-bleed icon square carries its own backdrop, and the background item says whose it is.**
 * Read over a square painted edge to edge, "uniform", "no gradient, texture, vignette" forbids the very
 * backdrop the sheet asks for, so `[IF:OWN_BACKDROP]` (declared by the plan, `SheetPlan.backdrop`) hands
 * the backdrop to the component and the gutters to the key, and the self-audit checks both halves. It
 * names the field through `BACKGROUND_KEY_DESCRIPTION` rather than "the key colour", for the reason the
 * paragraph below gives: a transparent field has none. It says how the backdrop is drawn through
 * `BACKDROP_DESCRIPTION` (`backdropDescription`), in the render style's own surface discipline and
 * with the outline kept round the subject, because "a backdrop keeps every rule a component keeps"
 * handed a silhouette pass's single fill and a clay pass's single material to the backdrop as well.
 * The key reservation is stated for the backdrop on its own line, where there is a key to reserve.
 *
 * **Three places said "the key colour" where the field may have none, and two of them were reached
 * by adding that clause.** The CONTRACT section's palette item and the STYLE section's
 * `describePalette` rule both excepted the background from the pinned palette by naming a colour it
 * stays — which read loosely on a transparent sheet and read as a contradiction once the clause
 * above banned a painted field in the same section. Both now branch on the same answer, so a sheet
 * is never told in one breath to deliver alpha and to keep a colour. The third is the reservation
 * itself, which was already gated.
 *
 * **The CAMERA section names this subject's one-sided features, and the LAYOUT section stopped asking
 * the model to choose one.** The old bullet read "pick one feature the subject carries on one side and
 * not the other — its **chirality witness** — and trace that one feature through every view", and
 * measured across 27 real GPT-5.6 Sol sheets it fails twice over. It picks **one**, so a subject carrying two
 * left the second unconstrained: on `S1-cardinals` the holstered sidearm was drawn on the west torso
 * and pelvis and absent from the east ones, exactly as asked, while the head went on reflecting.
 * And a witness to a prohibition is a rule with the figure taken out of it — one composition named
 * the undercut unprompted and the delivered heads were still a reflection, so naming it is necessary
 * and is not sufficient. Every measurable opposite-turn pair in that pack is a reflection: 12 of 12.
 *
 * The compiler names them instead, per feature and per facing, from
 * `utils/oneSidedFeatureLedger.ts` — which is a derivation rather than a second statement of the
 * leading side, exactly as the leading-side ledger further down this section is. **The delegation
 * survives as the other branch and that is not a compatibility path**: the fields are unfiltered
 * combo boxes, so a reader can describe a one-sided feature in their own words, and the compiler
 * can only enumerate what a pool declared. A subject it cannot read still has to be checked, and
 * asking for a witness is all that is left for it. Both branches are gated on the one flag, so a
 * prompt never carries both and never carries neither.
 *
 * **The block sits outside `[IF:MULTI_DIRECTION]`, unlike the leading-side ledger beside it**, and
 * that is the case `S3-cutout-rig` bought: it draws one facing, has no opposite-turn pair at all,
 * and still failed the same rule two runs of three — once by duplicating the holster onto both
 * thighs, once by splitting the sidearm and the pouch one to each flank. A sheet with nothing to
 * compare still has to be told which attribute is one-sided. What it drops there is one sentence —
 * the one comparing a view with the view opposite it, which is gated on `MIRROR_PAIRS` because that
 * is when the sheet holds such a pair at all; the two instructions beside it, not to rotate the
 * feature into shot and not to draw a second copy on the other flank, are what a single-facing sheet
 * needs most. Under a plan view the per-facing visibility goes instead, since a turn occludes
 * nothing there, and the naming sentence stays — the mirrored copy that camera invites is precisely
 * the one that moves a left-sided feature onto the right.
 *
 * **The block yields to the identity lock, which is the one route by which a side is already
 * settled.** The CAMERA section's own default is conditional — it applies "where section
 * [SEC:SUBJECT] names such a feature without saying which side carries it" — and the IDENTITY section
 * says that where the lock fixes a side "this sheet does not choose one". No pool value names a side,
 * so the survey behind `oneSidedOptions` cannot reach that case; the lock is free text and can. A
 * first draft stated the left flatly and produced one prompt whose IDENTITY section said right, whose
 * CAMERA section said left, and whose LAYOUT section audited against the left. The precedence
 * sentence is gated on `IDENTITY_LOCK`, so it costs nothing on the twelve sheets in thirteen that
 * carry no lock.
 *
 * **The native grid is stated in three places, and the split is what makes each of them necessary.**
 * The CONTRACT section's item requiring every component to be rendered at the delivered output
 * resolution is a rule about *resampling*, and as written it read as a ban on the one enlargement
 * pixel art is made of — so the carve-out belongs in the item it would otherwise
 * contradict, not only where the scale is stated. **Both the carve-out and the sentence scoping the
 * item to resampling sit inside the gate**, which is what keeps a prompt with no native grid word for
 * word what it was: the scoping is only load-bearing where something has to be carved out of it, and
 * ungated it cost every prompt the app composes some twenty tokens — enough, measured, to put the
 * tightest shipped preset past the share `presetCoverage.test.ts` allows it. The STYLE section states
 * the grid and the figure, because
 * that is where the target component size is. The self-audit's line is the third and earns its place
 * by asking a different question: the other two say what to draw, and it asks what the delivered
 * sheet actually holds — which is precisely the check the reported failure walked past, a sheet
 * returning "far more interior detail than a true 16 × 32 sprite could contain". All three are gated
 * on `NATIVE_GRID`, the compiler's single answer to whether this configuration has a native grid at
 * all, so none of them can appear where there is no grid and no figure to point at. The audit line
 * carries `[IF:DELIBERATES]` above it as well, as every check in that section does — a target with no
 * pass in which to re-read the sheet gets the two instructions and no checklist, which is that gate's
 * own argument rather than a hole in this one.
 *
 * **The STYLE section's target-size line is stated twice, because the field names two different quantities.**
 * On a sheet of whole deliverable units — a tile, a glyph, an icon cell, a frame — a component *is*
 * the thing the reader is pricing, so `- Target component size:` says what it means. A sheet whose
 * components are the parts one subject is cut into is the other case: a cut-out rig draws a head, a
 * torso, a pelvis and twelve limb segments, and the shipped rig presets state a size for the figure
 * those assemble into — so that label and that value contradicted each other on one line, and the
 * generator was left to resolve it. The same is true of a directional core, a pose library, an
 * articulation sheet and an ITEM part library — whose presets write `32 × 48 px per figure`,
 * `32 × 48 px per frame cell` and `64 × 64 px per icon cell` respectively.
 * The gate is `ASSEMBLED_TARGET`, and it is the resolved *sheet plan's* answer rather than the rig
 * field's — a sheet of units may carry `CUTOUT_RIG` as a legitimate request while still stating a
 * size per unit, which is why `RIG_MODE` is the wrong flag here even though the RIG section uses it.
 * `utils/componentTargetSize.ts` computes it from `SheetPlan.targetQuantity`, and is the same answer
 * for the readers on the app's side of the same field.
 *
 * **Both wordings are category-neutral, because the sheets that take the assembled one are not all
 * figures.** An OBJECT part library, an ITEM's grip and shaft and a BACKGROUND layer library all
 * state an assembled size, so the line says *the complete subject* rather than *the whole figure* —
 * the same generic noun the SUBJECT section is written in.
 *
 * **The pixel-discipline minimum names the grid too, and it is the one mention that is not gated.**
 * That bullet has to appear on every pixel-art sheet, grid or no grid, so gating it would delete the
 * floor on interior detail from the majority of prompts the app composes. What varies is its *unit*,
 * which arrives inside `[DEFINE:MIN_FEATURE_SIZE]` from the same answer the gate above is computed
 * from — *native pixels* where the block below defines one, *delivered pixels* where it does not.
 * It read *native pixels* unconditionally until then, which put a measurement in a unit the document
 * never established into the very first prompt the app shows anybody: `DEFAULT_OUTPUT_CONFIG` is
 * `PIXEL_ART` on `HIGH_RESOLUTION` with no target size, which is a stock profile and therefore no
 * grid. That is why the unit is not written here beside the figure — a template with a unit of its
 * own is a second place that has to agree with the gate, and it did not.
 *
 * **The EXCLUSIONS section closes by restating the CONTRACT section's exclusion precedence, and the
 * distance between the two is the argument for it.** The rule is stated where the precedence order is
 * settled, which is the far end of the document from the list that triggers it — and a sheet came
 * back wearing a holstered sidearm that the SUBJECT section had named and the EXCLUSIONS section
 * prohibited, with the model that drew it reporting
 * the pair as a conflict it had resolved rather than one already decided. Neither side of that
 * conflict is computable: `worn_details` and `exclusions` are two of the same sixteen free-text
 * fields, so ruling that `No weapons` overrules a holster but not a pauldron is a judgement about
 * English, and this app makes no outbound model call to make it with. What it can do is put the
 * answer beside the question, so a reader meets the ranking at the point it bites rather than being
 * expected to carry it across most of the document.
 *
 * **The restatement carries the inventory carve-out with it, and that is not padding.** A version
 * that stopped at "already overruled" would have the EXCLUSIONS section telling a reader to drop a
 * component the INVENTORY section requires — one prompt disagreeing with itself, which is the
 * failure the repetition exists to prevent rather than a second instance of it.
 *
 * **The carve-out is stated as the boundary it is, not as a class of thing that is exempt**, and
 * that phrasing is the difference between a fix and a wider hole. A draft of this paragraph opened
 * the exception with "Components are the exception" — but every object drawn on this sheet *is* a
 * component, so read as far as the emphasis and no further, it exempted the whole image from the
 * ban it had just restated. The CONTRACT section's wording is what closes it: the ranking decides
 * what a component **shows**, not which components exist, so a torso whose worn detail is excluded
 * is drawn without the detail rather than left off the sheet. Both copies now carry that sentence,
 * and the copy in the EXCLUSIONS section says "leave the element out **of the image** entirely" for
 * the neighbouring reason — the component map and the adherence report ask for text *beside* the
 * image, and an unqualified "leave it out" reaches them.
 *
 * `promptCompiler.test.ts` slices each section and asserts, under every category, that both copies
 * carry the ranking, the ban on a compromise, and that boundary — so a half cannot be dropped from
 * one of them, and neither can drift out of the section it belongs in. What the tests cannot hold is
 * the *wording*: they match on fixed substrings, so a qualifying clause appended to either copy
 * would leave them green. Read both when either changes.
 *
 * **The CAMERA section states one of three orientations, and the plan declares which**
 * (`SheetPlan.orientation`, read as `ORIENTATION`). A sheet turned to its yaws keeps all of that section:
 * the subject's own left and right, the one-sided-feature default, the yaw block and the primary
 * assembly direction. An icon sheet held every icon at "object yaw 0°" and called a component "turned
 * off it because the piece reads better that way" a defect, above a category offering isometric icon
 * styles and a diagonal framing — so `OWN_POSE` states the shared camera and poses each subject for its
 * own read, and `PICTURE_PLANE` tells the overlay sheet that its pieces lie flat under no camera, since
 * a square ring drawn through an isometric one comes back a diamond. The CONTRACT section's precedence, the
 * self-audit's camera check and the Sol hand-off's list follow the same answer, and the backdrop item
 * says a full-bleed square lies flat whatever the camera. **The SUBJECT section's opening and closing
 * read `SheetPlan.subjectScope` the same way**: one design, what a set's members share above entries
 * that each carry their own, or the set a sheet of overlay pieces is laid over, whose materials a
 * cooldown wedge must not wear.
 *
 * Mirrored verbatim in `docs/todo/baseline-prompt-new.md` §3, which is where the reasoning behind
 * each rule lives. This constant is the one the app emits and therefore the source of the pair, so
 * a change made here is copied over that fence in the same commit —
 * `tests/prompt-template-mirror.test.ts` compares the two character for character and fails the
 * build if they ever disagree.
 */
export const PROMPT_TEMPLATE = `# MODULAR SPRITE-SHEET SPECIFICATION — [DEFINE:CATEGORY]

You are producing a **reference sheet for game-asset extraction**: an exploded grid of isolated,
reusable components that will be cut apart and reassembled. It is not an illustration, a scene,
or a character portrait. Every rule below serves extraction.

## [SECTION:CONTRACT]. NON-NEGOTIABLE OUTPUT CONTRACT

Satisfy this section before any aesthetic consideration.
[IF:COMPONENTS_ARE_WHOLE!=yes]

[N]. Exactly [DEFINE:COMPONENT_TALLY], each visibly separate, none touching or
   overlapping — and none carrying another: a component that arrives with a neighbouring piece
   still attached to it is two components merged into one.
[/IF]
[IF:COMPONENTS_ARE_WHOLE]

[N]. Exactly [DEFINE:COMPONENT_TALLY], each visibly separate, none touching or
   overlapping — and each one complete drawing of its own: two entries drawn as one picture are two
   entries merged, not one component.
[/IF]
[N]. The delivered image is [DEFINE:ASPECT_DESCRIPTION] canvas.
[N]. Background is uniform [DEFINE:BACKGROUND_KEY_DESCRIPTION], filling all space between
   components. No gradient, texture, vignette, cast shadow, contact shadow or ground plane.
[IF:KEY_COLOUR]
   That colour belongs to the background alone: no part of any component is drawn in it, or in a
   shade near enough to be taken for it, whatever colour anything below names.
[/IF]
[IF:KEY_COLOUR!=yes]
[IF:PAINTS_NAMED_CHECKERBOARD!=yes]
   Deliver that transparency as the file’s alpha channel. A drawn checkerboard, a grid of grey
   squares or a flat matte in place of it is a painted background and fails this rule.
[/IF]
[IF:PAINTS_NAMED_CHECKERBOARD]
   Deliver that transparency as the file’s alpha channel: every pixel between the components is
   empty, with nothing painted there.
[/IF]
[/IF]
[IF:OWN_BACKDROP]
   Each component is a square painted edge to edge, its subject and the backdrop behind it together,
   and that backdrop belongs to the component, not to the background: the background is only the
   gutters between the squares, so [DEFINE:BACKGROUND_KEY_DESCRIPTION] fills those gutters and never
   shows inside a square. What this item forbids the background it forbids the gutters, never a
   square’s own backdrop. [DEFINE:BACKDROP_DESCRIPTION] The interior detail and the materials the
   subject definition names are the subject’s, never the backdrop’s.
   Every square lies flat in the picture plane, square to the screen, with level edges and right-angled
   corners whatever the camera: the camera governs the subject inside a square, never the square.
[IF:KEY_COLOUR]
   The backdrop keeps clear of the key colour as every part of a component does.
[/IF]
[/IF]
[IF:ENGINE_OPACITY]
   Every component is drawn opaque at full strength, including one that is translucent in use: a veil
   or a wedge is one solid shape, and a glow or a halo is two or three stepped bands of solid colour,
   each with a hard edge. The engine applies each component’s opacity and blending when it lays it over
   the artwork beneath, so nothing is drawn see-through, feathered or fading into the background.
[IF:KEY_COLOUR]
   Every band keeps clear of the key colour as every part of a component does.
[/IF]
[IF:KEY_COLOUR!=yes]
   The alpha channel is fully opaque across every component and fully transparent between them, with
   no partial alpha anywhere.
[/IF]
[/IF]
[IF:LETTERING_IS_A_COMPONENT!=yes]
[N]. No text, labels, numbers, captions, watermarks or signatures anywhere in the image.
[/IF]
[IF:LETTERING_IS_A_COMPONENT]
[N]. The components the inventory lists are characters, and they are the **only** lettering this
   image carries. No watermark, signature, caption, legend, index number or codepoint anywhere in
   it, and nothing written beside a component to name it — grid position is the only identity a
   component has, exactly as it is on every other sheet. No two components are drawn touching or set
   side by side as a word, a name or a specimen line.
[/IF]
[N]. Nothing annotating the image: no arrows, callouts or grid lines, and no frame or border around
   the image or around a component.
[N]. One consistent scale across every component: [DEFINE:SCALE_EXAMPLE_DESCRIPTION].
[N]. Render every component directly at the delivered output resolution. Do not compose at a larger
   virtual canvas and downscale, and do not upscale a smaller one.
[IF:NATIVE_GRID]
   What that forbids is **resampling** — any resize that invents intermediate values, softens a
   boundary or leaves a pixel edge blurred. A native pixel grid presented at a whole-number multiple
   does none of that, and is what this sheet asks for: the block headed “${NATIVE_GRID_HEADING}”
   states the grid and the multiple, and every edge in the delivered image is an edge that was drawn
   on that grid.
[/IF]
[IF:RENDER_STYLE=PIXEL_ART,RETRO_PIXEL_ART]
[N]. One square-pixel grid at one pixel density across the entire sheet. No anti-aliasing on
   silhouette edges, no smooth gradients, no sub-pixel blending, no vector-smooth curves.
[/IF]
[IF:PALETTE]
[N]. Every colour on every component comes from the palette this specification fixes, and no colour
   outside it appears anywhere on them. The background field is the exception.
[IF:KEY_COLOUR]
   It stays the key colour named above.
[/IF]
[IF:KEY_COLOUR!=yes]
   It stays fully transparent, and takes no colour from the palette.
[/IF]
[/IF]
[IF:MULTI_DIRECTION]
[N]. A component the inventory lists in more than one direction is one component, drawn once per
   direction: each drawing is that same geometry turned to its own object yaw — never one view
   repeated, never a mirrored copy, never the same view with its details moved.
[/IF]

### ${SCOPE_AND_PRECEDENCE_HEADING}
[IF:SERIES]

**This is sheet [DEFINE:SERIES_POSITION] of [DEFINE:SERIES_TOTAL] of one deliverable, and the count
above is this sheet’s own.** The other sheets are generated separately, each from its own copy of
this specification, and section [SEC:ASSEMBLY] says what each of them carries. Draw this sheet’s inventory and
nothing else: never add a component because the set looks incomplete without it, and never drop one
because another sheet carries something like it.
[/IF]
[IF:RETURNS_TEXT]

**The subject’s category decides what kind of components this sheet may contain; the inventory in
section [SEC:INVENTORY] then names the exact set within that kind.** These two can never legitimately disagree. If
the inventory below describes components that do not belong to [DEFINE:CATEGORY_ARTICLE] [DEFINE:CATEGORY] — anatomy on a
building, floor tiles on a character — this specification is malformed. Say so rather than resolving
it: drawing what the inventory asks for is how a sheet ends up being the wrong subject entirely.
**That settles before the precedence order below is reached** — a category disagreement is a fault
to report, never a conflict to rank.
[/IF]
[IF:ORIENTATION=SHEET_YAW]
[IF:COMPONENTS_ARE_ONE_SET!=yes]

**Where two instructions pull against each other**, satisfy them in this order: the component count
and inventory · each component’s identity and grid position · the object orientation each component
is asked for · the fixed camera, one scale and pivot compatibility · subject identity · the render
style · surface aesthetics. Nothing later overrides anything earlier, so a general aesthetic
preference never overrules a component’s stated direction.
[/IF]
[IF:COMPONENTS_ARE_ONE_SET]

**Where two instructions pull against each other**, satisfy them in this order: the component count
and inventory · each component’s identity and grid position · the object orientation each component
is asked for · the fixed camera, one scale and pivot compatibility · set identity · the render
style · surface aesthetics. Nothing later overrides anything earlier, so a general aesthetic
preference never overrules a component’s stated direction.
[/IF]
[/IF]
[IF:ORIENTATION!=SHEET_YAW]

**Where two instructions pull against each other**, satisfy them in this order: the component count
and inventory · each component’s identity and grid position ·
[IF:ORIENTATION=OWN_POSE]
the one camera and the one scale every component shares ·
[/IF]
[IF:ORIENTATION=PICTURE_PLANE]
every component lying flat in the picture plane, at one scale ·
[/IF]
[IF:COMPONENTS_ARE_ONE_SET!=yes]
subject identity ·
[/IF]
[IF:COMPONENTS_ARE_ONE_SET]
set identity ·
[/IF]
the render style · surface aesthetics. Nothing later overrides anything earlier, so a general
aesthetic preference never overrules what a component’s own entry states.
[/IF]
[IF:VALIDATION_PASS]

**This sheet’s render style is a validation pass, and what it states about the surface outranks the
colour and material attributes of the subject and of every inventory entry.** Section [SEC:STYLE] says
what the pass withholds and what is drawn in its place; a pass that lost to the colours named above,
or to a colour an entry in section [SEC:INVENTORY] names, would deliver the finished sheet it was run
instead of. Everything else in the subject definition and the inventory keeps the rank the order
above gives it.
[/IF]

**An exclusion in section [SEC:EXCLUSIONS] outranks every attribute that asks for the same visible element.**
Where the subject definition, the render style or any other description names something section [SEC:EXCLUSIONS]
excludes, leave that element out of the image entirely — never satisfy both by drawing a reduced,
integrated or decorative version of it. That decides what a component *shows*, not which components
exist: where section [SEC:INVENTORY] lists an entry section [SEC:EXCLUSIONS] excludes, draw the entry, because the count and
inventory rank first and an omitted one mis-maps every component after it.

---

## [SECTION:SUBJECT]. SUBJECT DEFINITION
[IF:SUBJECT_SCOPE=ONE_DESIGN]

This section is the **sole authority** for the subject’s design. Do not invent, infer or embellish
any attribute not stated here.
[/IF]
[IF:SUBJECT_SCOPE=SHARED_BY_SET]

This section states what every member of the set shares, and is the **sole authority** for that. Each
member’s own design is its entry in section [SEC:INVENTORY]: where an entry states something this list also states,
the entry wins for that member. Do not invent, infer or embellish any attribute that neither of them
states.
[/IF]
[IF:SUBJECT_SCOPE=LAID_OVER]

This section describes the set that the components on this sheet are laid over, and **never the
components themselves**: each component’s design is its own entry in section [SEC:INVENTORY].
[/IF]
[IF:SUBJECT_SCOPE!=LAID_OVER]

**An attribute that is absent from this list is yours to decide** — choose the plainest option
consistent with what *is* stated, rather than inventing a distinctive one. Absence is a delegation,
not an omission to be filled dramatically.
[/IF]

- Category: [DEFINE:CATEGORY]
[OPTIONAL:SPECIES             | - [DEFINE:SPECIES_LABEL]: [DEFINE:SPECIES]]
[OPTIONAL:GENDER              | - [DEFINE:GENDER_LABEL]: [DEFINE:GENDER]]
[OPTIONAL:AGE                 | - [DEFINE:AGE_LABEL]: [DEFINE:AGE]]
[OPTIONAL:ROLE                | - [DEFINE:ROLE_LABEL]: [DEFINE:ROLE]]
[OPTIONAL:SETTING             | - [DEFINE:SETTING_LABEL]: [DEFINE:SETTING]]
[OPTIONAL:BUILD               | - [DEFINE:BUILD_LABEL]: [DEFINE:BUILD]]
[OPTIONAL:SILHOUETTE          | - [DEFINE:SILHOUETTE_LABEL]: [DEFINE:SILHOUETTE]]
[OPTIONAL:FACE_HEAD           | - [DEFINE:FACE_HEAD_LABEL]: [DEFINE:FACE_HEAD]]
[OPTIONAL:ANATOMY             | - [DEFINE:ANATOMY_LABEL]: [DEFINE:ANATOMY]]
[OPTIONAL:CLOTHING            | - [DEFINE:CLOTHING_LABEL]: [DEFINE:CLOTHING]]
[OPTIONAL:WORN_DETAILS        | - [DEFINE:WORN_DETAILS_LABEL]: [DEFINE:WORN_DETAILS]]
[OPTIONAL:PRIMARY_COLOURS     | - [DEFINE:PRIMARY_COLOURS_LABEL] (dominant): [DEFINE:PRIMARY_COLOURS]]
[OPTIONAL:ACCENT_COLOURS      | - [DEFINE:ACCENT_COLOURS_LABEL] (highlights only): [DEFINE:ACCENT_COLOURS]]
[OPTIONAL:MATERIALS           | - [DEFINE:MATERIALS_LABEL]: [DEFINE:MATERIALS]]
[OPTIONAL:ADDITIONAL_ANATOMY  | - [DEFINE:ADDITIONAL_ANATOMY_LABEL]: [DEFINE:ADDITIONAL_ANATOMY]]

[IF:SUBJECT_SCOPE!=LAID_OVER]
Every fitted, applied and worn attribute listed above is **painted onto** the component it sits on,
never drawn as a separate piece.
[/IF]
[IF:SUBJECT_SCOPE=LAID_OVER]
Every attribute listed above belongs to that set and **describes none of these components**: no
material, condition, finish or detail named there is drawn into one.
[/IF]
[IF:CLOTHING_IS_A_COMPONENT]
**[DEFINE:CLOTHING_LABEL]** is excepted: section [SEC:INVENTORY] draws it as components of its own.
[/IF]
[IF:CLOTHING_STYLES_COMPONENTS]
**[DEFINE:CLOTHING_LABEL]** is excepted: it is the style every component in section [SEC:INVENTORY] is drawn in —
its line, its finish and its edges — and what each component is stays its own entry’s.
[/IF]
[IF:CLOTHING_DRAWN_ELSEWHERE]
**[DEFINE:CLOTHING_LABEL]** is excepted: it is the style of the pieces another sheet of this series draws,
and no component on this sheet is drawn in it or carries one of those pieces. An element that a
component’s own entry in section [SEC:INVENTORY] names, or that another line above asks for, is part of that
component and is drawn, however closely it resembles one of those pieces.
[/IF]
[IF:ADDITIONAL_ANATOMY]
[IF:ANATOMY_PER_VIEW]
**[DEFINE:ADDITIONAL_ANATOMY_LABEL]** is excepted: section [SEC:INVENTORY] lists each piece named there
separately, drawn at every facing this sheet covers and counted once per view, like the components
beside it.
[/IF]
[IF:ANATOMY_PER_VIEW!=yes]
**[DEFINE:ADDITIONAL_ANATOMY_LABEL]** is excepted: section [SEC:INVENTORY] lists each piece named there
separately and counts it as a component of its own.
[/IF]
[/IF]
[IF:SUBJECT_SCOPE=ONE_DESIGN]
Do not infer props, weapons or equipment from the role: if it is not listed above, it does not exist.
[/IF]
[IF:TINT_MASK]

**Every component is a tint mask**, drawn in neutral greys alone with no hue anywhere in it, because the
engine multiplies a team or faction colour over it at runtime. Every colour this list or an entry in
section [SEC:INVENTORY] names is drawn as its own lightness in grey, and a part told apart from its neighbour by
colour, here or in section [SEC:STYLE], is told apart by a clear step in grey. The lightest greys are where the
tint shows strongest.
[/IF]
[IF:SUBJECT_SCOPE=LAID_OVER]
A component takes its shape, and any colour or value it has, from its own entry, and is drawn at the
outline weight of the set it is laid over.
[IF:LIGHTING_STATED]
It is lit under the lighting model section [SEC:STYLE] states, as that set is.
[/IF]
[OPTIONAL:ACCENT_COLOURS      | Where its entry names neither a colour nor a value, it is drawn in the **[DEFINE:ACCENT_COLOURS_LABEL]** above, and in no other colour this list names.]
[/IF]
[IF:SUBJECT_SCOPE!=LAID_OVER]

Material descriptions define **visual identity, not rendering complexity**. Translate every
material into the simplified shapes and controlled value bands of the selected render style.
[/IF]
[IF:IDENTITY_LOCK]

### Identity lock — match a previous sheet
[IF:COMPONENTS_ARE_ONE_SET!=yes]
This sheet depicts the same individual as a previously generated one. Reproduce exactly:
[/IF]
[IF:COMPONENTS_ARE_ONE_SET]
This sheet draws further members of the set a previously generated sheet drew. Reproduce exactly:
[/IF]
[DEFINE:IDENTITY_LOCK]
Where this conflicts with anything above, the identity lock wins.
[/IF]

---

## [SECTION:STYLE]. RENDER STYLE

- Style: [DEFINE:RENDER_STYLE_DESCRIPTION]
[IF:VALIDATION_PASS!=yes]
- Surface-detail intensity: [DEFINE:SURFACE_DETAIL_DESCRIPTION]
[IF:INTERIOR_DETAIL_STATED]
  Inside each form, the **[DEFINE:INTERIOR_DETAIL_FIELD]** section [SEC:SUBJECT] states decides what is drawn: this
  level never adds detail it rules out, and never removes a line it asks for.
[/IF]
[/IF]
- Resolution profile: [DEFINE:RESOLUTION_PROFILE_DESCRIPTION]
[IF:ASSEMBLED_TARGET]
[IF:RIG_CONTRACT!=yes]
[OPTIONAL:SPRITE_TARGET_SIZE  | - Target assembled size, for the complete subject once its pieces are put together: [DEFINE:SPRITE_TARGET_SIZE]. This sheet draws the pieces, not the assembly, so no single component is this size — each is drawn at whatever share of the whole it occupies.]
[/IF]
[IF:RIG_CONTRACT]
[OPTIONAL:SPRITE_TARGET_SIZE  | - Target assembled size, for the complete subject once its pieces are put together: [DEFINE:SPRITE_TARGET_SIZE]. This sheet draws the pieces, not the assembly, and section [SEC:RIG] states the size of every one of them within that frame.]
[/IF]
[/IF]
[IF:ASSEMBLED_TARGET!=yes]
[OPTIONAL:SPRITE_TARGET_SIZE  | - Target component size: [DEFINE:SPRITE_TARGET_SIZE]]
[/IF]
[OPTIONAL:DISPLAY_REDUCTION   | - Smallest display size: [DEFINE:DISPLAY_REDUCTION]]
[IF:VALIDATION_PASS!=yes]
[IF:PALETTE!=yes]
- Palette strategy: [DEFINE:PALETTE_DESCRIPTION]
[/IF]
- Edge / outline treatment: [DEFINE:OUTLINE_DESCRIPTION]
[/IF]
[IF:LIGHTING_STATED]
- Lighting model: [DEFINE:LIGHTING_DESCRIPTION]
[/IF]
[IF:VALIDATION_PASS]

[DEFINE:VALIDATION_PASS_DESCRIPTION]
[/IF]
[IF:HARDWARE_PROFILE]

### Target hardware — [DEFINE:HARDWARE_NAME]

These components are artwork for [DEFINE:HARDWARE_NAME], and have to be drawable on it. Its limits
are not a period flavour to gesture at; they are what the machine could put on a screen:

[DEFINE:HARDWARE_CONSTRAINTS]

Work to those figures rather than to a modern impression of them. Where one of them pulls against an
aesthetic preference stated elsewhere in this section, the hardware wins.
[/IF]
[IF:PALETTE]

### Palette — [DEFINE:PALETTE_NAME]

[DEFINE:PALETTE_SPECIFICATION]
[/IF]
[IF:STYLE_REFERENCE]

### Art direction reference
[IF:STYLE_REFERENCE_NAMED]

These components are drawn to match the art direction of [DEFINE:STYLE_REFERENCE_NAME]. Reproduce
what that artwork measurably does, rather than a general impression of it.
[/IF]

The look is fixed by the following. Each states something the settings above have no way to say:

[DEFINE:STYLE_REFERENCE_CHARACTERISTICS]

Treat those as measurements and work to them directly. Where one pulls against a setting stated
earlier in this section, the setting wins — it is what this particular sheet asked for.
[/IF]
[IF:NATIVE_GRID]

### ${NATIVE_GRID_HEADING}

[IF:RIG_CONTRACT!=yes]
**The target component size above is a native pixel grid, not a count of delivered pixels.** It is
the grid a whole subject is drawn on, with every smaller piece in proportion to it on that same
grid, and it is where detail stops.
[/IF]
[IF:RIG_CONTRACT]
**The piece sizes in section [SEC:RIG] are a native pixel grid, not a count of delivered pixels.**
They are the grid the whole figure is drawn on, every piece in proportion to the rest of it on that
same grid, and it is where detail stops.
[/IF]
Draw each component there first, then deliver the finished grid
enlarged by a whole number — **[DEFINE:NATIVE_GRID_SCALE]× or more** — so that each native pixel becomes a solid square
block of identical delivered pixels, with hard edges between blocks and no interpolation, blending
or softened edge anywhere in the enlargement.

The enlargement adds nothing: it multiplies pixels that were already placed, so no component carries
a feature, an outline or a colour boundary finer than one native pixel. Interior detail beyond what
the grid above can hold means the component was not drawn on it.
[/IF]
[IF:RENDER_STYLE=PIXEL_ART,RETRO_PIXEL_ART]

### Pixel discipline
- Build every form from deliberate, contiguous pixel clusters placed by intent.
- No feature smaller than [DEFINE:MIN_FEATURE_SIZE].
- Diagonals use clean, regular staircase patterns. Where section [SEC:INVENTORY] lists a piece and its bilateral
  counterpart as two separate components — a left-side piece and its right-side one — equivalent
  edges on the two use identical staircase patterns.
[IF:MULTI_DIRECTION]
  That is a rule about two different parts, and it never applies to two views of one part: a
  directional view comes from rotation and occlusion, never from reflecting another view.
[/IF]
- No doubled contours, overlapping outline strokes or irregular edge chatter.
- Do not render materials as microtexture: no scratches, etched strokes, fabric weave, pores,
  grain, crosshatching, repeated reflective streaks, sparkle noise, scattered single-pixel
  highlights or painterly brush marks. Materials read through **colour and value blocking**.
[OPTIONAL:INTERIOR_LINE_TECHNIQUE | - *[DEFINE:INTERIOR_LINE_TECHNIQUE]*, the **[DEFINE:INTERIOR_DETAIL_FIELD]** section [SEC:SUBJECT] states, is excepted from that ban: draw its lines as deliberate, contiguous runs of pixels no finer than the smallest feature above, never as scratches, grain or noise.]
- **Do not produce smooth artwork that has been downscaled.** Every pixel is placed deliberately;
  the image must survive inspection at 1:1 with no anti-aliased edges.
[OPTIONAL:SMALL_SCALE_DISCIPLINE | [DEFINE:SMALL_SCALE_DISCIPLINE]]
[/IF]
[IF:RENDER_STYLE!=PIXEL_ART,RETRO_PIXEL_ART]
[IF:VALIDATION_PASS!=yes]

### Surface discipline
- Keep surface treatment consistent across every component; a technique used on one piece is used
  on all of them.
- Detail serves silhouette and material read, not density. Preserve readable component scale
  before preserving surface detail.
[/IF]
[/IF]

---

## [SECTION:CAMERA]. PROJECTION, CAMERA AND OBJECT ORIENTATION
[IF:ORIENTATION!=PICTURE_PLANE]

- Projection: [DEFINE:PROJECTION_DESCRIPTION]
[IF:CAMERA_ELEVATION_STATED]
- Camera elevation: [DEFINE:CAMERA_ELEVATION]° above the horizon
[/IF]
[/IF]
[IF:ORIENTATION=SHEET_YAW]
- Directions required: [DEFINE:DIRECTIONS_DESCRIPTION]
- Primary assembly direction: [DEFINE:PRIMARY_DIRECTION]

[IF:MULTI_DIRECTION]
### One fixed camera, and components that turn beneath it
[/IF]
[IF:MULTI_DIRECTION!=yes]
### One fixed camera, and orientation that comes from the component
[/IF]

**The camera never moves.** Camera position, camera elevation, **camera azimuth**, projection type,
[IF:KEY_LIGHT]
focal characteristics, sprite scale, pixel density and lighting direction are identical for every
component on the sheet. A component drawn through a *different camera* — another elevation,
projection, scale or key-light direction — is a defect.
[/IF]
[IF:KEY_LIGHT!=yes]
focal characteristics, sprite scale, pixel density and lighting are identical for every component on
the sheet. A component drawn through a *different camera* — another elevation, projection or scale —
or lit differently from the rest is a defect.
[/IF]

**A direction is never produced by moving the camera.** It is produced by rotating the *component*
about its own local vertical axis beneath that fixed camera. **Camera azimuth is fixed; object yaw
is what varies.** Those are two different quantities: “one camera” constrains the first and says
nothing about the second.
[IF:MULTI_DIRECTION]
So it never means that every component faces the same way.
[/IF]

### The subject’s own left and right

**Wherever “left” and “right” below name a side, it is the subject’s own and never the image’s.**
Its right is the side a quarter turn clockwise from its front axis seen from above, and its left the
side a quarter turn anticlockwise; both belong to the subject rather than to the picture, so where a
feature lands on screen says nothing about which side of the subject it is on. Where a rule means the
image’s sides instead, it says so by naming the screen or the frame.

**A feature the subject has on one side and not the other belongs to that side, and which side it is
gets settled before anything is drawn.** Where section [SEC:SUBJECT] names such a feature without saying which
side carries it, **put it on the subject’s left** — a fixed default, not a choice, because a side
each sheet picks for itself is a side they pick differently. Hold it there for every component and
every drawing, and never resolve it by giving the subject a matching copy on the other side: a
one-sided feature stays one-sided, and where a turn takes it out of view, letting it be hidden is the
correct answer.
[IF:ONE_SIDED_FEATURES]

### ${ONE_SIDED_FEATURES_HEADING}

Section [SEC:SUBJECT] names the following, and each is on the subject’s left by the rule above. This is not a
summary of that rule but the answer it produces for this subject, so draw each one exactly as stated
here in every component that carries it, and expect a delivered sheet to be checked against it line
by line.

[DEFINE:ONE_SIDED_FEATURE_LEDGER]
[IF:IDENTITY_LOCK]

**Where the identity lock in section [SEC:SUBJECT] fixes one of these to the subject’s right, the lock wins and this
entry is read with its two flanks exchanged** — the feature is then fully presented in the view named
above as hiding it, and hidden in the view named as presenting it. The lock records what the earlier
sheets actually drew; the list above is what the default settles on where nothing else has.
[/IF]
[IF:PLAN_VIEW!=yes]

**Where a view leaves one of them hidden, hidden is the finished answer.** Do not rotate it into
shot, do not slide it round the body, and do not draw a second copy on the other flank to keep the
composition balanced.
[IF:MIRROR_PAIRS]
A view in which one of these reads at the same prominence as the view opposite it is a reflection,
whatever else about the two is correct.
[/IF]
[/IF]
[/IF]

[IF:MULTI_DIRECTION]
### The object yaws this sheet requires
[/IF]
[IF:MULTI_DIRECTION!=yes]
### The object yaw this sheet requires
[/IF]

[DEFINE:DIRECTIONAL_ROTATION]
[IF:MULTI_DIRECTION]

### Rotation, not redesign

Each directional set is **one** physical component, turned — not several designs of it. Hold
constant across its views: overall dimensions and proportions · joint, socket and attachment
geometry · colour blocking and material regions · plate, panel and armour arrangement · identifying
markings · the number and placement of every distinctive feature. Only what the turn itself changes
may change. A feature on the component’s left rear stays on its left rear: it lands somewhere
else on screen after the turn, and it must never migrate, multiply, vanish or be redrawn to make two
views look different. The variety comes from rotation, not mutation.

### One turntable, not several drawings

The yaws above are frames of **one turntable**: a starting orientation, then that same physical
object turned further, then turned further again. Take them in that order:

[DEFINE:TURNTABLE_SEQUENCE]

Each drawing is the one before it after the turn stated there — not a fresh design of what its name
describes. A view worked out from its own name instead is where a component quietly loses the
arrangement it had one cell earlier, and it is what every check below catches only after the fact.
[IF:PLAN_VIEW!=yes]

### Which side each turn brings towards the camera

[DEFINE:LEADING_SIDE_LEDGER]

**A one-sided feature is at its most exposed while its own side is the near one, and foreshortened,
partly occluded or hidden outright once that side has turned away.** That change is what separates
two opposite turns of an asymmetric object from one drawing and its reflection — it is the whole of
the difference, and a sheet that omits it has delivered the reflection. A feature that reads at the
same prominence in a view leading with its side and a view leading with the other has not turned with
the subject: it has crossed to the other side of it, which makes the second drawing a different
subject.
[/IF]

### Landmarks are the evidence that it rotated

Every directional component has a **front axis** and a **rear axis** — the ends that would lead and
trail if it moved forward. For this subject: [DEFINE:LANDMARK_DESCRIPTION]

[IF:SEES_CANVAS]
Those landmarks turn with the component. **If a component’s front axis still points roughly the same
way on screen in two of its views, that pair has failed** and must be redrawn.
[/IF]
[IF:SEES_CANVAS!=yes]
Those landmarks turn with the component. **If a component’s front axis would point roughly the same
way on screen in two of its views, that pair has failed**, and it is corrected before the sheet is
rendered.
[/IF]

### Silhouette and rotation carry the direction

- Reduced to flat black silhouettes, the views would still be individually identifiable. Direction
  comes from rotated geometry, never from different highlights, markings, glow or rearranged small
  details.
[IF:PLAN_VIEW!=yes]
- Rotation changes what is visible.
[IF:SIDE_VIEW]
  A side view occludes the far side’s features and foreshortens what is left of the front.
[/IF]
[IF:FRONT_AND_REAR_VIEWS]
  A rear view shows the rear surfaces a front view hid and gives them the room the front loses
  there. **A rear view still presenting the surfaces the front view presented is a failed
  rotation**, not a stylistic choice.
[/IF]
[IF:TURNED_AWAY_VIEWS]
  A view turned away from the camera gives the rear surfaces the room the front loses there, and
  keeps only as much of the front as its yaw above leaves visible. **A view turned away still
  presenting the surfaces a view turned towards the camera presented is a failed rotation**, not a
  stylistic choice.
[/IF]
- **A mirrored copy is not a rotation.** Mirroring flips handedness in the image without exposing a
  single surface that turning the component would reveal, so it may never stand in for a turned view.
[IF:MIRROR_PAIRS]
- **This sheet holds both members of an opposite-turn pair** — [DEFINE:MIRROR_PAIRS_DESCRIPTION] —
  whose silhouettes come out roughly complementary on screen, which is exactly where a flipped copy
  is most tempting to substitute. They are opposite turns of one object and never one another
  flipped: a feature the subject carries on one side only sits at full prominence in the member that
  turns that side towards the camera, and the other member keeps at most what its own yaw above
  leaves visible of it. Two views that match after flipping one are one view delivered twice.
[/IF]
[/IF]
[IF:PLAN_VIEW]
- **This camera is directly overhead, so a turn hides nothing and reveals nothing.** Every view shows
  the same top surface, and the direction is carried by where that surface points: the component
  turns within the image plane, and its front and rear ends, its two flanks and every asymmetry it
  carries turn with it. **A view whose top surface points the way another’s does is a failed
  rotation**, not a stylistic choice.
- **A mirrored copy is not a rotation.** Flipping a view does point its front axis where some other
  yaw would have pointed it, which is what makes the substitution tempting — but it turns nothing.
  The subject’s own left and right come out swapped, so what it produces is a left-handed copy of a
  view this sheet already holds rather than a view of its own.
[IF:MIRROR_PAIRS]
- **This sheet holds both members of an opposite-turn pair** — [DEFINE:MIRROR_PAIRS_DESCRIPTION] —
  which is exactly where a flipped copy is most tempting to substitute, and from directly overhead
  nothing else in the image contradicts one. They are opposite turns of one object, so a feature the
  subject carries on one side only stays on that side of its own body in both — which puts it above
  the middle of the frame in one member and below it in the other. Flipping one to make the other
  leaves it on the same side of that line, on the subject’s wrong side.
[/IF]
[/IF]
- **Rotation never swaps the subject’s own left and right.** Every view is this same subject turned
  through the yaw stated above, so an asymmetric feature stays on the side of the subject it belongs
  to at every one of them; a view that moved one across is a different subject, not a different
  angle.
- **No view is obtained by flipping, reflecting, symmetry-completing or mirror-redrawing another
  one.** What each view shows is worked out from that view’s own yaw and from nothing else. This is
  a rule about how a view is *produced*, so it holds even where the result would have looked right.
- **A one-sided feature is never kept in shot by drawing a second copy of it on the other side.**
  Where the turn takes that feature away from the camera, occluding it is the correct answer and
  duplicating it is not: physical continuity outranks a balanced composition, and a symmetrical
  subject is a different subject.

Each of these is the easy way out of the rules above, and each is a defect: two views of one
component facing effectively the same way ·
[IF:SIDE_VIEW]
a “side” view that is a three-quarter view with altered details ·
[/IF]
[IF:DIAGONAL_VIEWS_ONLY]
a diagonal view drifted square to the front, a side or the rear ·
[/IF]
[IF:FRONT_AND_REAR_VIEWS]
a rear view that is the front view with its details moved ·
[/IF]
[IF:TURNED_AWAY_VIEWS]
[IF:PLAN_VIEW!=yes]
a view turned away from the camera that is a view turned towards it with its details moved ·
[/IF]
[/IF]
a view produced by mirroring another · a view produced by moving the camera · direction signalled
by changing details while the orientation stays put.

### What “primary assembly direction” means

It is the direction for every component the inventory does **not** give a direction of its own, and
the direction the assembled pose faces. It is not a house style for the sheet. **Wherever section [SEC:INVENTORY]
names a direction for a component, that direction wins outright** — never pull a directional
component back towards the primary assembly direction because the rest of the sheet uses it.
[/IF]
[IF:MULTI_DIRECTION!=yes]

### What “primary assembly direction” means

It is the direction the assembled subject faces, and the direction of every component section [SEC:INVENTORY] does
not give one of its own. On this sheet it is the single object yaw stated above, so wherever that
section says “the primary direction” it means that yaw and nothing else. It is not a house style,
and a component turned off it because the piece reads better that way is a defect.
[/IF]
[/IF]
[IF:ORIENTATION=OWN_POSE]

### One fixed camera, and a pose that comes from each entry

**The camera never moves.** Camera position, camera elevation, **camera azimuth**, projection type,
[IF:KEY_LIGHT]
focal characteristics, sprite scale, pixel density and lighting direction are identical for every
component on the sheet. A component drawn through a *different camera* — another elevation,
projection, scale or key-light direction — is a defect.
[/IF]
[IF:KEY_LIGHT!=yes]
focal characteristics, sprite scale, pixel density and lighting are identical for every component on
the sheet. A component drawn through a *different camera* — another elevation, projection or scale —
or lit differently from the rest is a defect.
[/IF]

**The camera is shared; the object’s yaw is not.** No component is a view of another, so each
subject is posed as its own entry in section [SEC:INVENTORY] and the subject definition in section [SEC:SUBJECT] state —
upright, turned to whatever yaw shows it best, or laid diagonally across its cell — for the clearest
read of its silhouette beneath that one camera. Two subjects at different yaws are correct, and none
is turned to match its neighbour; a subject drawn through a different camera is the defect.
[/IF]
[IF:ORIENTATION=PICTURE_PLANE]

### Flat pieces, with no camera angle

**Every component on this sheet is a flat shape lying in the picture plane, square to the screen, and
no projection or camera angle applies to it.** Each is laid over finished artwork in screen space, so
it keeps its true proportions on screen: a square keeps level top and bottom edges, upright sides
and right-angled corners, and a circle stays a circle — never the diamond, parallelogram or ellipse
a projection would turn either into. Nothing on it has a top surface, a side, a depth or a yaw, and
every component is drawn at the same scale and pixel density. A component drawn at an angle to the
screen is a defect.
[/IF]

---

## [SECTION:INVENTORY]. COMPONENT INVENTORY

[DEFINE:CATEGORY_GUARD]

[DEFINE:COMPONENT_BREAKDOWN]

Draw every entry in full, and one separate visible component for each item it names — an entry
marked **×N** names N of them, an entry naming or referring to several facings names one drawing at
each, and an entry carrying both names N separate components at each of those facings. Do not merge
entries, substitute duplicates, add filler, or omit entries. [DEFINE:CATEGORY_ASSEMBLY_INSTRUCTION]
[IF:BOUNDARY_PARAGRAPH]

### A component ends at its own boundary

Every entry is drawn **in isolation, as a severed part** — never as the whole subject with the
other parts faded, cropped or hidden, and never complete with its neighbours. A component includes
nothing another entry names and nothing the assembled subject would attach to it: where a piece
meets a neighbouring piece in the assembled subject, this drawing **stops at that join**, finished
with a clean edge or socket, and the neighbouring piece appears nowhere on it — not attached, not
sketched in, not trailing off the cell. Drawing a listed part together with the parts it connects
to is the single most common failure of sheets like this: it merges components that are counted
separately, and it makes the cut-out part unusable.
[/IF]

### Placement is the only identity map

Nothing on this sheet names a component, so **grid position is how each component is identified**. Lay
the components out in strict reading order across the image — screen-left to screen-right, then top
to bottom — in exactly the order the inventory above lists them. A reordered, merged or omitted entry silently mis-maps every
component after it.

---
[IF:RIG_MODE=CUTOUT_RIG]

## [SECTION:RIG]. CUT-OUT RIG REQUIREMENTS

These components are bound to a skeleton and rotated independently at runtime. The rig, not the
artwork, supplies all motion.

### Rest orientation
Draw every piece in its **neutral rest orientation**, not posed: each segment straight and aligned
along its own long axis, and every articulation left at its neutral angle. Never draw a pre-bent
segment — flexion comes from the rig rotating separate rigid segments.
[IF:RIG_CONTRACT]

### ${RIG_GEOMETRY_HEADING}
[DEFINE:RIG_PIECE_GEOMETRY]

These sizes are the engine’s, not a preference: the pieces are assembled by a rig that places each
one against the joint named above at one scale for the whole figure. Draw every piece at its stated
size, or every piece at the same whole multiple of it.
[/IF]

### Pivot registration
- Each piece’s joint end carries a consistent [DEFINE:JOINT_CAP_DESCRIPTION] cap, and **the pivot
  is the centre of that cap**.
- Matching pivots share a diameter: the cap on one segment’s joint end matches the cap on the
  segment it meets there exactly, so the two rotate about one point.
- Cap diameter stays consistent across the sheet for joints of the same kind.

### Overlap margin
Each piece extends **[DEFINE:OVERLAP_MARGIN_DESCRIPTION]** past its pivot centre. Segments that
butt together exactly will show a visible gap the moment the joint rotates.

### No inter-piece shading
A piece must not carry shadow, occlusion or contact shading cast by any *other* piece. Pieces move
independently, so baked-in relationships between them break immediately. Shade each piece as if it
were the only one present.
[IF:MIRRORED_SIDES]

### Mirroring
Left and right versions are mirrored in silhouette but redrawn for their own side. Asymmetric
details stay on the correct side rather than flipping with the mirror — a fitting carried on one side
does not change sides between the left and right sets. **This is the only mirroring the sheet
permits:** a left piece and a right piece are two different parts, whereas a direction is a rotation,
and section [SEC:CAMERA] forbids producing one by mirroring another.
[/IF]
[IF:MIRRORED_SIDES!=yes]

### Mirroring
**No piece on this sheet may be produced by mirroring another.** Where the subject carries a feature
on each of two opposite sides, each piece is drawn for the side it belongs to, so an asymmetric
detail stays where it is rather than changing sides with a flip. A direction is a rotation for the
same reason, and section [SEC:CAMERA] forbids producing one by mirroring another.
[/IF]
[IF:SOCKETS]

### Attachment sockets
Keep these regions clear of fine detail and busy contrast, so equipment can be overlaid later
without fighting what is underneath: [DEFINE:SOCKETS]
[/IF]
[IF:PLAN_VIEW]

### Depth order for this sheet
[/IF]
[IF:PLAN_VIEW!=yes]
[IF:MULTI_DIRECTION]

### Depth order for each direction this sheet covers
[/IF]
[IF:MULTI_DIRECTION!=yes]

### Depth order for this direction
[/IF]
[/IF]

[DEFINE:DEPTH_ORDER_DESCRIPTION]

---
[/IF]
[IF:RIG_MODE=POSE_LIBRARY]

## [SECTION:RIG]. RIGID SEGMENTS AND PIVOTS

Every articulated part is a separate **rigid** component. Never draw a pre-bent segment —
flexion comes from assembling separately oriented rigid segments around shared pivots. Matching
pivots share a diameter and cap geometry so segments register when assembled.

---
[/IF]

## [SECTION:ASSEMBLY]. REQUIRED ASSEMBLY CAPABILITY

The component set must assemble cleanly into: [DEFINE:ASSEMBLY_POSES]
[IF:SERIES]
[IF:SERIES_ONE_CAPABILITY]

**Every sheet of this series delivers that, each over the facings it covers.** The deliverable is
that same capability across all the facings the list below names, and the sheets are generated
separately, each from its own copy of this specification — so this sheet supplies it for the facings
section [SEC:CAMERA] states and for no others.
[/IF]
[IF:SERIES_ONE_CAPABILITY!=yes]

**That is this sheet’s own share of the deliverable, and not the finished series’ capability.** The
series is complete once every sheet listed below has been generated and their components are brought
together. Whatever the assembled set needs that section [SEC:INVENTORY] does not list is drawn on one of the
others.

### The finished series’ capability

Brought together, the sheets of this series deliver all of the following:

[DEFINE:SERIES_CAPABILITY]
[/IF]

### The sheets in this series

[DEFINE:SERIES_SHEETS]
[/IF]

---

## [SECTION:IDENTITY]. IDENTITY CONSISTENCY
[IF:COMPONENTS_ARE_ONE_SET!=yes]

Every component belongs to the **same single subject**. Hold constant across all of them:
silhouette language and proportion · joint and attachment geometry · fitted and structural
regions · primary colour blocking · large identifying accents · material treatment.
[IF:SERIES]

**That list holds across the whole series, not only across this sheet.** A component drawn here has
to sit beside one drawn on another sheet and read as the same object, and those sheets are separate
generations with nothing carried between them but the text of the specification. A sheet that is
consistent within itself and does not match the rest of the series has failed.

**Which side of the subject each one-sided feature sits on is part of what has to match**, and it is
the part nothing but this text can carry. Section [SEC:CAMERA] settles it the same way on every sheet of the
series, which is why it settles it by rule rather than by choice.
[IF:IDENTITY_LOCK]
The identity lock in section [SEC:SUBJECT] is the record of what the other sheets actually drew, which is why it
wins wherever it and the subject definition above it disagree. Where it fixes a side, that side is
already settled and this sheet does not choose one.
[/IF]
[/IF]

Where a component appears at more than one object yaw, it is one persistent three-dimensional form
seen after a turn — every feature stays attached to the same physical region of it, as section [SEC:CAMERA]
requires.
[/IF]
[IF:COMPONENTS_ARE_ONE_SET]

Every component is a member of **one set**, not a part or a view of one subject: each entry in
section [SEC:INVENTORY] is a different member, and an entry drawn more than once states there how its
drawings differ. Hold constant across every member: outline weight and edge treatment · rendering
technique and the treatment of interior detail · the way the palette is used.
[IF:LIGHTING_STATED]
Every member is lit under the one lighting model section [SEC:STYLE] states.
[/IF]

**What tells one member from the next is never held constant** — what it depicts, the shape of what
it depicts, and any colour its entry names. A member that takes its shape or its colour from a
neighbour rather than from its own entry has failed, and so has one that reads as drawn for another
set.
[IF:SERIES]

**That holds across the whole series, not only across this sheet.** A component drawn here has to
sit beside one drawn on another sheet and read as a member of the same set, and those sheets are
separate generations with nothing carried between them but the text of the specification. A sheet
that is consistent within itself and does not match the rest of the series has failed.
[IF:IDENTITY_LOCK]
The identity lock in section [SEC:SUBJECT] is the record of what the other sheets actually drew, which is why it
wins wherever it and the subject definition above it disagree.
[/IF]
[/IF]
[/IF]

---

## [SECTION:EXCLUSIONS]. EXCLUSIONS

Absent from the image entirely:

- [DEFINE:CATEGORY_EXCLUSIONS]
[IF:OWN_BACKDROP!=yes]
- All shadows: cast, contact, drop, and ambient occlusion onto the background.
[/IF]
[IF:OWN_BACKDROP]
- Every shadow on the background: nothing is cast, dropped or occluded onto the gutters between the
  squares. A subject’s own form shading, and a contact shadow it casts on the backdrop inside its
  square, are part of its component and are drawn.
[/IF]
[IF:LETTERING_IS_A_COMPONENT!=yes]
- Text, labels, numbers, captions, watermarks, signatures and legends.
[/IF]
[IF:LETTERING_IS_A_COMPONENT]
- Any lettering other than the characters section [SEC:INVENTORY] lists: watermarks, signatures,
  captions, legends, index numbers, codepoints, and anything written beside a component to name it.
[/IF]
- Anything annotating the sheet: arrows, callouts, colour swatches, grid lines, and frames or
  borders around the image or around a component.
- [DEFINE:CATEGORY_ASSEMBLY_EXCLUSION]
[IF:SUBJECT_SCOPE!=LAID_OVER]
[IF:CLOTHING_DRAWN_ELSEWHERE!=yes]
- Motion blur and speed lines; and any glow bleeding beyond a component’s silhouette, or particle
  effect, that neither section [SEC:SUBJECT] nor the inventory in section [SEC:INVENTORY] names. A glow or a particle
  effect either of them names belongs to its component and ends at a hard edge with it, never fading
  into the background.
[/IF]
[IF:CLOTHING_DRAWN_ELSEWHERE]
- Motion blur and speed lines; and any glow bleeding beyond a component’s silhouette, or particle
  effect, that neither section [SEC:SUBJECT], apart from its **[DEFINE:CLOTHING_LABEL]** line, nor the inventory in
  section [SEC:INVENTORY] names. A glow or a particle effect either of them names belongs to its component and
  ends at a hard edge with it, never fading into the background.
[/IF]
[/IF]
[IF:SUBJECT_SCOPE=LAID_OVER]
[IF:CLOTHING_STYLES_COMPONENTS!=yes]
- Motion blur and speed lines; and any glow bleeding beyond a component’s silhouette, or particle
  effect, that the inventory in section [SEC:INVENTORY] does not name. A glow or a particle effect it names
  belongs to its component and ends at a hard edge with it, never fading into the background.
[/IF]
[IF:CLOTHING_STYLES_COMPONENTS]
- Motion blur and speed lines; and any glow bleeding beyond a component’s silhouette, or particle
  effect, that neither the inventory in section [SEC:INVENTORY] nor the **[DEFINE:CLOTHING_LABEL]** line of
  section [SEC:SUBJECT] names. A glow or a particle effect either of them names belongs to its component and
  ends at a hard edge with it, never fading into the background.
[/IF]
[/IF]
[OPTIONAL:EXCLUSIONS | - Subject-specific: [DEFINE:EXCLUSIONS]]

**An attribute anywhere above that asks for one of these elements is already overruled** — the
subject definition in section [SEC:SUBJECT] and the render style in section [SEC:STYLE] included. Leave the element out of
the image entirely, and never satisfy both by drawing a reduced, integrated or decorative version of
it. This decides what a component *shows*, not which components exist: where section [SEC:INVENTORY] lists an
entry this section excludes, draw the entry, because dropping it mis-maps every component after it.

---

[IF:DELIBERATES]
## [SECTION:LAYOUT]. LAYOUT AND SELF-AUDIT
[/IF]
[IF:DELIBERATES!=yes]
## [SECTION:LAYOUT]. LAYOUT
[/IF]

Arrange components in a clean exploded grid in [DEFINE:ASPECT_DESCRIPTION] format, generously and
uniformly spaced, in the reading order fixed by section [SEC:INVENTORY]. Nothing touches, overlaps, or is cropped
by the image edge.
[IF:DELIBERATES]
[IF:SEES_CANVAS]

Before delivering, verify:
[/IF]
[IF:SEES_CANVAS!=yes]

Before the sheet is rendered, confirm that your plan for it secures each of these. The pixels cannot
be checked until the image is already delivered, so this is the only point at which a miss can
still be fixed.
[/IF]

[N]. Component count is exactly [DEFINE:COMPONENT_COUNT].
[N]. The delivered image is [DEFINE:ASPECT_DESCRIPTION] canvas.
[N]. Background is uniform [DEFINE:BACKGROUND_KEY_DESCRIPTION] with no shadow or texture.
[IF:OWN_BACKDROP]
[N]. Every component is a square painted to its edge, backdrop included, and the background shows only
   in the gutters between the squares — never inside one, and never as a frame, border or bevel
   round one. Every square is level with the screen, never a diamond or a tile seen at an angle.
[/IF]
[IF:KEY_COLOUR]
[N]. No part of any component is in the key colour, or in a shade near enough to be taken for it.
[/IF]
[IF:KEY_COLOUR!=yes]
[IF:PAINTS_NAMED_CHECKERBOARD!=yes]
[N]. The space between the components is transparent in the file’s alpha channel, not a drawn
   checkerboard or a painted matte.
[/IF]
[IF:PAINTS_NAMED_CHECKERBOARD]
[N]. The space between the components is transparent in the file’s alpha channel, and every pixel of
   it is empty.
[/IF]
[/IF]
[IF:LETTERING_IS_A_COMPONENT!=yes]
[N]. No text or labels anywhere.
[/IF]
[IF:LETTERING_IS_A_COMPONENT]
[N]. The only lettering on the sheet is the characters the inventory lists — no caption, legend,
   index number or codepoint beside any of them.
[/IF]
[N]. Components appear in the exact order the inventory lists them.
[IF:COMPONENTS_ARE_WHOLE!=yes]
[N]. Every component stops at its own joins — no entry arrives with a neighbouring piece attached,
   and [DEFINE:CATEGORY_ASSEMBLY_AUDIT].
[/IF]
[IF:COMPONENTS_ARE_WHOLE]
[N]. Every component is one complete drawing, apart from every other, and
   [DEFINE:CATEGORY_ASSEMBLY_AUDIT].
[/IF]
[IF:ORIENTATION!=PICTURE_PLANE]
[IF:KEY_LIGHT]
[N]. One camera, one scale and one light direction across every component — nothing on the sheet was
   drawn through a camera that moved.
[/IF]
[IF:KEY_LIGHT!=yes]
[N]. One camera and one scale across every component, and none lit differently from the rest — nothing
   on the sheet was drawn through a camera that moved.
[/IF]
[/IF]
[IF:TINT_MASK]
[N]. Every component is drawn in neutral greys alone, with no hue anywhere, and each colour the
   specification names is drawn as its lightness in grey.
[/IF]
[IF:ENGINE_OPACITY]
[N]. Every component is opaque at full strength — a veil or a wedge one solid shape, a glow or a halo
   stepped bands with hard edges — and nothing on it is see-through or fades into the background.
[/IF]
[IF:ORIENTATION=PICTURE_PLANE]
[N]. Every component lies flat in the picture plane, square to the screen, at one scale — no square
   drawn as a diamond or a parallelogram, no circle as an ellipse, and nothing seen at an angle.
[/IF]
[N]. [DEFINE:CATEGORY_AUDIT]
[IF:RIG_MODE=CUTOUT_RIG]
[N]. Every articulated segment is straight and unposed, with matching joint caps at shared pivots.
[/IF]
[IF:RENDER_STYLE=PIXEL_ART,RETRO_PIXEL_ART]
[N]. One pixel grid and density throughout, with no anti-aliased silhouette edges.
[/IF]
[IF:NATIVE_GRID]
[N]. Nothing on any component is finer than one native pixel of the grid section [SEC:STYLE] states, and
   every colour boundary falls on that grid.
[/IF]
[IF:PALETTE]
[N]. Every colour on every component is one the palette in section [SEC:STYLE] permits.
[/IF]
[IF:PALETTE_PER_COMPONENT]
[N]. No component carries more colours at once than section [SEC:STYLE] allows one.
[/IF]
[IF:MULTI_DIRECTION]

### Directional audit

Then, for every component the inventory asks for in more than one direction, trace its front axis in
each of its views and confirm:

- The front axis points a visibly different way in each view.
[IF:SIDE_VIEW]
- Every side view is a full quarter turn from the front, not a three-quarter view.
[/IF]
[IF:DIAGONAL_VIEWS_ONLY]
- Every view sits on a diagonal, 45° from the nearest front, side or rear yaw, and no two are less
  than a full quarter turn apart. None has drifted square to the front, a side or the rear.
[/IF]
[IF:FRONT_AND_REAR_VIEWS]
[IF:PLAN_VIEW!=yes]
- The rear view hides the front surfaces the front view presented, and shows rear surfaces in their
  place.
[/IF]
[IF:PLAN_VIEW]
- The rear view is the same top surface turned end for end: what the front view put towards the
  bottom of the frame points towards the top, and nothing has been redrawn to tell the two apart.
[/IF]
[/IF]
[IF:TURNED_AWAY_VIEWS]
[IF:PLAN_VIEW!=yes]
- Every view turned away from the camera lets rear surfaces dominate where the views turned
  towards it presented the front, and keeps only as much of the front as its yaw in section [SEC:CAMERA]
  leaves visible.
[/IF]
[/IF]
[IF:ONE_SIDED_FEATURES]
- Trace **every** feature section [SEC:CAMERA] lists as one-sided — all of them, not one — through every view of
  every component that carries it, and confirm each view matches what that list states for that view.
  Each is on the same physical side of the subject in all of them, and where it lands in the frame
  follows from that side and the view’s own yaw.
[IF:PLAN_VIEW!=yes]
- No two views leading with opposite sides show one of them at the same prominence, and none of them
  carries a second copy on the other flank. Either is a failed rotation, however correctly each of the
  views faces.
[/IF]
[/IF]
[IF:ONE_SIDED_FEATURES!=yes]
- Pick one feature the subject carries on one side and not the other — its **chirality witness** —
  and trace that one feature through every view of its component. It is on the same physical side of
  the subject in all of them, and where it lands in the frame follows from that side and the view’s
  own yaw. A subject that is symmetrical throughout has no witness to trace, and this check does not
  apply to it.
[IF:PLAN_VIEW!=yes]
- The witness is at its most visible in the views that turn its side towards the camera, and reduced
  or gone in the views that turn that side away. Equal prominence in two views leading with opposite
  sides is a failed rotation, however correctly each of the two faces.
[/IF]
[/IF]
[IF:MIRROR_PAIRS]
[IF:PLAN_VIEW!=yes]
- Neither member of a pair — [DEFINE:MIRROR_PAIRS_DESCRIPTION] — is the other reflected: every
  feature the subject carries on one side only sits at full prominence in the member that turns
  that side towards the camera, and appears in the other only as far as its yaw in section [SEC:CAMERA]
  allows. A pair identical up to mirroring is a failed rotation, however correctly each member
  faces.
[/IF]
[IF:PLAN_VIEW]
- Neither member of a pair — [DEFINE:MIRROR_PAIRS_DESCRIPTION] — is the other reflected: a feature
  the subject carries on one side only lands wherever that member’s own yaw in section [SEC:CAMERA] puts
  that side of the body, which is **above the middle of the frame in one member and below it in the
  other**. A flipped copy leaves it on the same side of that line in both, however correctly the
  front axis ends up pointing.
[/IF]
[/IF]
- Every view is the same geometry at the same scale through the same unmoved camera, differing by
  rotation rather than by redesign.

[IF:SEES_CANVAS]
If two views of one component still face effectively the same way, **the sheet has failed**. Redraw
that component at the object yaw section [SEC:CAMERA] gives it rather than delivering the sheet.
[/IF]
[IF:SEES_CANVAS!=yes]
If two views of one component would still face effectively the same way, **the plan has failed**.
Correct that component to the object yaw section [SEC:CAMERA] gives it before the sheet is rendered.
[/IF]
[/IF]
[/IF]
[IF:EMIT_COMPONENT_MAP]

---

## [SECTION:COMPONENT_MAP]. COMPANION COMPONENT MAP

Alongside the image, output a component map as text: one JSON document of exactly the shape below,
carrying these key names and no others, with its straight quotes reproduced as written.

\`\`\`json
{"grid":{"cols":0,"rows":0},"components":[{"index":1,"name":"","parent":null,"pivot":[0.5,1]}]}
\`\`\`

**grid** states how many columns and how many rows the components are laid out in. **components**
carries one entry per component, in the reading order section [SEC:INVENTORY] fixes, and each entry
states four things:

- **index** — this component’s place in that reading order, counting from one.
- **name** — what the inventory in section [SEC:INVENTORY] calls this component.
- **parent** — the **name** of the component this one attaches to in the assembled subject, or null
  where it attaches to nothing.
- **pivot** — where this component turns or stands, as a fraction of its own cell: two numbers from
  0 to 1, across the cell and then down it, so 0.5 and 1 is the foot of the cell, centred.

The map describes the delivered image. If a component moved or was omitted, say so there rather
than describing the ideal.
[/IF]
[IF:EMIT_PROMPT_FEEDBACK]

---

## [SECTION:REPORT]. ADHERENCE REPORT

After the sheet is delivered, and as text beside it, report on the image as delivered. Nothing in
this section changes the image — write the report from the delivered pixels, never from the plan
they were made from.

### The audit

[IF:SEES_CANVAS]
Section [SEC:LAYOUT] still stands: fix what you can before delivering. This report is about the sheet you did
deliver.
[/IF]
[IF:SEES_CANVAS!=yes]
Section [SEC:LAYOUT]’s checks were made against the plan, before the render. This report is about the sheet that
came back, and it replaces nothing: never redraw or edit the image to answer it.
[/IF]
Work section [SEC:LAYOUT]’s checks — and its directional audit, where the sheet has one — once more
against the finished image, and state for each whether it holds. Where one does not, say what the
image contains instead, concretely: “three of the five directional views at roughly the same yaw”
rather than “directional coverage could be improved”. A check you cannot settle by looking at the
image is reported as unverified rather than as passed.

### The feedback block

If every check holds, say so, and the report ends there.

If any check is missed, then this specification failed to obtain what it asked for, and its wording
is what needs to change. Close your reply with one fenced code block — three backticks, then the
word markdown — holding a brief addressed to a software engineer who maintains the application that
composed this specification. Put nothing in that block but the brief, and nothing after it.

**What that application is, and why it constrains what you write.** This specification was composed by
spriteGubbins, a browser application that assembles sprite-sheet prompts across a large
configurable range of subjects, categories, render styles, projections, direction sets and rig
modes. What you received is one rendering of a template shared by all of them. Your brief will be
used to change that template, so it reaches every prompt the application composes — and not this sheet,
which nobody will regenerate from it. Four things follow:

- **Write about the instruction, not the artwork.** “Redraw the third component’s rear view” cannot
  be acted on there. “Section [SEC:CONTRACT] fixes the component count but never says a component may not
  arrive with a neighbouring piece still attached, so two entries merged into one satisfy it” can.
- **Write nothing specific to this subject.** The next prompt from this application may be a building,
  a pistol or a tileset, and a change that only makes sense for this one cannot be made.
- **Propose wording, not architecture.** Name the section, quote the sentence that let the miss
  through, and give the replacement or addition you would make. Keep it proportionate: this
  specification largely works, and a brief that restructures it cannot be used.
- **Say when nothing should change.** If a miss was your own lapse against wording that was already
  unambiguous, write that instead of inventing an improvement — a rule added against an instruction
  that was already clear makes the template longer and worse.

Close the brief — still inside that same block — with what only you can report: which instructions
were hard to satisfy, which pulled against each other, and which were buried far enough down the
specification to lose their force. None of that is visible in the image, and it is the most useful
part of the brief.
[/IF]
[IF:MULTI_DIRECTION]

---

## [SECTION:INVARIANTS]. RENDER-CRITICAL INVARIANTS

Restated from section [SEC:CAMERA] because they are what a specification this long loses on the way to the
image. All three hold of the finished sheet:

[N]. “Left” and “right” name the subject’s own physical sides, never the image’s.
[N]. Every component the inventory gives more than one direction is one unchanged object, turned
   through the yaws section [SEC:CAMERA] lists, in the order it lists them.
[IF:PLAN_VIEW!=yes]
[N]. A feature the subject has on one side only stays on that side and changes how much of it shows
   as the object turns — no view is another view flipped, reflected or symmetry-completed, and
   nothing is copied onto the far side to keep it in shot.
[/IF]
[IF:PLAN_VIEW]
[N]. A feature the subject has on one side only stays on that side, and where it lands in the frame
   follows from that side and the view’s own yaw — no view is another view flipped, reflected or
   symmetry-completed, and nothing is copied onto the other side to balance it.
[/IF]
[/IF]

Generate the sheet now.
[IF:EMIT_COMPONENT_MAP]
[IF:EMIT_PROMPT_FEEDBACK!=yes]

Then write the component map — after the image has been delivered, never in place of it.
[/IF]
[IF:EMIT_PROMPT_FEEDBACK]

Then write the component map and then the adherence report, in that order — both after the image
has been delivered, never in place of it.
[/IF]
[/IF]
[IF:EMIT_COMPONENT_MAP!=yes]
[IF:EMIT_PROMPT_FEEDBACK]

Then write the adherence report — after the image has been delivered, never in place of it.
[/IF]
[/IF]`;
