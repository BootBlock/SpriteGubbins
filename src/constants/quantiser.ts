import { CHECK_CHANGES_NOTHING } from './guidanceSentences.ts';
import type { PaletteLimit } from '../types/output.ts';
import type { EstimatedMeasurement, PixelGrid } from '../types/quantiser.ts';

/** The quantiser's fixed numbers and the guidance that explains the Quantise tab's settings. */

/**
 * How many colours each studio palette limit allows the returned image, or `null` for no budget.
 *
 * Read from `useOutputStore` rather than chosen again here. The limit is already stated in the
 * prompt the user sent, so a second colour-count control on this tab would be a second source of
 * truth for a value the sheet was generated against — and the place to change it is the place it is
 * already changed.
 *
 * **It is not on its own the answer to whether the palette step runs.** A pinned palette supersedes
 * the budget entirely, so `colorPlanFor` reads this only when there is none — and `null` here means
 * "no budget", not "no reduction".
 */
export const PALETTE_COLOR_COUNTS: Readonly<Record<PaletteLimit, number | null>> = {
  STRICT_32_COLOR: 32,
  RESTRAINED_64_COLOR: 64,
  EXPANDED_ALBEDO: 128,
  UNRESTRICTED: null,
};

/**
 * How far apart a pixel's two opposite neighbours must sit before the pixel between them can be read
 * as a blend of the pair — in scaled OKLab, as every colour tolerance on this tab is.
 *
 * The pass this opens is `blendWeightedHistogram`, and what it protects is the palette a *budget*
 * chooses. A generated sheet's anti-aliased fringes are a large, high-variance population of colours
 * that exist only where two regions meet, and `buildPalette` counted every one of their pixels
 * exactly as it counted a pixel of the art's own flat colours — so a budget could spend slots on
 * blends and then merge genuine art tones onto shared entries. Measured on softened fixtures at a
 * budget equal to the art's own colour count, through the whole search — the Wu cut and the rounds
 * that refine it — reading an unweighted histogram, the palette held 6 of 8, 8 of 12, 10 of 16 and
 * 13 of 24 of the colours the art was drawn in. `tests/quantiser-figures-blend-weighting.test.ts`
 * re-derives every fixture figure in this docblock and the three after it.
 *
 * **A gap is what makes the reading a boundary rather than a gradient.** Soft shading has every pixel
 * partway between the two beside it, and taking those as blends would down-weight the whole of a
 * shaded surface; a threshold on the *span* leaves them, because a shading step between adjacent
 * pixels is small and a region boundary is not. 16 was chosen from where the answer stops moving: 8
 * and 16 keep as many art colours on every softened fixture, while 24 starts to miss fringes — 14 of
 * 16 and 21 of 24 — and 32 is strict enough to give back most of the defect: 17 of 24 art colours
 * where 16 gives 22.
 */
export const BLEND_EDGE_GAP = 16;

/**
 * How far a pixel must sit from **both** of the neighbours it lies between before it counts as a
 * blend of them, in the same units.
 *
 * Without it the test takes the ends of its own run: a pixel identical to one neighbour is trivially
 * "between" the pair, so a flat colour beside a boundary would be read as a blend of itself and
 * whatever is on the other side. The floor is what makes the reading mean *partway along*.
 *
 * It also decides what the pass declines to touch, and declining is the safe direction. A pixel a
 * tenth of the way across a boundary is nearly the art colour it sits beside, so a slot spent on it
 * costs almost nothing; the blends worth suppressing are the ones near the middle, and they are far
 * from both ends by construction.
 *
 * **4 sits inside the range where the answer stops moving**, read on both softened fixtures at
 * budgets of a half, three quarters and all of each scattered fixture's colours, and at 8, 12, 16,
 * 20, 24 and 32 on the seamed one. Every value from 1 to 5 chooses exactly the palettes 4 does, and
 * 6 to 9 keep as many art colours as 4 does, differing only in which blend fills a slot the art
 * does not need. From 10 the floor starts to miss fringes: the 16-colour fixture keeps 14 of its
 * colours, and the seamed one at 24 keeps 22. At 0 the answer moves both ways: the seamed fixture
 * at a budget of 16 keeps sixteen art colours where 4 keeps twelve, but at a budget of 8 it spends
 * four of its eight slots on blends where 4 spends none.
 *
 * **The corpus cannot place it, so the fixtures do.** A generated sheet has no known art colours to
 * count, and there is no range where its answer stands still: on all eight sheets at a budget of
 * 16, 3 and 5 each choose a different palette from the one 4 chooses. The mean error zigzags with
 * the floor rather than trending: on `armour.png` at 64, 2 gives 2.066, 4 gives 2.029, 6 gives
 * 2.097 and 8 gives 2.038. `tests/quantiser-figures-blend-weighting.test.ts` re-derives the fixture
 * figures here, and `tests/quantiser-figures-blend-end-gap.test.ts` the corpus ones.
 */
export const BLEND_END_GAP = 4;

/**
 * How far off the straight run between its two neighbours a pixel may sit and still be read as a
 * blend of them, in the same units.
 *
 * The test is the triangle inequality — the distances to the two neighbours sum to the distance
 * between them when the pixel lies on the run joining the pair — and the slack is not a refinement of
 * it but the whole of what makes it fire. A real softening kernel is separable and two-dimensional,
 * so a pixel on a vertical edge carries a little of what was above and below it as well, and lands
 * *near* the run rather than on it: at zero slack the pass detects nothing at all and both softened
 * fixtures come back at their unweighted figures. 4, 8 and 16 keep the same art colours on every
 * fixture, so this sits at the bottom of the plateau, which is the value that reads the fewest pixels
 * as blends.
 *
 * **What it cannot see, and why that is left alone.** An sRGB blend is a straight run in sRGB and a
 * slightly curved one in OKLab, and how far it bends depends on the two hues — the midpoint of a
 * saturated red and a saturated blue sits 5.3 off the run joining them. That only arises where a
 * boundary is softened over a *single* pixel, because the reading asks about a pixel's immediate
 * neighbours: across the three-tap kernel a resampler actually leaves, each step's neighbours are the
 * steps beside it and the run is short enough to be straight. Widening the slack to cover the
 * one-pixel case kept no further art colour on any fixture, so it is not widened, and the cost of the
 * miss is that such a colour keeps the vote it always had.
 */
export const BLEND_STRAIGHTNESS = 4;

/**
 * What a blend pixel's vote is worth, as a fraction of a flat pixel's, when a budget's palette is
 * chosen.
 *
 * **A fraction rather than nothing**, and the difference is what keeps the pass safe on the sheets it
 * has no opinion about. Every colour stays in the histogram, so the set a palette is chosen *from* is
 * exactly the set the image contains, and `buildPalette`'s "already inside the budget" answer is the
 * same one it always gave. And because Wu's criterion, the representative's tally and the rounds'
 * weighted means and errors are all scale-invariant, a sheet that is nothing but transitions — a soft
 * gradient with no flat region anywhere — has every weight scaled by the same constant and is
 * quantised exactly as it was before this pass existed. Zero would make that sheet's whole histogram
 * vanish.
 *
 * **A power of two, which is what keeps the palette exactly reproducible.** `wuQuantiser` promises
 * the same image always yields the same palette, and it rests on every tie resolving the same way.
 * A weight of 1/1024 makes each colour's total a multiple of 2⁻¹⁰, and 16,777,216 pixels — the tab's
 * 2²⁴-pixel ceiling — is 2³⁴ of those, comfortably inside the 2⁵³ where a `Float64Array` still counts
 * exactly. So no sum here rounds, and two colours that weigh the same weigh *exactly* the same. A
 * weight that was not a binary fraction would put that promise on the ordering of a floating-point
 * sum.
 *
 * **1/1024 is where the answer stops moving.** Through the whole search — the Wu cut and the rounds
 * that refine it — every value from 1/1024 down to 10⁻⁶ chooses exactly the same palette on both
 * softened fixtures at every budget measured. Above it the 16-colour fixture keeps one colour fewer
 * from 1/64 to 1/512, and the loss grows from there: at the budgets equal to the art's own colour
 * count quoted at {@link BLEND_EDGE_GAP}, 1/32 keeps 8, 11, 14 and 22, 1/16 keeps 8, 10, 13 and 20,
 * and 1/4 keeps 8, 9, 12 and 17. This takes 6 of 8 to 8, 8 of 12 to 11, 10 of 16 to 16 and 13 of 24
 * to 22 — and on a fixture whose 24 colours meet at one-pixel seams it takes the palette from 21 art
 * colours and 3 blends to all 24, and the mean error at the art's own colours from 1.83 to nothing.
 *
 * **What it costs, on a sheet with no flat colour to protect.** End to end on the reference armour
 * sheet — grid 6, budgets of 16 and 64, under all three vote readings — structural similarity moves
 * by less than 0.005 either way, which is inside the run-to-run noise of the measurement. Read per
 * pixel it costs more, because a per-pixel error prices a fringe at the pixels carrying it: at the
 * default budget of 64 the palette sits 2.029 from the sheet's pixels on average, against 1.842
 * unweighted and 1.908 at 1/64 — see `wuQuantiser`'s module note for why that is a reading and not
 * the score this weight is chosen by. The pass makes the histogram about five times the cost of a
 * plain one and the whole pipeline about five per cent more; absolute timings are stated nowhere
 * here, because they move by several times between runs on one machine.
 *
 * **The one thing it cannot tell apart, said plainly.** A deliberate one-pixel shading band drawn
 * between a light body and a dark one is geometrically a blend of the two, and no local reading
 * separates it from a fringe. On native-scale art at a budget below the art's colour count, this pass
 * gives such a band up before it gives up a drawn contour — which is the trade this app makes
 * everywhere else, and is why `lineVote` and `outlineExpansion` exist. Art drawn at a scale is not
 * affected: a band two pixels wide or more has interior pixels whose neighbours match, and those are
 * never read as blends.
 */
export const BLEND_VOTE_WEIGHT = 1 / 1024;

/**
 * How many snapped k-means rounds `lloydRefine` may run on the Wu cut's palette before
 * `buildPalette` takes the best palette it has measured.
 *
 * The Wu cut chooses good *groups*, but each group's entry was its heaviest colour, which is often
 * far from the colours the entry speaks for. The rounds move each entry to the member nearest its
 * cell's weighted mean. Measured on the reference armour sheet at the default budget of 64, as the
 * mean OKLab distance from each pixel to the entry it is drawn with: **2.447** for the cut alone,
 * **2.051** after 4 rounds, **2.042** after 8, **2.047** after 16, and **2.029** after 32 and after
 * 64. `tests/quantiser-figures-wu-quantiser.test.ts` re-derives the ladder.
 *
 * **32 is where the answer stops moving.** A snapped round does not always lower the error, and
 * the pass keeps the palette with the lowest *weighted* error, which is why 16 reads worse than 8
 * above on the plain error a reader sees. Across the eight corpus sheets at budgets of 16, 32, 64
 * and 256, 64 rounds change the result of 32 on three of those 32 pairs, and every sheet has stopped
 * moving on the rest. Each round is one pass over the sheet's distinct colours, and most palettes
 * settle well before the cap, so the rounds cost about as much again as the histogram and the cut.
 * At 32, every one of the 32 pairs is better than the cut alone, by 11% to 35%, which
 * `tests/palette-refine-corpus-*.test.ts` holds.
 */
export const PALETTE_REFINE_ROUNDS = 32;

/**
 * The fraction of an image's colour transitions that must fall on a scale's lattice for that scale to
 * be believed. A transition on a line no mesh of that scale can cut on — inside an end band the mesh
 * folds — stays in the total and never counts as falling on the lattice, because it is change the
 * reduction discards; see `detectPixelGrid`.
 *
 * Not 1.0: a returned sheet is rarely flawless, and a single stray pixel from a compression artefact
 * should not deny an otherwise obvious grid. It can afford to be no higher than this and no lower,
 * because of how far apart the two answers sit — the true scale scores 1, and a scale twice as coarse
 * misses every other lattice line and scores about a half. There is nothing legitimate in between.
 *
 * **The same figure decides whether the mesh walks.** `detectPixelGrid` and `boundaryMesh` both ask
 * `exactGridOffset`, so a grid whose lattice holds this share of a sheet's transitions is cut on that
 * lattice rather than on a walk — which is what makes a scale the tab adopts as exact a scale the
 * reduction is taken on, and not a claim about a lattice nothing then uses.
 */
export const GRID_DETECTION_THRESHOLD = 0.9;

/**
 * How far either side of a boundary the softening in a resampled sheet is taken to reach.
 *
 * Art drawn at a scale and then **resampled** has no colour transitions left to count: a symmetric
 * three-tap kernel convolves each boundary's step with itself, so one crisp edge becomes a ramp
 * spread over the pixel before it, the pixel itself, and the pixel after. `detectPixelGrid` sees
 * that as three transitions of which two miss the lattice, and answers `null` for the whole sheet —
 * correctly, by its own definition, and uselessly.
 *
 * `1` is therefore the whole claim the estimator makes about what happened to the image, and it is
 * a claim with a cost at both ends. Narrower and a three-tap ramp is two-thirds off-lattice again.
 * **Wider costs the floor.** {@link MIN_ESTIMATED_GRID} is derived from this, so a ramp of 2 raises
 * it to 6 and grids of 4 and 5 stop being measurable at all — softened art at both answers `null`
 * there. (A second cost was once measured here — a widened window admitting non-divisor scales for
 * art inset from the corner — but that was a property of the lattice being anchored at the origin,
 * and the phase search dissolved it: inset art now measures as its own scale at either ramp width,
 * which `pixelPeriod.test.ts` pins across every inset of an 8-grid.)
 *
 * Softening broader than this falls short of {@link GRID_ESTIMATION_THRESHOLD} and answers `null`,
 * which is the honest outcome rather than a missed one: past a ramp this wide there is no lattice
 * left in the image for `alignToGrid` to snap to. How far short depends on how much broader — a
 * five-tap kernel still measures 0.64 to 0.72, while a bilinear upscale spreads each boundary across
 * the whole cell rather than one pixel either side and measures essentially nothing (−0.01). The two
 * are not one band, and only the conclusion is shared.
 */
export const SOFTENED_EDGE_RAMP = 1;

/**
 * The smallest scale the **lattice** estimator will consider, and the one number here that is
 * derived rather than chosen.
 *
 * Read by the two readings that work from **lines** — `estimatePixelGrid`, which lays a ±1 window on
 * a lattice, and `estimateMeshPeriod`, which measures the gaps between boundary clusters a softened
 * ramp spreads across the same three positions. The correlation reading has its own floor and its
 * own reason for it — see {@link MIN_CORRELATED_PERIOD}, which records what borrowing this one cost.
 *
 * A ramp of {@link SOFTENED_EDGE_RAMP} admits `2 × ramp + 1` offsets out of every `grid`, so at a
 * grid of `2 × ramp + 1` the window covers *every* offset and the measurement below becomes the
 * statement that an image is an image. One more than that is the coarsest scale at which a single
 * offset is still left over to disagree — at 4, the cell's own centre — which is what the score is
 * measured against.
 *
 * It is also the honest floor on the question. A boundary softened across three pixels inside a
 * cell four pixels wide has already consumed three quarters of it; below that the ramps either side
 * of a cell overlap, and there is no period left in the image to find.
 */
export const MIN_ESTIMATED_GRID = 2 * SOFTENED_EDGE_RAMP + 2;

/**
 * The smallest pitch the **correlation** reading will consider, which is not the same floor.
 *
 * `estimateProfilePeriod` borrowed {@link MIN_ESTIMATED_GRID} for years, and the derivation above
 * does not reach it: that floor is a property of a ±1 window laid on a *lattice*, where a grid of
 * `2 × ramp + 1` puts a window over every offset and the measurement collapses into the statement
 * that an image is an image. A correlation asks a different question — how far apart does this axis
 * repeat — and nothing about it degenerates at 3, or at 2. What bounds it is arithmetic: a pitch of
 * 1 is the claim that the sheet is already at its own resolution, which is the one answer no reading
 * can assert, since every image repeats at 1.
 *
 * **The borrowed floor was refusing the corpus.** Of the eight sheets in `test_sprites/`, the pitch
 * measured on five is 2, 3 or ≈3.4 — all of them under 4 — and two of those five were answered at
 * *twice* their pitch because the descent could go no finer: the reference sheet at 6 where its comb
 * sits at 3, and `cyborg_healer.png` at 4 where every even lag is a peak. Merging the art's own cells
 * is the error this reading calls the expensive one, and the floor was manufacturing it.
 *
 * Two hazards the old floor hid rather than answered come with the lower one, and both are fixed at
 * their root in `correlationPeaks.ts`, whose peak reading `profilePeriod.ts` searches with, rather
 * than held off by a number: lag 1 is a structural artefact of differencing and is not evidence
 * (`LOWEST_READABLE_LAG`), and neither side of the descent's comparison may be weighed by the
 * other's evidence, which `bestSupportedPeak` bounds by admitting only prominent local maxima.
 */
export const MIN_CORRELATED_PERIOD = 2;

/**
 * The share of a sheet's change that must sit on a scale's lattice for that scale to be *offered*.
 *
 * The same nine tenths as {@link GRID_DETECTION_THRESHOLD}, measuring the same thing about a
 * different quantity: that is a share of colour *transitions*, this a share of the summed magnitude
 * of every step between neighbouring pixels, corrected for the share a lattice of this scale would
 * collect from an image with no structure at all. So both read as "nine tenths of what changes in
 * this sheet changes on the lattice", and neither can be nudged into believing a scale twice the
 * truth — which collects about half, whatever the wording.
 *
 * **Except at 4 and 5, where a scale twice the truth can score 1.** There a window is wide enough to
 * straddle two boundaries of art at 2 or 2.5, so the doubled scale collects every one of them; no
 * share can see that, and `oneRampPerLine` in `pixelPeriod.ts` refuses it by where the change sits
 * inside the window instead.
 *
 * High, and deliberately so, because the two answers are not symmetric: a scale that is not offered
 * costs the user a number they must type themselves, while a **wrong** scale offered is one they
 * click, and it hands back a sheet reduced by the wrong factor with nothing on screen saying so.
 * Measured across softened art at 4, 6, 8, 12 and 16 — varied cell colours, two-colour art, and a
 * small sprite on a large key field — the true scale scores exactly 1, the best **coarser**
 * candidate 0.37, and smooth painted artwork with no scale in it at most 0.40. A doubled scale
 * *collects* about half the sheet's change, which is the figure intuition reaches for, but scores
 * 0.17 to 0.38 once the share a lattice that coarse would collect by chance is taken back out.
 *
 * **It is not what refuses the reference corpus, and lowering it would not answer one sheet.**
 * Across the eight sheets in `test_sprites/`, both axes and every candidate from 3 to 24, the best
 * corrected share any of them reaches is 0.16 — and 0.35 when the phase is searched afresh in every
 * 64-pixel window, so that drift cannot decohere it. Real generator output has no global integer
 * lattice at any phase, which is a fact about the artwork rather than about this figure;
 * `tests/sheet-scale-corpus.test.ts` records what each reading does with it.
 *
 * **Coarser is the only direction this number defends, and that is not a weakness.** A *finer*
 * candidate scores 1 as well and always will: art drawn at 8 changes only on multiples of 8, every
 * one of which is also a multiple of 4, so a grid of 4 explains it perfectly and would merely fail
 * to reduce it as far. What picks the right one is the **descending loop** in `estimatePixelGrid`,
 * which takes the coarsest scale that holds — exactly the rule `detectPixelGrid` uses, and for
 * exactly the same reason. Read this figure as the headroom above a scale that would *destroy*
 * detail, never as a general 1-against-0.52 margin, because a reader who takes it for the latter
 * will conclude there is room to lower it.
 */
export const GRID_ESTIMATION_THRESHOLD = 0.9;

/**
 * The edge of the largest **square** sheet the tab accepts, and the figure its controls are derived
 * from.
 *
 * A square at this edge is exactly {@link MAX_IMAGE_PIXELS}, which is the limit actually enforced —
 * and that one bounds *area*, so a sheet may be wider and shorter than this and still be taken. So
 * it is the size a control reasons from, never a second limit imposed on the image. Module-private,
 * as `SMALLEST_SPRITE_EDGE` below is: both exist to derive a bound in this file, and neither is a
 * number anything outside it should be reading.
 */
const MAX_IMAGE_EDGE = 4096;

/**
 * The smallest edge anyone actually draws a sprite at — an inventory icon, a console-era tile.
 *
 * Sixteen is the floor rather than a typical value, which is what makes it the right divisor for a
 * *ceiling*: a grid coarser than this reduces the widest sheet the tab accepts to something smaller
 * than any sprite it could have held.
 */
const SMALLEST_SPRITE_EDGE = 16;

/**
 * What the user may type when detection finds nothing, or disagrees with them.
 *
 * The floor is 1 rather than 2, because "this image is already at its own resolution, just reduce
 * the palette" is a real request — and it is the one answer detection can never give, since every
 * image is trivially uniform at a grid of 1.
 *
 * **The ceiling is derived from the sheets the tab accepts, not from what the readers measure.**
 * For a while it borrowed the automatic readers' old fixed ceiling of 32, which turned a limit on
 * inference into a limit on what the user is allowed to assert: a single 16 × 16 sprite returned
 * alone on a 1024-pixel canvas is a grid of 64, which was untypeable, and that sheet could not be
 * reduced at all. The honest bound is the arithmetic — the widest sheet the tab accepts, cut to the
 * smallest edge a sprite is drawn at. {@link measurableGridCeiling} caps the automatic readers to
 * this same figure, so nothing is ever measured that could not have been typed.
 */
export const MANUAL_GRID_RANGE = { min: 1, max: MAX_IMAGE_EDGE / SMALLEST_SPRITE_EDGE } as const;

/**
 * How many times the background a position's boundary evidence must be before it reads as a boundary
 * line — its magnitude on a resampled axis, and its share of the lines' transitions on a crisp one.
 *
 * The background is what a position carries when it is *not* a boundary, which `boundaryClusters`
 * separates out rather than taking the axis mean for — a mean is the background and the structure
 * averaged together, so on a detailed sheet the interior marks lift the very level the boundaries
 * are measured against. Against the background proper, 2 is the smallest multiple that separates
 * the two populations on the sheets measured: a softened boundary's centre column carries about
 * half its step, which is many times the background on any sheet with real cells, while noise and
 * gradient columns sit at the background by definition. Weak genuine boundaries that fall under it
 * are not lost — `boundaryMesh` completes a missing line at the expected spacing, which is where a
 * boundary too faint to detect almost certainly is.
 *
 * It is also the multiple the background is *found* by, because the same question is being asked at
 * every pass of that search: a sample worth more than twice the level so far is structure and does
 * not belong in the level. One figure, read twice, rather than two that could drift apart.
 *
 * Filed here with the other calibrated thresholds — `GRID_DETECTION_THRESHOLD` and its siblings —
 * rather than beside the function that reads it, for the reason `KEY_SHADING_LATITUDE` records:
 * these numbers are read against one another, and scattering them is how two of them drift apart.
 */
export const BOUNDARY_THRESHOLD_OVER_CHANCE = 2;

/**
 * How many cells of field a mesh patch keeps around its sprite on every side.
 *
 * `patchSpans` grows each sprite's box by this many cells before snapping it out to the mesh's cuts.
 * A patch's edge cells are the ones that take up its shift, so they must lie in the empty field
 * around the sprite rather than across its outline: at 0 the sprite's outermost cells would be the
 * edge cells, and a shift would stretch or squeeze exactly the cells holding its silhouette.
 *
 * **One cell, because a wider margin reaches into the next sprite's field.** Measured as the
 * within-cell deviation of the keyed corpus, summed over the eight sheet-and-grid pairs from 3 to 8
 * that `meshPatches` names, a margin of 0 scores 472.5, 1 scores 470.5, 2 scores 473.5 and 3 scores
 * 477.5. Past one cell, two sprites' margins meet and split the gap between them, so a wider margin
 * mostly moves where the split falls. Below one cell the silhouette's own cells take up the shift:
 * `three-quarter-view_tiles1.png` at grid 4 goes from 27.55 at a margin of 1 to 28.71 at 0.
 */
export const PATCH_MARGIN_CELLS = 1;

/**
 * The smallest grid the mesh re-cuts per sprite. Below it, `meshPatches` answers no patches.
 *
 * A patch takes its sprite's phase from where that sprite's boundaries sit between the mesh's cuts,
 * and at a grid of 2 the art cannot say. Every position is at most one pixel from a boundary, so a
 * resampler's three-tap softening spreads each boundary evenly over both phase classes, and what is
 * left to decide the phase is noise and the key's one-pixel erosion of the silhouette. On
 * `phasedSpriteSheet`'s sprites drawn at 2 pixels a cell, re-cutting them lowered the share of pixels
 * resolving to the colour they were drawn in from 47.6% to 37.7%, where at a grid of 3 it raised it
 * from 52.0% to 62.1%. None of the corpus sheets is drawn at 2 pixels a cell, so the corpus cannot
 * speak for this grid. The figures are pinned in `tests/quantiser-figures-mesh-patches.test.ts`, with
 * `PATCH_MARGIN_CELLS`'s.
 */
export const SMALLEST_PATCHED_GRID = 3;

/**
 * The prominence a correlation peak must stand above its flanking valleys to be a candidate pitch.
 *
 * The step profile carries a low-frequency envelope — art here, gutter there — that mean removal
 * does not touch, and the envelope raises the whole correlation baseline at small lags. An absolute
 * threshold read against a raised baseline believes the baseline; prominence measures the peak
 * against its own surroundings and is immune to it.
 */
export const ACF_PROMINENCE = 0.2;

/**
 * How much *support* an axis's settled peak must carry — its ±1 window, with negative neighbours
 * held at zero — for that axis to offer the pitch **on its own**.
 *
 * Falling short no longer refuses outright: it clears the axis's `sure` flag, and an unsure axis may
 * still be corroborated by a second axis that can vouch for itself. See `AxisReading` in
 * `profilePeriod.ts` for why the three doubts an axis can hold are one question.
 *
 * Measured on the window rather than the single lag, deliberately: drift splits a fundamental
 * between two neighbouring lags, so a single-lag floor under-measures exactly the sheets this
 * reading serves. Negative neighbours are clamped rather than subtracted because in the
 * *differenced* domain the correlation is read in, a genuine peak stands between structural
 * anticorrelation troughs at every pitch — a trough is the shape a strong period has, not
 * evidence against the peak beside it.
 *
 * Applied per axis, against the axis's own variance. Calibrated in the differenced domain, where
 * the synthetic fixtures measure 0.86 to 0.99 at their true pitch and a real returned sheet —
 * sprites on a field, whose envelope once buried the reading entirely — measures 0.58 on its
 * clean rows axis and 0.35 on its detail-polluted columns axis. The floor sits between the real
 * sheet's two axes: the clean axis can speak alone and the polluted one cannot, and one axis that
 * can is enough.
 * For a structureless profile the correlation at any lag sits within a few hundredths of zero,
 * far below it.
 *
 * The floor is the last gate in its chain, and every synthetic junk class constructed so far dies
 * at an earlier one — the structure gate, the positivity floor, or the double's confirmation — so
 * the direction in which it withholds an axis's `sure` is witnessed only by the real sheet's
 * polluted axis, not by a fixture.
 * That makes it defence in depth rather than a load-bearing wall: recalibrating it downward is
 * pinned by the sprites-on-field fixture, and a fixture that reaches it from above is still
 * wanted.
 */
export const ACF_CORRELATION_FLOOR = 0.5;

/**
 * How much of a peak's windowed mass a division of it must carry before the reading descends to
 * it.
 *
 * The harmonic question: art at a fractional pitch — six and a half pixels — puts its sharpest
 * integer-lag peak at *twice* the true pitch, art at four and a third at *three* times, and art at
 * seven and three quarters can peak at *seven* times, so a settled peak is asked whether any whole division
 * of it is nearly as well supported, and descends to the finest that is, while one is — see
 * `divisionsOf`. Measured on the ±1 window rather than the single lag, because a
 * fractional pitch splits its evidence between two neighbouring lags and the window is what lets
 * the split fundamental still beat its own unified ghost. When the bar fails but the division is
 * still a prominent peak of its own, the axis reports it as octave-ambiguous instead of keeping
 * the coarse answer — see `estimateProfilePeriod`, which then demands the other axis corroborate.
 */
export const ACF_HARMONIC_DESCENT = 0.7;

/**
 * The confirmation a settled pitch takes from its own double's ±1 window, where the range holds
 * one, before that axis may offer the pitch **on its own**.
 *
 * As with {@link ACF_CORRELATION_FLOOR}, falling short clears the axis's `sure` flag rather than
 * refusing outright. Measured on `test_sprites/three-quarter-view_tiles1.png`, whose pitch is 4:
 * both axes settle on 4 and both carry almost nothing at 8 — 0.055 across and 0.156 down — so the
 * sheet is refused, and `tests/sheet-scale-corpus.test.ts` records that this is the gate that
 * refuses it.
 *
 * A genuine period correlates at its multiples; a coincidence does not. Windowed and clamped by
 * the same measure as every other gate, because a fractional pitch's echo lands beside the exact
 * double rather than on it — art at four and a third settled on five carries its echo at nine,
 * inside the double's window but flanked by the troughs a signed sum would count against it.
 * Weaker than the floor because drift decays multiples faster than it decays the fundamental.
 */
export const ACF_MULTIPLE_CONFIRMATION = 0.3;

/**
 * The least structure an axis must carry — its profile's deviation against its mean — before that
 * axis's correlation may speak.
 *
 * A smooth gradient's profile is nearly constant, so after mean removal the correlation is a ratio
 * of two vanishingly small numbers and can be spuriously large; this gate refuses before that ratio
 * is ever consulted. Per axis, because the axes are read apart: a sheet structured on one axis
 * only is answered by that axis alone rather than diluted by the flat one. The same instinct as
 * {@link BOUNDARY_THRESHOLD_OVER_CHANCE}: structure is a multiple of chance, and a profile with no
 * multiples anywhere holds no boundaries to correlate.
 */
export const ACF_STRUCTURE_FLOOR = 0.5;

/**
 * How many times a pitch must fit across the sheet's shorter edge before the correlation reading
 * will consider it.
 *
 * Eight, where the mesh-period reading demands six spacings, and for the same reason at a stricter
 * bar: a pitch is a habit, and the correlation reading is the one most exposed to *content*
 * periodicity — components laid out evenly on the sheet repeat at a spacing hundreds of pixels
 * wide, inside the manual range's ceiling. Eight repeats across the short edge is what a sprite
 * layout never has and a pixel grid always does.
 */
export const ACF_FEWEST_REPEATS = 8;

/**
 * The fewest boundary spacings that can call a spacing a habit rather than a coincidence, for the
 * mesh-period reading.
 *
 * A median exists for any two lines, so the reading has to demand a sample: six spacings is three
 * per axis on a square sheet, the smallest count at which "the gaps cluster" is an observation
 * about the sheet rather than about two gaps.
 */
export const FEWEST_SPACINGS = 6;

/**
 * The share of boundary spacings that must sit within a pixel of their median for the mesh-period
 * reading to offer it.
 *
 * Within a pixel, because that is the drift `boundaryMesh` follows cut by cut; seven tenths,
 * because a genuine drifting grid concentrates nearly all its spacings on the two integers around
 * its true pitch, while edges at assorted distances spread theirs.
 *
 * **The two populations are not far apart on real generator output, and the corpus says so.** The
 * eight sheets in `test_sprites/` agree at 2%, 12%, 15%, 24%, 41%, 47%, 58% and 69% — a continuum
 * running right up to the threshold, not a gap it sits in. `three-quarter-view_tiles1.png`, the
 * crispest sheet in the set, misses by one percentage point.
 *
 * **It is not lowered, and the reason is what a lower one would offer.** The pitch this reading
 * would then hand over disagrees with the pitch measured on the sheet in five of the eight: 3 where
 * `cyborg_healer.png`'s comb sits at 2, 4 against ≈3.4, and 26, 7 and 10 against sheets whose pitch
 * is ≈2 or nothing at all. A threshold admitting those buys five confident wrong numbers to gain
 * three right ones, which is the trade
 * {@link GRID_ESTIMATION_THRESHOLD} argues against at length and this reading is no exception to.
 * What the reading is *for* is stated in `meshPeriod.ts`, and it is not this corpus.
 */
export const SPACING_AGREEMENT = 0.7;

/**
 * The share of a cell a **dark** minority must hold before the vote may keep it: at least one
 * pixel in every {@link LINE_DARK_SHARE}.
 *
 * The reported failure this serves is a broken outline. A one-pixel drawn contour rendered at a
 * drifting six-ish scale lands astride the mesh as often as inside one cell, and the cell holding
 * the thinner slice — a third of its pixels, say — loses the vote to its own body colour. The line
 * that survives in one cell and not its neighbour reads as snapped, which no palette choice can
 * repair later. An eighth is well under the thinnest slice a straddled line leaves (about a third)
 * and well over what anti-aliased speckle musters in a cell it merely brushes, so it separates the
 * two populations rather than sitting near either. `≥` rather than `>`, so a cell of exactly eight
 * pixels still lets its single contour pixel qualify.
 */
export const LINE_DARK_SHARE = 8;

/**
 * The share of a cell a **bright** minority must hold — one pixel in every
 * {@link LINE_BRIGHT_SHARE}, deliberately twice as strict as the dark side's.
 *
 * The asymmetry is the observed one, not a symmetry broken for effect: generators bloom highlights
 * outward — a bright rim gains soft neighbours that inflate its count — while dark contour lines
 * thin under the same softening. A bright speck therefore reaches a dark line's floor far more
 * easily than a genuine trim reaches this one, and holding the bright side to a quarter keeps
 * single-pixel glints from claiming whole cells while a real two-pixel trim on a six-pixel cell
 * still clears it.
 */
export const LINE_BRIGHT_SHARE = 4;

/**
 * How far apart two lumas must sit, in 0–255 luma, for the vote to treat them as different tones
 * rather than shades of one surface — the floor under both the modal-to-line gap and the cell's
 * skew.
 *
 * Luma is the integer Rec. 601 weighting (`(54 R + 183 G + 19 B) >> 8`), the standard measure of
 * how light a colour reads to the eye. 32 is an eighth of the range: comfortably above the spread
 * shading and wobble put within one surface, comfortably below the gap between any body colour and
 * the near-black a drawn outline uses. A candidate nearer the modal colour than this is shading,
 * and keeping it would trade the surface for its own shadow.
 */
export const LINE_LUMA_GAP = 32;

/**
 * The luma range a cell must span before the vote looks for a line in it at all — twice
 * {@link LINE_LUMA_GAP}, so a qualifying cell has room for a genuine line *and* the gap that
 * separates it from the body.
 *
 * The anti-flatness gate, and the reason soft shading stays untouched: a cell whose colours all
 * sit within a quarter of the luma range holds tones of one surface, and the correct answer there
 * is the modal colour the vote already gives. Only a cell holding genuinely light and genuinely
 * dark pixels together can be holding a drawn line over a body.
 */
export const LINE_LUMA_RANGE = 2 * LINE_LUMA_GAP;

/**
 * The luma below which a colour can be a drawn outline's ink — the darkest quarter of the range.
 *
 * The anchor that keeps the rescue's two directions apart, and it has to be absolute: a cell that
 * is two thirds outline with a sliver of body, and a cell that is two thirds body with a sliver of
 * trim, are the *same tally* up to a luma shift — same shares, same span, same skew — so no rule
 * built on the cell's own statistics can tell "keep the line the vote already chose" from "keep
 * the trim the vote lost". What separates them is where the tones actually sit: pixel-art outlines
 * are drawn near black, and a mid tone is a surface, which the rescue exists to overrule but must
 * never install. Without this anchor the bright pass repainted majority-ink cells with the body
 * showing through them — the exact linework the feature exists to keep.
 */
export const LINE_INK_CEILING = 64;

/**
 * The luma at or above which a colour can be a bright trim — the brightest quarter, mirroring
 * {@link LINE_INK_CEILING} from the other end of the range.
 *
 * The same anchor for the same reason, in the direction the mistake inverts: without it the dark
 * pass read a majority-trim cell's body sliver as a "line" and repainted the trim with its own
 * surface. A genuine highlight — gold trim, rim light, specular edge — sits in this quarter on any
 * surface dark enough for the range gate to open at all.
 */
export const LINE_TRIM_FLOOR = 255 - LINE_INK_CEILING;

/**
 * The line-strength slider's range: how much beyond its own share a cell's ink pulls the
 * ink-weighted blend toward it.
 *
 * At 1 the blend is the plain proportional mean the ink already had, and a one-third contour
 * slice darkens its cell by a third — legible as shading, not as a line; the pull is capped at
 * full, so past roughly 3 a one-third slice is already pure ink and further travel only reaches
 * thinner slices. A slider in tenths rather than a handful of pills, because the right pull is
 * the artwork's own and is judged against the live preview: measured on the armour sheet, 1.5
 * kept contours present, 2 made them read as drawn, and 2.5 was the crispest without blackening
 * a panel — positions on a dial, not a choice of three.
 */
export const LINE_STRENGTH_RANGE = { min: 1, max: 4, step: 0.1 } as const;

/** The line strength the tab opens with — present but not heavy. */
export const DEFAULT_LINE_STRENGTH = 1.5;

/**
 * The trim-strength slider's range: the bright mirror of the line strength, for gold edging, rim
 * light and highlight trims, with `0` leaving highlights entirely to the plain blend.
 *
 * A separate dial rather than one shared strength, because the two directions fail differently —
 * generators bloom highlights outward while thinning dark lines, so a sheet often wants its ink
 * pulled hard and its trims left alone — which is also why it opens at zero where the line
 * strength opens engaged, and why its ceiling sits lower.
 */
export const TRIM_STRENGTH_RANGE = { min: 0, max: 3, step: 0.1 } as const;

/** The trim strength the tab opens with — off, matching the behaviour before the dial existed. */
export const DEFAULT_TRIM_STRENGTH = 0;

/**
 * The ink-threshold slider's range: the luma below which the ink-weighted reading may read a
 * pixel as line ink at all.
 *
 * The default is {@link LINE_INK_CEILING}, the darkest-quarter anchor the dominant vote's rescue
 * shares. Lowering it restricts the pull to truly black strokes; raising it lets darker artwork's
 * outlines qualify — at the cost that, past the point where a sheet's own shadows enter, the
 * line-versus-shading gate is the only thing keeping fills out, so the top of the range wants the
 * preview watched.
 */
export const INK_THRESHOLD_RANGE = { min: 16, max: 96, step: 1 } as const;

/** The ink threshold the tab opens with — the shared darkest-quarter anchor. */
export const DEFAULT_INK_THRESHOLD = LINE_INK_CEILING;

/**
 * The fill-cleanup slider's range, `0` meaning the pass does not run.
 *
 * The failure the pass serves: a lone pixel disagreeing with a settled fill. The cleanup snaps it
 * to its neighbourhood's most common colour when a strict majority of the neighbours it *has*
 * agree — see `despeckle` for the rule and why a region boundary can never form one — and the
 * pixel already sits within the tolerance of that colour, measured as straight-line distance in
 * scaled OKLab (see `oklab.ts` for the space and the scale). The tolerance is what keeps lines
 * safe: ink against a mid green measures about 109, past double the whole range — and further
 * than RGB ever put it, because OKLab spreads dark colours apart where the RGB cube crowded
 * them. On a densely dithered sheet the pass has little to do until the colour merge has settled
 * the fills — majorities cannot form between colours that alternate everywhere — which is the
 * pairing its guidance points at.
 *
 * Half the RGB range it replaced, and deliberately: a perceptual step is roughly two RGB steps
 * across the mid tones, so 48 here reaches about as far as the old 96 did there — while meaning
 * the *same* reach in the darks and the lights, which is what the RGB dial could not say.
 */
export const FILL_CLEANUP_RANGE = { min: 0, max: 48, step: 1 } as const;

/** The tolerance the tab opens with — off, so a sheet is exactly what its reading made of it. */
export const DEFAULT_FILL_CLEANUP = 0;

/**
 * The cleanup-passes slider's range: how many times the fill cleanup runs over its own output.
 *
 * One pass fixes every pixel that was a lone dissenter *in the input*; a pixel two deep in a
 * speckled patch only becomes the lone one after its neighbour has settled, which is the next
 * pass's work. Each pass stops early when nothing changed, so the ceiling costs nothing on a
 * sheet that settles in one.
 */
export const CLEANUP_PASSES_RANGE = { min: 1, max: 4, step: 1 } as const;

/** The passes the tab opens with — one, the pass as it always ran. */
export const DEFAULT_CLEANUP_PASSES = 1;

/**
 * The colour-merge slider's range, `0` meaning the pass does not run.
 *
 * Where the fill cleanup fixes a lone dissenting pixel, this fixes *dense* speckle — fills
 * dithered between palette entries a dozen steps apart, where no pixel is ever the lone one — by
 * folding near-duplicate colours together sheet-wide; `mergeColors` holds the rule, and the
 * distance is scaled OKLab, as every colour-tolerance gate measures. Calibration points, measured on
 * the armour sheet (grid 6, ink-weighted 1.5×, a budget of 64): at 12 its sixty-four colours
 * settle to twenty-nine and every fill reads as one surface with its shading intact; by 24 it
 * reaches sixteen and begins to spend genuine shading. The range runs on to 48 anyway — six
 * colours on that sheet — because a flatter look is a style, not a mistake, and the preview is
 * beside the dial. `tests/quantiser-figures-color-merge.test.ts` holds the three counts. Half the RGB range it replaced, for the reason `FILL_CLEANUP_RANGE` gives:
 * a perceptual step is about two RGB steps, so the reach is the old dial's, said honestly.
 */
export const COLOR_MERGE_RANGE = { min: 0, max: 48, step: 1 } as const;

/** The merge the tab opens with — off, as every cleanup dial opens. */
export const DEFAULT_COLOR_MERGE = 0;

/**
 * The snap-distance slider's range: how near a locked colour a colour must sit to be taken to it,
 * anything further keeping the colour it arrived with.
 *
 * In scaled OKLab, as every colour tolerance on this tab is — see `oklab.ts` — and `0` is the pass
 * not running at all, as it is on the other cleanup dials: at zero the lock reaches nothing, so it
 * supersedes nothing either and the studio's own colour setting stands. `colorPlanFor` holds that
 * rule and says what the alternative cost.
 *
 * **The two populations this dial separates overlap, and the range is set from where.** Measured on
 * the armour sheet (grid 6, a budget of 64, no keying) with the lock taken from the ink-weighted
 * reading at 1.5× — its 64 colours — and measured **where the lock runs**. A lock takes the budget's
 * place in the pipeline, so what it is handed is not another reading's 64-colour result but the
 * colours that reading gives the palette step: the source pixels ahead of the dominant vote, and the
 * blended cell colours after the two averaging readings. Over four re-readings — the ink-weighted one
 * the lock came from, the dominant and k-centroid readings, and the ink-weighted one at a grid of 5
 * — half the pixels sit within 0.38 of a locked entry, ninety-nine per cent within 8.36 to 22.58,
 * and the furthest single colour is 27.06 to 44.09 away. A budget is not among them: at any
 * snap above 0 a lock supersedes it, so every budget reads the same while one is reaching.
 *
 * **The colours it must not take are named by hex**, because a population described in words cannot
 * be measured again. The first half is the twelve fully saturated sRGB hues 30° apart — `#FF0000`,
 * `#FF8000`, `#FFFF00`, `#80FF00`, `#00FF00`, `#00FF80`, `#00FFFF`, `#0080FF`, `#0000FF`, `#8000FF`,
 * `#FF00FF` and `#FF0080` — less `#FF00FF`, which is the sheet's own key field at 3.72. The other
 * eleven sit from 26.56 (`#FF8000`) to 71.77 (`#0000FF`). The second half is what real generator
 * output brings, and nobody picked it: colours from the other corpus sheets' own 16-colour palettes,
 * in hues this sheet has none of, sit well inside the drift — a navy `#1B2336` from
 * `character_space_marine_blue.png` at 15.13 and a second, `#212E49`, at 22.74, a teal `#056E78` from
 * `three-quarter-view_tiles1.png` at 25.95, and a red `#7E191C` from `cyborg_black_red.png` at 26.66.
 * So no distance separates the drift a lock exists to remove from every colour it must keep, which is
 * why this is a dial and not a fixed threshold.
 *
 * The ceiling is 64 rather than the 48 the two cleanup dials stop at, because the drift on real sheets
 * runs past theirs. Locking each corpus sheet from its own ink-weighted reading the same way, the
 * furthest colour the dominant reading hands that lock runs from 34.27 (`ui_elements1.png`) to 59.52
 * (`vehicles_and_props.png`), and two of the eight pass 48 — so only a ceiling past 59.52 lets the top
 * of the range take every colour of every one of them. It is a quarter of the 255 that black to white
 * measures.
 *
 * `tests/quantiser-figures-palette-lock.test.ts` re-derives every measured figure in this note and
 * the next.
 */
export const PALETTE_SNAP_RANGE = { min: 0, max: 64, step: 1 } as const;

/**
 * The snap distance the tab opens with — a judgement rather than a measurement, because the two
 * populations the range's note measures overlap and no integer separates them.
 *
 * **It errs towards keeping.** A colour kept that should have been taken costs the result one extra
 * colour; a colour taken that should have been kept costs artwork — a gem or a faction trim redrawn in
 * the locked palette. So the opening takes the drift up to the widest ninety-ninth percentile on the
 * reference sheet and goes no further. That percentile is the dominant reading's, 22.58 from the
 * lock, where the three averaging re-readings reach no further than 9.59: the dominant vote hands the
 * lock the source's own pixels rather than blended cell colours. 23 is the first integer past it. It
 * is not the widest drift, which reaches 44.09: 0.99% of the source's pixels still sit beyond 23, and
 * most of them are one colour — the source's pure black outline, 0.78% of its pixels at 23.78, which
 * the ink-weighted reading the lock was taken from had blended into a dark tone.
 *
 * At 22 a dominant re-reading comes back 99.02% in locked colours and at 23 99.03%, in 64 colours
 * either way; only at 24, once the black is inside the reach, is it 100%, in 61. The three averaging
 * re-readings move from between 99.93% and 99.98% to between 99.94% and 99.99%, which leaves at most
 * 0.06% of their pixels for every step past 23 to take — while those steps reach the black, the teal
 * at 25.95, the orange hue `#FF8000` at 26.56 and the red at 26.66. Every saturated hue the sheet does
 * not hold is still kept, the nearest by 3.56. The opening already takes both navies, at 15.13 and
 * 22.74, and no opening that took the black could keep either.
 *
 * **The black it stops short of belongs to this sheet.** Each corpus sheet locked from its own
 * ink-weighted reading holds black at a different distance: 0 on `cyborg_monk.png`, 23.78 on this
 * one, and from 31.34 to 38.11 on the other six. On all seven a dominant re-reading's black is out of
 * the lock's reach at this opening, and raising the dial is how a reader brings it in.
 *
 * A lock therefore does **not** promise a colour count, not even for the sheet it was taken from: read
 * again under the lock at 23, the reference sheet comes back in 69 colours, and in its own 64 only
 * from 28, where its furthest colour (27.06) is inside the reach. Nothing but the top of the range
 * comes close to promising one, and a setting that snapped a genuinely new colour to keep a number
 * tidy would have the gate failing at the one job it has.
 */
export const DEFAULT_PALETTE_SNAP = 23;

/**
 * The outline-expansion slider's range, `0` meaning the pass does not run.
 *
 * In **source pixels**, so a thickness of `n` widens a contour by `n` on each side and the drawn
 * line a cell is asked to resolve becomes `2n + 1` wide. That makes it the one dial on this tab
 * whose unit is the sheet's own resolution rather than a drawn pixel, and the reason it is a
 * small integer ladder rather than a continuous slider: there is no position between one pixel and
 * two.
 *
 * The ceiling is 4 because the useful range ends well before it, and the floor of usefulness is 1.
 * Measured on the reference sheet at a grid of 6 — the full figures and the two metrics are in
 * `outlineExpansion` — thin-line survival climbs 24.4 → 40.1 → 53.4 → 60.9 → 64.6% across 0 to 4
 * while surface loss climbs 0.25 → 2.35 → 5.10 → 7.69 → 10.07%, so the first step buys nearly
 * sixteen points of the first for a little over two of the second and every step after it buys
 * less. The range runs on anyway, because a sheet drawn at a coarser scale or with thinner contours
 * than this one will want more, and the preview is beside the dial.
 */
export const OUTLINE_EXPANSION_RANGE = { min: 0, max: 4, step: 1 } as const;

/**
 * The expansion the tab opens with — off, as every pass that changes the artwork opens.
 *
 * **Not the measured knee, which is 1, and the difference is deliberate.** This pass moves pixels
 * the reader did not ask to have moved: even at 1 it thickens every contour on the sheet, and it
 * takes the sheet's ink share from 14.2% to 16.6% where the reduction alone had it at 15.4%. That is
 * the right answer for a sheet whose outlines are breaking up and the wrong one for a sheet that came
 * back clean, and nothing here can tell which arrived — the same argument the background keying opens
 * off on. The guidance names the symptom to raise it for, and the preview beside the dial is where
 * the judgement gets made.
 */
export const DEFAULT_OUTLINE_EXPANSION = 0;

/**
 * How many refinement passes the k-centroid reading's two clusters take per cell.
 *
 * Two clusters over at most a few dozen pixels settle almost immediately — the seeds start at the
 * cell's luma extremes, which is most of the answer — so this is a determinism bound, not a
 * convergence hope: the same cell always takes the same passes and lands on the same centres.
 * Eight is comfortably past where any cell this size still moves.
 */
export const K_CENTROID_PASSES = 8;

/**
 * The Downscale control's options, in the order offered — the identifier the pipeline stores, and
 * the label the select shows.
 *
 * Three genuinely different readings rather than variants of one: the standard vote *selects* a
 * colour the cell already contains, and the other two *average* — which is why the pipeline
 * applies the colour reduction after them rather than before. The labels' parentheticals carry
 * the choosing half, per the select budget's rule; what each reading is for lives in
 * {@link QUANTISE_TOOLTIPS}.
 */
export const VOTE_METHOD_CHOICES = [
  { value: 'DOMINANT', label: 'DOMINANT (standard vote)' },
  { value: 'INK_WEIGHTED', label: 'INK_WEIGHTED (keeps outlines)' },
  { value: 'K_CENTROID', label: 'K_CENTROID (cluster average)' },
] as const;

/**
 * The Dither control's options, in the order offered — the identifier the pipeline stores, and the
 * label the select shows.
 *
 * Four positions rather than a dial, because a pattern is a *kind* of thing rather than a quantity:
 * there is no position between a 4 × 4 matrix and an 8 × 8 one. `NONE` leads, and is the off
 * position every other control on this tab spells as a zero — the pass does not run at all.
 *
 * **The colour decision is the same under all three patterns, and only the tile differs.** That is
 * not a cheap tier and a quality tier collapsed into one, but the result of measuring both. The
 * classic threshold form was defined for a palette that is a uniform lattice, which a channel-depth
 * space is and takes (`ditherChannelDepth`); a budget, a pinned list and a locked palette are lists,
 * so the arbitrary-palette search (`mixingPlan`) is what every pattern needs for them. Memoised per
 * distinct colour it costs the same for all three — see the reference-sheet figures under
 * {@link DITHER_SHORTLIST} — so a cheaper tier would have been a worse result at no saving.
 *
 * What separates the patterns is what the eye does with them, measured on the reference sheet
 * (`test_sprites/armour.png`, grid 6, the standard vote, no keying, the cleanup dials off, the mesh
 * 209 × 209) as the mean scaled-OKLab distance from **the sheet's own cell means**: per pixel, then
 * over aligned 4 × 4 and 8 × 8 blocks averaged in linear light, each block over whatever it holds
 * where the sheet's own edge cuts it short. The second pair is what a dither is
 * *for*, since a pattern trades per-pixel accuracy for a local average.
 *
 * **The reference is the source's cell means rather than any sheet the pipeline produces, and it
 * has to be**, because the flat step and a dithered one are not the same reading of the sheet. A
 * dither moves the palette step to the end, so its vote runs over raw colours; `NONE` under a
 * reduction reduces first and votes over the reduced ones. Scoring both against a sheet resolved
 * *one* of those two ways charges the other for a difference that is not the palette step at all —
 * which is what these figures used to do, and it left the flat step reading five times further out
 * than any pattern. The mean of each mesh cell's pixels, taken in linear light, is what every
 * configuration here is approximating and belongs to none of them. It carries the downscale's own
 * error, which is common to every row, so what these figures are for is the differences down a
 * column rather than their size.
 *
 * ```
 * budget 64      flat 12.1 / 3.66 / 2.31   BAYER_4 15.0 / 4.21 / 2.93   BAYER_8 15.0 / 4.23 / 2.93   BLUE_NOISE 15.0 / 4.23 / 2.95
 * budget 32      flat 13.2 / 4.39 / 3.02   BAYER_4 15.2 / 4.35 / 3.05   BAYER_8 15.5 / 4.48 / 3.05   BLUE_NOISE 15.5 / 4.49 / 3.10
 * budget 16      flat 13.8 / 4.71 / 3.34   BAYER_4 16.0 / 4.43 / 3.09   BAYER_8 16.0 / 4.49 / 3.11   BLUE_NOISE 16.0 / 4.45 / 3.08
 * budget 8       flat 15.9 / 6.55 / 5.15   BAYER_4 17.2 / 4.69 / 3.25   BAYER_8 17.3 / 4.76 / 3.29   BLUE_NOISE 17.3 / 4.72 / 3.30
 * Game Boy       flat 92.2 / 90.2 / 92.0   BAYER_4 91.6 / 85.7 / 87.9   BAYER_8 91.6 / 85.7 / 87.9   BLUE_NOISE 91.6 / 85.8 / 87.9
 * Mega Drive     flat 20.2 / 8.02 / 6.36   BAYER_4 22.2 / 4.65 / 3.29   BAYER_8 22.2 / 4.71 / 3.26   BLUE_NOISE 22.3 / 4.88 / 3.20
 * Master System  flat 24.0 / 9.56 / 7.10   BAYER_4 27.5 / 5.52 / 3.72   BAYER_8 27.8 / 5.65 / 3.59   BLUE_NOISE 27.7 / 5.91 / 3.57
 * ```
 *
 * Three things to read out of that. **The per-pixel figure rises in six of the seven cases**,
 * because a pattern moves pixels off their nearest colour on purpose. The Game Boy is the seventh,
 * and by 0.5 of 92 — under 1%, on a palette whose four greens sit outside the sheet's colours
 * altogether, so that every pixel lies far from its cell's mean whatever it takes.
 *
 * **The block figures fall wherever the palette is short of the sheet**: at budgets of 16 and 8 and
 * on all three machines, and by most on the two channel-depth machines — about half the flat step's
 * error over 8 × 8 blocks — which is unsurprising, since a lattice is what ordered dithering was
 * invented for, and those two take its classic per-channel form. At 8 the pattern takes about a
 * third off the 8 × 8 figure, and at 16 about 7%.
 *
 * **The two longest budgets are the exception, and they are one fact.** A budget's colours are
 * chosen *from this sheet*, and at 32 or more they sit close enough to every colour it holds that
 * a mixture rarely lands nearer a cell's mean than the nearest single colour does. At 64 the pattern
 * is cost on all three figures; at 32 it beats the flat step by 1% over 4 × 4 blocks at best
 * and is still worse over 8 × 8. The machine spaces never reach that point however many colours
 * they hold, because their entries are stated rather than chosen.
 *
 * The choice between the three patterns is about what each *looks* like rather than about fidelity.
 * They are not identical — the Master System's 4 × 4 figure spreads 0.39 across them — but that
 * spread is a tenth of the 4.05 between the flat step and the best of them, so it is not what a
 * reader should be choosing on.
 *
 * The labels' parentheticals carry the choosing half, per the select budget's rule; what each
 * pattern is for lives in {@link QUANTISE_TOOLTIPS}.
 */
export const DITHER_CHOICES = [
  { value: 'NONE', label: 'NONE (no dithering)' },
  { value: 'BAYER_4', label: 'BAYER_4 (ordered, 4 × 4)' },
  { value: 'BAYER_8', label: 'BAYER_8 (ordered, 8 × 8)' },
  { value: 'BLUE_NOISE', label: 'BLUE_NOISE (void-and-cluster)' },
] as const;

/**
 * Where the dither opens — off, as every pass that changes the artwork on this tab opens.
 *
 * A dither is a *style*, and the figures above say so: it costs per-pixel accuracy on every palette
 * measured but the Game Boy's, where it saves under 1%, and buys a better local average over both
 * block sizes only where the palette is short of the sheet — at budgets of 16 and 8 and on the three
 * machines. At 32 the most it gains is 1% over 4 × 4 blocks, and at 64 it gains nothing.
 * Nothing here can tell which sheet arrived, and the reader is the one who knows whether they want a
 * visible pattern in their artwork at all — the same argument the outline expansion and the
 * background keying open off on.
 */
export const DEFAULT_DITHER = 'NONE';

/** The tile edge each Bayer pattern names, which is also the square root of its rank ladder. */
export const BAYER_EDGES = { BAYER_4: 4, BAYER_8: 8 } as const;

/**
 * The edge of the generated blue-noise tile.
 *
 * 64 is what makes the pattern unfindable: the tile repeats across the sheet, so its edge is the
 * distance at which a reader could in principle see the same arrangement twice, and the reference
 * sheet's 209 pixels hold three of them. Smaller tiles repeat often enough to read as a texture,
 * which is the one thing this pattern exists not to do; larger ones cost the generator time
 * quadratically — the ranking scans the whole tile once per rank — for a repeat nobody was going to
 * find anyway.
 */
export const BLUE_NOISE_TILE = 64;

/**
 * How many ratios the blue-noise tile's 4,096 ranks are folded into.
 *
 * The same ladder the 8 × 8 matrix has, and deliberately: a mixing plan is searched over whole
 * `k / levels` ratios, so 4,096 levels would be sixty-four times the search for mixtures no palette
 * pair has that many distinguishable versions of. Folding in blocks of sixty-four leaves every level
 * holding exactly 64 of the tile's positions, which is what keeps the even spread the ranking was
 * computed for. `ditherMatrix.test.ts` pins the fold; `voidAndCluster.test.ts` pins the spread it
 * carries, on both sides of the halfway point.
 */
export const BLUE_NOISE_LEVELS = 64;

/**
 * The spread of the Gaussian the void-and-cluster ranking measures crowding with, in tile pixels.
 *
 * Ulichney's own figure. It is the one number in that algorithm with a free choice in it, and what
 * it decides is the scale at which "too close together" is judged: much narrower and only immediate
 * neighbours repel, which leaves clusters two pixels across; much wider and the field flattens, so
 * the search for the tightest cluster stops discriminating.
 */
export const BLUE_NOISE_SIGMA = 1.5;

/**
 * The seed the opening scatter is drawn from.
 *
 * Any value gives a valid tile — the ranking moves every clustered point into the largest void until
 * the arrangement stops changing, so the scatter it opened from is mostly forgotten. What matters is
 * that there *is* one, fixed: a positional dither whose tile differed between two runs would put a
 * different pattern on two sheets of one series, which is the failure the whole approach exists to
 * avoid.
 */
export const BLUE_NOISE_SEED = 20260821;

/**
 * The share of the tile the opening scatter fills before the ranking begins.
 *
 * A tenth, as Ulichney has it. The prototype pattern the first phase settles is what both later
 * phases grow outward from, and it wants to be sparse enough that the largest void is unambiguous
 * and dense enough that the field has structure to read.
 */
export const BLUE_NOISE_MINORITY = 0.1;

/**
 * How many of the palette's nearest colours a mixing plan may pair.
 *
 * `mixingPlan`'s one restriction on the published search, and the measurements say it is an
 * improvement rather than a compromise. Swept on the reference sheet under the conditions
 * {@link DITHER_CHOICES}'s table names — blue noise, the same three figures per pixel and over
 * 4 × 4 and 8 × 8 blocks — but against a **different reference, and deliberately**: every row here
 * is one reading of the sheet under one dither, so the sheet resolved with no palette step at all
 * is exactly what the dither was handed, and measuring against it isolates the one pass the
 * shortlist governs. The table above cannot take that reference, because the flat step it compares
 * is a different reading; this one has no flat step in it.
 *
 * ```
 *                       2                      3                      4                      6                      8                 unrestricted
 * budget 64     1.66 / 0.58 / 0.33     2.12 / 0.63 / 0.35     2.63 / 0.69 / 0.37     3.23 / 0.85 / 0.45     3.76 / 0.98 / 0.53     7.50 / 1.96 / 1.03
 * budget 16     3.33 / 1.25 / 0.78     4.32 / 1.41 / 0.82     5.09 / 1.54 / 0.87     6.41 / 1.88 / 1.03     7.36 / 2.14 / 1.12     9.18 / 2.59 / 1.35
 * budget 8      4.95 / 1.91 / 1.19     6.68 / 2.25 / 1.28     7.67 / 2.45 / 1.36     8.98 / 2.71 / 1.47    10.85 / 2.96 / 1.65    10.85 / 2.96 / 1.65
 * Game Boy    92.00 / 85.15 / 87.90  93.92 / 84.92 / 87.50  94.33 / 84.98 / 87.52            —                      —            94.33 / 84.98 / 87.52
 * ```
 *
 * The unrestricted column is the search with every palette entry a candidate; the Game Boy's four
 * make the 4, 6, 8 and unrestricted columns one search, which is why two of them are left blank
 * rather than restated.
 *
 * **The unrestricted search is the worst column wherever the palette is large enough for it to
 * matter** — 3.1× to 4.5× worse than the shipped shortlist of 2 on the 64-colour budget, 1.7× to
 * 2.8× at 16, and 1.4× to 2.2× at 8, where a shortlist of 8 is already the whole palette. On the
 * Game Boy's four the columns sit within 3% of one another, since four entries leave no far end to
 * reach for. The reason is worth stating because it is not obvious: a plan is optimal for the
 * *whole tile*, and a flat region a few pixels across samples only a few of the tile's positions.
 * So a pair drawn from opposite ends of the palette — whose mixture at some extreme ratio does land
 * nearest the target — spends most of that region on one colour and puts the other down as a stray
 * pixel of something wildly different. A pair drawn from the target's own neighbourhood cannot do
 * that, whatever ratio it takes.
 *
 * **2 is what the figures choose, and it is the floor.** Every budget row worsens from each column
 * to the next on all three figures, and 2 beats 3 over 8 × 8 blocks by 7% at 64, 5% at 16 and
 * 8% at 8, and by 22% to 26% per pixel. The Game Boy is the one row where 3 is the better block
 * figure, by 0.3% over 4 × 4 and 0.4% over 8 × 8, and 2 is still 2% better per pixel there. Nothing
 * shorter exists: one candidate is no pair, and so no dither.
 *
 * **What 2 gives up is structural, and it is counted here rather than argued away.** With two
 * candidates there is exactly one pair, so a target whose two nearest entries lie the *same* side
 * of it has no mixture that can reach it, and the plan draws it flat with its nearest entry. A third
 * candidate is the smallest list that can straddle. Of the resolved sheet's colours the 64-colour
 * palette does not hold, 15% are drawn flat under 2 against 6% under 3; at 16 it is 19% against
 * 11%, at 8 21% against 7%, and on the Game Boy half against 27%. The block figures say the trade
 * is still worth making: a colour drawn flat takes the nearest entry, which is the flat step's own
 * answer, while every wider list admits pairs that reach further from the target — the unrestricted
 * column's failure, in a smaller dose.
 *
 * **What it costs is a scan of the whole ratio ladder per pair**, which for the resolved reference
 * sheet — 43,681 pixels carrying 9,975 distinct colours — is the same order as one of the cleanup
 * passes, and which grows with the *distinct colours* of a sheet rather than with its pixels. A grid
 * of 1 is where that bites: the sheet arrives with 218,978 of them, and the plan search is then the
 * most expensive pass in the pipeline. Wall-clock figures are deliberately not stated — they move by
 * several times between runs on one machine — but the shape is: one pair, `levels` rungs, once per
 * distinct colour.
 *
 * `tests/quantiser-figures-dither-shortlist.test.ts` and `-unrestricted.test.ts` re-derive every
 * column, both colour counts, and the colours drawn flat under 2 and 3, **by overriding this
 * constant** and re-importing the pipeline, since it also sizes `mixingPlan`'s scratch arrays at
 * load, so there is no argument to widen it by. The unrestricted column is this constant at
 * **128**, the longest list palette the tab admits.
 */
export const DITHER_SHORTLIST = 2;

/**
 * The coarsest scale the two automatic readers will consider for an image of this size.
 *
 * Derived per image rather than fixed, because the fixed version was a cap on the truth: detection
 * stopped at 32, so a sheet drawn at 64 — one 16 × 16 sprite filling a 1024-pixel canvas — was
 * reported as **32**, a finer, lossless reading of the same lattice that reduces the sheet to twice
 * the size that was asked for, wearing the confidence of a measurement while it does. Neither
 * reader needs the small bound to stay honest: a coarser-than-true candidate collects about half an
 * image's change against thresholds of nine tenths whatever phase it takes — bar a doubled 4 or 5,
 * whose window straddles two boundaries of art at 2 or 2.5 and which `oneRampPerLine` in
 * `pixelPeriod.ts` refuses instead — and the sparse shapes
 * that could flatter a coarse lattice are refused by the estimator's adjacency guard — see
 * `sawTheSpacing` — while under the exact detector a stray feature in the sheet's interior is *two*
 * transitions, one pixel apart — where it starts and where it ends — which no phase class of any
 * scale holds both of.
 *
 * **A feature against an edge is the shape that can flatter a coarse scale, and no ceiling is what
 * guards it.** A band one or two pixels wide at the edge changes on lines that one phase class of a
 * scale near half the sheet holds, so a one-pixel frame round a flat 256-pixel sheet scored a perfect
 * share at 127 — and the mesh of 127 merged both bands into the interior and reduced the sheet to one
 * colour. What guards it is that the exact detector never counts a line inside an end band its mesh
 * would fold in a scale's favour, which is a property of each candidate rather than a bound on the
 * count: see `detectPixelGrid`, and `meshCanCutAt` in `boundEndCells.ts`. **Nor is a reduction at the
 * answered scale lossless**, and nothing here claims it is: a margin narrower than that band — one
 * pixel at a grid of 3, one or two from 4 up — is folded into the cell beside it, whatever read the
 * scale.
 *
 * Two bounds remain, and each is a statement rather than a tuning:
 *
 * - **Half the shorter edge**, because a period has to fit in the image at least twice — art two
 *   cells to a side is the smallest sheet that holds one, and both readers' tests pin that case.
 *   Past it the *shorter* axis offers no interior lattice line to score; the longer one still may,
 *   but art with fewer than two cells on an axis is not a period, whichever axis holds the lines.
 * - **{@link MANUAL_GRID_RANGE}'s own ceiling**, so an automatic answer is always one the reader
 *   could have typed and can correct in place. Art genuinely drawn coarser than that comes back as
 *   the coarsest divisor the range holds — an under-reduction the user can finish, not a refusal.
 */
export function measurableGridCeiling(width: number, height: number): number {
  return Math.min(MANUAL_GRID_RANGE.max, Math.floor(Math.min(width, height) / 2));
}

/**
 * The sprite-gap slider's range: how far apart two pieces of artwork may sit and still be counted
 * as one sprite, in drawn pixels.
 *
 * **`0` is not an off position**, which is what many of this tab's zeros mean. The tolerances whose
 * zero is not an off position either are their readings at their strictest or loosest. This one is a
 * pass with no off position at all. The segmentation
 * always runs, and at zero it still folds pieces whose bounding boxes overlap — a figure with an
 * outstretched arm passes through its own torso's box without sharing a pixel with it, and a reader
 * would never want those counted as two sprites. What the dial adds above zero is reach into empty
 * space.
 *
 * The floor of usefulness is therefore 1, which takes in a piece one clear pixel away — the ordinary
 * result of keying an anti-aliased join, where the blend the fringe pass removed was all that
 * connected a pauldron to its shoulder. The ceiling is 8 because the useful range ends well before
 * it and the failure past it is silent: sprites on a returned sheet are separated by a gutter, and a
 * gap wider than that gutter folds the whole sheet into one box while reporting "1 sprite" as
 * confidently as it would report twelve. Eight drawn pixels is half the smallest edge anyone draws a
 * sprite at, so a sheet whose sprites sit that close together has no gutter to speak of.
 */
export const SPRITE_GAP_RANGE = { min: 0, max: 8, step: 1 } as const;

/**
 * The gap the tab opens with — one drawn pixel.
 *
 * It opens engaged rather than at its zero, and what makes that safe is where the passes downstream
 * of it open. **On its own the gap changes no pixel of the sheet**: it decides what a *reading* of
 * the result counts. It is not inert, though. The Aseprite document, the sprite pack and the manifest
 * are built from the boxes it draws whatever else is set, and three passes act on those boxes and
 * rewrite artwork — the symmetry settle, the duplicate fold and the frame alignment — so under any of
 * their snaps a moved gap moves pixels of the download as well. `settleSprites.test.ts` holds one
 * case for each. All three of those passes open off, so an opening that is wrong costs a count a
 * reader can correct while they watch rather than artwork they would have to notice was altered, and
 * a reader who turns a snap on does so over boxes the Sprites preview has already drawn.
 *
 * No position takes the gap out of that chain — zero is not an off position, see
 * {@link SPRITE_GAP_RANGE} — so the opening is chosen for the reading it gives. One pixel is the
 * reach that recovers a piece the keying separated by removing the blend between it and its
 * neighbour, which is the commonest way a sprite arrives in pieces.
 */
export const DEFAULT_SPRITE_GAP = 1;

/**
 * The fewest drawn pixels a piece of artwork must hold to be counted as a sprite rather than a
 * speck.
 *
 * Keying leaves fringe: pixels that were mostly key colour, sat just outside the tolerance, and are
 * now islands of one or two pixels along a silhouette. Counted as sprites they would swamp the
 * figure the whole reading exists to give — a sheet of twelve components reporting four hundred —
 * so anything under this is reported as a speck instead, which is a fact about the keying and worth
 * a reader seeing fall as they raise the tolerance.
 *
 * Four, because it is far below anything drawn deliberately and far above what a fringe island is. A
 * 2 × 2 block is the smallest mark a pixel artist makes that reads as a shape rather than as noise —
 * an inventory pip, a spark, a rivet — and fringe islands are one and two pixels, since three or more
 * connected pixels of near-key colour is a run the tolerance should have taken.
 *
 * **It cannot be zero, and the reason is the ceiling below rather than the merge.** With no floor
 * every stray pixel is a sprite, so an ordinary keyed sheet — which leaves fringe along every
 * silhouette — would be pushed past {@link SCATTERED_SPRITE_CEILING} by its own halo and reported as
 * scattered, when what it holds is twelve components and some fringe. The floor is what lets the
 * ceiling mean "this sheet has not been keyed" rather than "this sheet has edges".
 */
export const SMALLEST_SPRITE_PIXELS = 4;

/**
 * How many separate pieces a sheet may break into before the reading refuses to call them sprites.
 *
 * Two things at once, and the second is the reason for the figure. It **bounds every pass whose cost
 * is in the sprite count rather than the pixel count**, so a pathological sheet cannot turn a
 * keystroke in the grid box into minutes of work. There are three of them, and this is the only
 * thing bounding any: the box merge in `mergeNearbyBoxes`, whose rounds are quadratic in the pieces
 * still standing and which iterates to a fixed point; the duplicate walk in `duplicateSprites`,
 * which records what it costs here; and the strip reading in `frameLattice`. And it **bounds the
 * claim**: past some count, "sprites" is
 * the wrong word for what was found, and a number a reader would act on — a component count, an
 * atlas plan — must not be produced from a sheet that plainly has not been keyed into anything.
 *
 * 512 is far above every real sheet and far below any pathology. `PRACTICAL_COMPONENT_CEILING`
 * bounds one generation at 43 components, and a sheet of animation frames reaches perhaps a couple
 * of hundred; a sheet whose field survived the key runs to tens of thousands of islands. Nothing
 * legitimate sits between.
 */
export const SCATTERED_SPRITE_CEILING = 512;

/**
 * How far either side of a sprite's bounding-box centre the mirror-axis search looks, in drawn
 * pixels.
 *
 * A tight bounding box centres a symmetric sprite exactly, so the centre is where the answer is
 * unless something asymmetric widened the box — and an appendage sticking `d` pixels past the
 * silhouette's mirror moves the centre by `d / 2`. Eight pixels of reach therefore covers a limb,
 * a weapon or a cloak extending sixteen drawn pixels past what the other side holds, which is well
 * past anything a sprite drawn at 16 to 64 pixels a side can carry. The reference sheet
 * (`test_sprites/armour.png`, 1254², grid 6, keyed on `#FF00FF` at `DEFAULT_KEY_TOLERANCE`)
 * separates into fifteen pieces measuring 24 to 35 drawn pixels across, where the quarter-width
 * bound below is the binding one on all but the five widest of them.
 *
 * It is a **bound on cost as much as on the claim**: the sweep is `(4 × reach + 1)` scorings of a
 * whole box, so an unbounded search would be quadratic in the widest sprite on the sheet while a
 * bounded one is linear in the sheet. `symmetryAxis` narrows it further to a quarter of the box's
 * own width, since a candidate further out than that pairs up less of the sprite than it leaves
 * unpaired.
 *
 * An axis genuinely further out comes back as a **low confidence about the centre**, which is the
 * honest report: the pass says it did not find symmetry, rather than naming an axis it did not test.
 */
export const SYMMETRY_AXIS_SEARCH = 8;

/**
 * The Symmetry control's options, in the order offered — the identifier the pipeline stores, and the
 * label the select shows.
 *
 * Three positions rather than a checkbox, because measuring and rewriting are different acts and the
 * gap between them is the safety of the whole feature: `CHECK` tells a reader what their sheet is,
 * and `SNAP` acts on it. A single toggle would make finding out and being changed the same button.
 */
export const SYMMETRY_MODE_CHOICES = [
  { value: 'OFF', label: 'OFF (no symmetry reading)' },
  { value: 'CHECK', label: 'CHECK (report the axis)' },
  { value: 'SNAP', label: 'SNAP (settle mirrored pairs)' },
] as const;

/**
 * Where the Symmetry control opens — off, as every pass on this tab that changes artwork opens.
 *
 * It opens off for a stronger reason than the others, though, and the reason is about the subjects
 * rather than about the cost: **held items, drawn weapons and one-sided gear are legitimately
 * asymmetric.** A sword in the right hand, a single pauldron, a quiver over one shoulder, a bag on
 * one hip — each is the thing that makes the subject that subject, and each is exactly what a
 * mirror-pair vote would fold away. Nothing here can tell a drifted highlight from a deliberate
 * asymmetry, so the reader is the one who says whether their sheet was meant to be symmetric at all.
 */
export const DEFAULT_SYMMETRY = 'OFF';

/**
 * The symmetry tolerance's range: how far two mirrored pixels may sit apart and still count as
 * agreeing, in the scaled-OKLab units every colour dial here is stated in.
 *
 * **`0` is the strictest position rather than an off position**, as it is for the duplicate and
 * drift tolerances; the sprite gap's zero departs differently, being a pass that has no off position
 * at all rather than one at its tightest. At zero a pair agrees only where the two pixels are
 * identical, which is what a flat-coloured sheet from a clean generator can actually reach. The
 * Symmetry control's own `OFF` is what stops the pass running.
 *
 * **Every figure below is measured on the reference sheet under stated conditions**, because a
 * share is meaningless without them: `test_sprites/armour.png` at grid 6, the ink-weighted reading
 * at its defaults (line 1.5×, trim 0, ink threshold 64), the magenta key at tolerance 24, the
 * Symmetry control on `CHECK`, and every other dial where it opens. The sheet segments into fifteen
 * armour pieces there, and each figure is the mean of the fifteen shares the panel reports.
 *
 * The ceiling is 64 because past it the figure stops separating anything: a quarter of the
 * black-to-white span already admits a mid-tone against its own shadow, and a tolerance that admits
 * a shadow admits most of what a returned sprite's two halves disagree about. Those fifteen pieces
 * are drawn at several angles and are asymmetric by subject, and with the colour dials left where
 * they open the mean share rises from **0.8%** at exact to **77.6%** at 64 — near-symmetry
 * claimed for a sheet that holds none, which is what would leave the floor below nothing to refuse.
 *
 * **What the dial is worth depends entirely on how flat the sheet already is**, and the reference
 * sheet measures both ends of that. Reduced to 64 colours with the colour merge at 24 it settles to
 * ten colours, and every rung from exact to 24 reports the identical **39.9%** — the merge has
 * already folded everything within 24, so no two mirrored pixels are left sitting between it and
 * exact, and the reading first moves at 25. The same sheet read with no reduction and no merge holds
 * 11,873 colours, where exact reports **0.8%** and the rungs climb smoothly: 8.7% at 2, 16.4% at 4,
 * 27.0% at 8, 38.4% at 16, 55.1% at 32.
 */
export const SYMMETRY_TOLERANCE_RANGE = { min: 0, max: 64, step: 1 } as const;

/**
 * Where the symmetry tolerance opens — see {@link SYMMETRY_TOLERANCE_RANGE} for the units and for
 * the sweep behind this figure.
 *
 * Eight is the rung that behaves sensibly at both ends of that sweep. On a **reduced** sheet it is a
 * no-op, and rightly so: the colours are flat and far apart, so exact equality is the question worth
 * asking and anything short of the gap between two palette entries changes no answer. On an
 * **unreduced** one it turns a reading of 0.8% — which says nothing about the artwork and everything
 * about the resampling — into 27.0%, without reaching the 32 and above where a surface starts
 * matching its own shading, which is 55.1% by that rung.
 */
export const DEFAULT_SYMMETRY_TOLERANCE = 8;

/**
 * The confidence floor's range: the share of a sprite's mirrored pairs that must already agree
 * before `SNAP` will settle it, as a percentage.
 *
 * **It starts at 50 rather than at 0, and that floor under the floor is the point of the control.**
 * A sprite whose halves agree about half the time is not a symmetric sprite with drift in it, it is
 * an asymmetric subject — and offering a position that would snap one is offering to delete the
 * sword. The top of the range is 100, which settles only sprites already exactly symmetric within
 * the tolerance; that sounds like a position that does nothing and is not, because the pass still
 * *reports* every sprite and the reader can watch which of them reach it.
 *
 * The reference sheet is what this was read against, and it is the awkward case rather than the easy
 * one: fifteen armour pieces drawn at several angles, none of them meant to be symmetric. Read under
 * the conditions {@link SYMMETRY_TOLERANCE_RANGE} states, reduced to 64 colours with the colour
 * merge at 24, and at the default tolerance, they report **19% to 74%** — so nothing is settled at
 * 90 or at 75; three are settled at 65, three at 60 and four at 55, and each of those four places
 * its best axis within a pixel of its own box centre; `tests/quantiser-figures-symmetry-dials.test.ts`
 * holds these and the tolerance's flat run. A sheet of front-facing subjects is the case the
 * other way round, and the panel lists every share so which one is in front of the reader is
 * legible rather than assumed.
 */
export const SYMMETRY_CONFIDENCE_RANGE = { min: 50, max: 100, step: 1 } as const;

/**
 * Where the confidence floor opens — see {@link SYMMETRY_CONFIDENCE_RANGE} for the figures behind it.
 *
 * High, because the cost of the two mistakes is not symmetric: a floor set too high leaves a sprite
 * unchanged that a reader can settle by lowering it while they watch, and a floor set too low
 * rewrites a subject that was asymmetric on purpose. Nine tenths admits the drift a generator leaves
 * across a subject it did draw symmetric, and refuses every piece on the reference sheet.
 */
export const DEFAULT_SYMMETRY_CONFIDENCE = 90;

/**
 * The duplicate tolerance's range: the mean per-cell distance under which two sprites are counted
 * as one drawing, in the scaled OKLab units every colour tolerance on this tab uses.
 *
 * **A mean over a whole sprite, which is why the numbers here are so much smaller than the merge's
 * or the cleanup's.** Those two compare one colour with another, where a fold worth making is a
 * dozen units. This averages a distance over every cell of a sprite, and the cells of two frames
 * that are the same drawing are mostly identical — so what moves the figure is the share of cells
 * that differ, multiplied by how far they differ. A pair with one cell in twenty landing a whole
 * palette step apart — say 50 units — scores 2.5. A pair with one cell in ten *missing* on one side
 * scores 25.5, because a cell present on one side and absent on the other is the full 255 apart.
 *
 * So the ceiling is 24, which sits just under that second case: at the top of the range two sprites
 * whose silhouettes differ by a tenth are still two sprites. That is already well past any pair a
 * reader would call one drawing, and stopping there is what keeps the last rung meaningful rather
 * than a setting at which most of a sheet folds into itself. The step is 1 because the useful spread
 * sits in the first handful of rungs and a finer one would be a slider nobody could land on.
 */
export const DUPLICATE_TOLERANCE_RANGE = { min: 0, max: 24, step: 1 } as const;

/**
 * The tolerance the tab opens at — zero, which reports only sprites whose visible pixels match.
 *
 * Its zero is not the pass being switched off, as the symmetry and drift tolerances' zeros are not
 * — see {@link SPRITE_GAP_RANGE} for a zero that departs differently. It opens at zero for the reason the sprite gap can open engaged: the pass that acts on this reading
 * opens off — see {@link DEFAULT_DUPLICATE_SNAP} — so until a reader turns it on the tolerance
 * changes no pixel of the sheet, and an opening that is wrong costs a number a reader can correct
 * while they watch. (A manifest, and the sprite pack that carries one, records each group as a link
 * between sprites, so those two downloads follow the dial whether the snap is on or not.) What it
 * opens *at* is the finding nobody has to be persuaded of — a frame that came back byte-identical to
 * another is a frame the generator repeated, whatever anyone's tolerance for near-misses is.
 * Everything above zero is a judgement about how alike two drawings have to be, which is the
 * reader's to make against their own sheet.
 */
export const DEFAULT_DUPLICATE_TOLERANCE = 0;

/**
 * Whether the snap opens engaged — it does not.
 *
 * The snap **deletes artwork**, as the symmetry pass's `SNAP` and the edge hardening also do: it
 * overwrites every member of a duplicate group with the group's most typical sprite, so whatever
 * distinguished them is gone from the download. Where most dials here transform the whole sheet by a rule, this
 * one acts on a finding — a finding the reader has not necessarily looked at yet. Defaulting it on would
 * be the tab deciding that two frames a generator drew separately were a mistake.
 */
export const DEFAULT_DUPLICATE_SNAP = false;

/**
 * How far either side of their top-left corners two sprites are moved against one another before
 * the duplicate reading compares them, in drawn pixels.
 *
 * **The corners are only a seed, because keying moves them.** A sprite loses or gains an edge pixel
 * the moment one contour pixel crosses the key's threshold, and on the left or top edge that moves
 * the corner with it — so two copies of one drawing laid corner to corner are compared a column or a
 * row off, and every cell scores against its neighbour. On `test_sprites/armour.png`, pairing each of
 * its 15 sprites with a copy carrying one extra pixel found all 15 at the top rung where the pixel
 * sat on the right or bottom edge and none where it sat on the left or top, until the pair was
 * registered first. `tests/quantiser-figures-duplicate-registration.test.ts` pins both.
 *
 * **Two, because each of the two corners can move by one.** One sprite that lost a pixel on its left
 * edge and a copy that gained one there sit two columns apart at their corners; a pose that reaches
 * further on one side is a different pose, which is what {@link FRAME_DRIFT_SEARCH} is for and
 * this is not. It is a bound on cost as well: the reading considers every candidate of the
 * `(2 × reach + 1)²`, but skips one whose alpha profiles rule it out and abandons the rest as soon as
 * they can no longer beat the best so far — see `registerSprites`.
 */
export const DUPLICATE_REGISTRATION_REACH = 2;

/**
 * The fewest frames a row must hold before it is read as a strip.
 *
 * **Three, and it cannot be two.** The reading fits a pitch to the frames' own positions and then
 * reports how far each of them sits from the slot that pitch gives it. Two frames fit any pitch
 * exactly — the pitch simply *is* the distance between them — so a reading over a pair would report
 * a drift of zero on every sheet it was ever handed, which is a control that appears not to work.
 * At three there is a middle frame the outer two can disagree with, which is the smallest row that
 * can carry a finding at all.
 *
 * It is also what keeps two unrelated subjects that happen to share a band from being called a
 * strip. A sheet of single figures on one line is a row of two or three, and at three the pitch is
 * fitted from evidence rather than assumed from a pair.
 */
export const SMALLEST_STRIP_FRAMES = 3;

/**
 * How far either side of its bounding-box position the registration looks for a frame, in drawn
 * pixels.
 *
 * The search opens on the difference between the two boxes' top-left corners, which is already
 * within a pixel or two of the answer wherever the two frames hold similar silhouettes — a bounding
 * box is tight, so it tracks the artwork. What the reach buys is the case that motivates the whole
 * pass: a frame whose pose reaches further on one side has a box that moved with the pose, and the
 * true registration is however far that reach displaced it.
 *
 * Eight drawn pixels is half the shortest edge anyone draws a sprite at, so a frame whose coverage
 * best matches the reference further out than this is a frame holding a different drawing rather
 * than the same drawing moved. It is a **bound on cost** in the same breath, and not the only one:
 * the sweep is `(2 × reach + 1)²` readings of one frame's coverage, so an unbounded search would be
 * quadratic in the widest sprite on the sheet while a bounded one is linear in the sheet — but at
 * 289 readings per frame, which is a constant large enough to matter on a sheet of large frames.
 * {@link FRAME_SWEEP_BUDGET} is what narrows it there.
 *
 * **It is also the furthest a snap carries a frame**, for the same reason: a frame further than this
 * from its nearest slot is a different drawing, or a stray piece sharing the row, rather than a frame
 * that slipped. Its drift is still reported, and `sheetStrips` declines the move.
 */
export const FRAME_DRIFT_SEARCH = 8;

/**
 * The Frame alignment control's options, in the order offered — the identifier the pipeline stores,
 * and the label the select shows.
 *
 * Three positions rather than a checkbox, for the reason {@link SYMMETRY_MODE_CHOICES} has three:
 * reading a sheet and rewriting it are different acts, and a single toggle would make finding out
 * and being changed the same button.
 */
export const FRAME_ALIGNMENT_MODE_CHOICES = [
  { value: 'OFF', label: 'OFF (no alignment reading)' },
  { value: 'CHECK', label: 'CHECK (report the drift)' },
  { value: 'SNAP', label: 'SNAP (move frames onto the pitch)' },
] as const;

/**
 * Where the Frame alignment control opens — off, as every pass on this tab that moves artwork opens.
 *
 * A row of sprites is not always an animation, and that is the reason rather than the cost. Four
 * facings in a row sit on a pitch too, and a facing drawn reaching further on one side is *supposed*
 * to sit where it does. Nothing here can tell a frame that drifted during generation from a frame
 * whose subject is simply wider, so the reader is the one who says whether their row was meant to
 * hold still.
 */
export const DEFAULT_FRAME_ALIGNMENT = 'OFF';

/**
 * The drift tolerance's range: how far a frame may sit from its slot and still be left alone, in
 * drawn pixels.
 *
 * **`0` is the strictest position rather than an off position**, as the symmetry and duplicate
 * tolerances' zeros are; the Frame alignment control's own `OFF` is what stops the pass running. At
 * zero every frame that is not exactly on its slot is moved onto it, which is the setting the whole
 * feature is for — a strip that holds still is a strip whose frames all sit at whole multiples of
 * one pitch.
 *
 * The ceiling is one below {@link FRAME_DRIFT_SEARCH}, which is the furthest a snap carries a frame
 * at any tolerance, because a frame further out than that is a different drawing rather than drift.
 * So the top position still moves a frame that sits exactly that far out, where a ceiling equal to
 * the cap would be a position that admits no move at all. The step is 1 because the quantity is a
 * count of drawn pixels and there is nothing between two of them.
 */
export const FRAME_DRIFT_RANGE = { min: 0, max: FRAME_DRIFT_SEARCH - 1, step: 1 } as const;

/**
 * Where the drift tolerance opens — zero, the strictest position.
 *
 * The opposite call from the symmetry pass's confidence floor, and the difference is what the two
 * rewrites cost when they are wrong. A snap that settles a mirrored pair **deletes** whatever
 * distinguished the two halves, so its floor opens high and refuses nearly everything. A move
 * changes no pixel of a frame — it carries the same artwork to a different place — and it is refused
 * outright wherever it would reach a neighbour, so the worst a wrong move does is put a frame one
 * pixel from where the reader wanted it, with the whole thing reversible by one press of Undo.
 *
 * So the opening position is the one that does what the control is named for, and the dial exists
 * for the row that is *meant* to breathe: a two-pixel bob on an idle animation is drift a reader may
 * want kept, and raising this is how they keep it.
 */
export const DEFAULT_FRAME_DRIFT_TOLERANCE = 0;

/**
 * The Anti-aliasing control's options, in the order offered — the identifier the pipeline stores,
 * and the label the select shows.
 *
 * Four positions rather than a checkbox and a scope dial, for the reason
 * {@link SYMMETRY_MODE_CHOICES} has three: the two halves of the pass are different decisions and a
 * reader picks one of them, not a switch and then a qualifier. `INTERIOR` softens the colour
 * boundaries inside a sprite and cannot move a silhouette; `SILHOUETTE` softens the outer edge,
 * which means writing partial transparency; `BOTH` does the two. See `AntiAliasMode` for what the
 * first of those guarantees exactly.
 */
export const ANTI_ALIAS_MODE_CHOICES = [
  { value: 'OFF', label: 'OFF (no anti-aliasing)' },
  { value: 'INTERIOR', label: 'INTERIOR (inside a sprite only)' },
  { value: 'SILHOUETTE', label: 'SILHOUETTE (the outer edge only)' },
  { value: 'BOTH', label: 'BOTH (inside and the outer edge)' },
] as const;

/**
 * Where the Anti-aliasing control opens — off, as every pass on this tab that rewrites artwork opens.
 *
 * This one is the strongest case for it. Every other pass here undoes something a generator did to
 * the sheet; this one *adds* pixels the reader drew nothing of, in a style that is a deliberate
 * choice rather than a correction — a great deal of pixel art is aliased on purpose, and the
 * template this app writes asks a model for exactly that. Softening a contour is also the one edit
 * on this tab that a reader is most likely to want on some sheets and never on others, which is a
 * decision rather than a default.
 */
export const DEFAULT_ANTI_ALIAS = 'OFF';

/**
 * The contrast floor's range: how far two pixels must sit apart to count as a contour worth
 * reconstructing, in the scaled OKLab every colour tolerance on this tab is stated in.
 *
 * **`0` is the loosest position rather than an off position**, which is the opposite of the symmetry
 * and drift tolerances beside it: there, zero is strictest. Here a floor of nothing admits every
 * boundary the sheet holds, including the one-step shading gradations a colour budget leaves behind,
 * and the Anti-aliasing control's own `OFF` is what stops the pass running.
 *
 * The ceiling is 96, which it shares with nothing here by coincidence: it is
 * {@link SYMMETRY_TOLERANCE_RANGE}'s ceiling and a half, and it is where a floor stops separating
 * anything on a quantised sheet — past it the only boundaries left are silhouettes and hard
 * outlines, so the pass would be running on those alone. The step is 1 for the reason every other
 * distance dial's is: the quantity is compared with a distance, not read as a proportion.
 */
export const ANTI_ALIAS_THRESHOLD_RANGE = { min: 0, max: 96, step: 1 } as const;

/**
 * Where the contrast floor opens — see {@link ANTI_ALIAS_THRESHOLD_RANGE} for the units, and
 * `tests/antiAliasCorpusSuite.ts` for what this figure does to all eight reference sheets.
 *
 * Measured on `test_sprites/armour.png`, quantised at the grid the app reads for it, at the dials as
 * they open, keyed on magenta and held to a 64-colour budget. There it refuses two fifths of the
 * sheet's differing neighbouring pairs as a budget's own shading steps, and the test pins that share
 * on all eight sheets.
 */
export const DEFAULT_ANTI_ALIAS_THRESHOLD = 24;

/**
 * The strength's range: what share of each reconstructed coverage is applied, as a percentage.
 *
 * It cannot reach zero, because zero is the Anti-aliasing control's own `OFF` and a dial with two
 * ways to switch a pass off is two things to check when it does nothing. The floor is 10 rather than
 * 1 because a tenth of a coverage that is itself below a half is already under a twentieth of the
 * way between two colours, which on a quantised sheet rounds to the colour the pixel already had.
 * The step is 5 because the quantity is a judgement about how much softening a shape wants, and a
 * reader dragging it is looking at the preview rather than at the number.
 */
export const ANTI_ALIAS_STRENGTH_RANGE = { min: 10, max: 100, step: 5 } as const;

/**
 * Where the strength opens — the full reconstructed coverage.
 *
 * The geometry is an *answer*, not a suggestion: the area the reconstructed boundary cuts off a
 * pixel is what that pixel would have been had the artwork been drawn at a finer scale and
 * area-sampled down. Opening below it would mean shipping a default that is knowingly wrong about
 * the shape, so the dial exists to be turned *down* — which is what pixel-art practice's one
 * standing rule about anti-aliasing asks for, on the sheets where a full fringe reads as noise.
 */
export const DEFAULT_ANTI_ALIAS_STRENGTH = 100;

/**
 * The shortest run's range: the shortest step of a contour the pass will reconstruct, in drawn
 * pixels.
 *
 * The floor is 2 rather than 1 because a run one pixel long reconstructs to no coverage at all —
 * its only pixel centre sits exactly where the reconstructed boundary crosses, so the areas either
 * side of the crossing cancel. `walkEdgeRuns` carries the geometry and why that is the right answer
 * for a 45° staircase. Offering 1 would be offering a position identical to 2.
 *
 * The ceiling is 12, which is the longest run worth excluding: at the pixel scales this tab resolves
 * a sheet to, a step twelve pixels long is most of a sprite's edge, and a floor above it would leave
 * the pass with nothing to do on any sheet.
 */
export const ANTI_ALIAS_RUN_RANGE = { min: 2, max: 12, step: 1 } as const;

/**
 * Where the shortest run opens — the neutral position, where every run the geometry blends is kept.
 *
 * It is the floor of its own range, and that is deliberate rather than an oversight: the dial exists
 * to *remove* work from the pass, so its opening position is the one that removes none. A reader on
 * a small sprite raises it, which leaves the long shallow contours softened and the short steps
 * crisp — the case pixel-art practice warns about, where a fringe on a small shape reads as noise
 * rather than as a slope.
 */
export const DEFAULT_ANTI_ALIAS_RUN = 2;

/**
 * The Blended shades control's options, in the order offered.
 *
 * Two positions and not a checkbox, because neither is the absence of the other: both write a pixel,
 * and what separates them is which colours the sheet is allowed to end up holding.
 */
export const ANTI_ALIAS_PALETTE_CHOICES = [
  { value: 'SNAP', label: 'SNAP (keep to the colour setting)' },
  { value: 'BLEND', label: 'BLEND (write the mixed shade)' },
] as const;

/**
 * Where the Blended shades control opens — keeping to the colours the colour setting allows.
 *
 * It is read only where a colour reduction is in force, and in that state the reader has already
 * said what colours this sheet is made of: a machine's fixed list or channel depth, a budget, or a
 * palette locked off an earlier sheet in the series. A pass that quietly added shades outside any of
 * those would undo the setting that produced them — a Game Boy sheet is four shades because four is the whole point,
 * and a fringe in a fifth is not a Game Boy sheet. `BLEND` is there for the reader who wants the
 * softer contour more than the palette, and who can see both figures in the panel above.
 *
 * What it holds is the set of hues; a softened *silhouette* still writes partial coverage, which the
 * colour count reports as its own entry. See {@link AntiAliasPalette}, which carries that
 * distinction.
 */
export const DEFAULT_ANTI_ALIAS_PALETTE = 'SNAP';

/**
 * The preview magnifications, in the order the control offers them.
 *
 * 1:1 leads because it is the case that decides whether the result is genuine pixel art; the rest
 * are what make an individual pixel inspectable.
 */
export const PREVIEW_ZOOMS = [1, 2, 4, 8] as const;

/**
 * How many steps of a `DifferenceMap` cell stand for one unit of scaled-OKLab distance.
 *
 * The map is one figure per pixel of a result that reaches {@link MAX_IMAGE_PIXELS} at a grid of 1,
 * so it is held as `Uint16Array` rather than as floats — two bytes instead of four, which is
 * thirty-three megabytes instead of sixty-seven on the largest sheet the tab admits.
 *
 * A power of two, so the conversion is exact in both directions, and **this** power of two because
 * it is the smallest that cannot band at the finest rung the scale offers. `heatmapImage` resolves
 * the ramp to 256 levels, and {@link DIFFERENCE_SCALES} opens at a ceiling of 4 — so 4 × 64 is 256
 * stored steps spread across 256 levels, one apiece. At 32 steps to the unit that rung would have
 * half the values it can show and every other level would be unreachable.
 *
 * It also cannot overflow, which matters more than the resolution does: a `Uint16Array` **wraps**
 * rather than clamping, so a distance past 1023.98 would come back small — a dark cell exactly
 * where the sheet was at its worst, which is the one failure a heatmap cannot be read through. No
 * distance can exceed the diagonal of OKLab's own bounding box over the sRGB cube with the alpha
 * axis added — L spans 255 and each chroma axis about 130, which with 255 of coverage comes to a
 * little under **405**. That is two fifths of the range, and `differenceMap.test.ts` re-derives it
 * from the cube rather than restating it.
 */
export const DIFFERENCE_PRECISION = 64;

/**
 * The distances the difference mode offers as the top of its ramp, in the order the control shows
 * them.
 *
 * A ladder rather than a slider, as the zoom and the keying tolerance are, and for a plainer reason
 * than either: the scale is a way of *looking*, so what it wants is a handful of settled rungs a
 * reader can go back and forth between, not a continuum they have to re-find.
 *
 * The rungs are read off the reference sheet (`test_sprites/armour.png`, 1254², grid 6, the
 * standard vote, a budget of 64, no keying, every other dial at its opening position, the mesh
 * 209 × 209), where the per-cell distance runs p50 **0.47**, p75 9.5, p90 52.2, p99 111.4 and
 * peaks at 177 — roughly seven cells in ten near-exact, and a tail that is the sheet's edges.
 * Against that: **4** grades the near-exact seventy per cent and saturates the rest, **32** is the
 * default because it puts the whole of what a dial moves across the ramp, and **128** is the rung a
 * *keyed* sheet needs, where a silhouette cell whose coverage flipped scores past 200 on the alpha
 * axis alone.
 *
 * **What "a dial moves" is measured as**, since the figure is only reproducible if the dial is
 * named: the cleanup passes. They multiply the fill cleanup and nothing else, so both have to be
 * stated — with the fill
 * cleanup at its opening zero, a second pass moves no cell at all. At the top of that slider's
 * range ({@link FILL_CLEANUP_RANGE}, 48) the second pass shifts **802** of the mesh's 43,681 cells,
 * by at most **26.8**. That is the whole of it inside 32, and past the 16 below it.
 *
 * `tests/quantiser-figures-difference-scales.test.ts` re-derives the ladder and that pair from the
 * sheet.
 */
export const DIFFERENCE_SCALES = [4, 8, 16, 32, 64, 128] as const;

/** Where the difference scale opens — see {@link DIFFERENCE_SCALES} for what the rung is worth. */
export const DEFAULT_DIFFERENCE_SCALE = 32;

/**
 * Where the wipe's divider opens, and how far each key press moves it.
 *
 * The middle, because a comparison opens with neither side favoured — and because a divider parked
 * at an edge shows one image and reads as a broken frame rather than as a control waiting to be
 * dragged.
 *
 * The two steps are the ARIA slider pattern's fine and coarse rungs. One per cent is a pixel or two
 * at the widths this frame takes, which is the resolution a reader wants for lining the divider up
 * against a contour; ten is what crosses the frame in ten presses, and is what `Shift` and the page
 * keys reach.
 */
export const DEFAULT_WIPE = 0.5;
export const WIPE_STEP = 0.01;
export const WIPE_STEP_COARSE = 0.1;

/**
 * The tolerances the keying control offers, as the distance `keyDistanceSquared` measures.
 *
 * **A ladder rather than a slider**, and the reason is the pipeline: its cheapest pass is already
 * linear in an image that may be {@link MAX_IMAGE_PIXELS} and three of them are worse, so a range
 * input would recompute the whole transform on every pointer move of a drag. Stepped values reach
 * the same range in one click each, and match what this tab already does twice over — the zoom
 * levels and the grid candidates.
 *
 * `0` is on the ladder because "exact match only" is a real request, and it is the one setting that
 * also switches the fringe pass and the despill off — stated outright in `keyBackground`, because
 * the fringe pass's hue test is scaled from nothing and would otherwise still reach. The values are
 * scaled-OKLab distances, as `keyDistance.ts` measures. Against the recommended magenta they read:
 * **8** takes a field that only re-encoding moved (about 1.4), **16** takes most of one the
 * generator painted at varying purity (its fixtures run 12 to 21), **24** takes the whole of it —
 * shaded and washed to half included — with a margin, **32** is the last rung short of the artwork,
 * and **64** is past where the nearest hues that are *not* the key begin — rose and purple measure
 * 40 and 49 — so it is a rung to reach for once and check the sprite against, not one to sit at.
 * Greys, greens and teals stay out of every rung: {@link KEY_LATITUDE_FLOOR} measures them straight,
 * and mid grey reads 86. What 64 does take is the warm and violet artwork near the key's hue — it
 * leaves `armour.png` 2,481 fewer opaque pixels than the default rung, and `cyborg_black_red.png`,
 * whose armour is dark red, 48,361 fewer.
 * The top rung is also where a black key does its work: OKLab spreads the dark greys apart, so a
 * drifted black field that RGB called near costs more of the scale to reach — see
 * `DEFAULT_KEY_TOLERANCE`.
 */
export const KEY_TOLERANCES = [0, 8, 16, 24, 32, 64] as const;

/**
 * How much further a difference may run before it counts, when it runs the way a key field's own
 * variation runs.
 *
 * The whole of `keyDistance.ts` in one number: a difference lying in the plane that holds black, the
 * key and white — shading and washing out, which is what a returned field actually does — is divided
 * by this before it is measured, and a difference standing off that plane is not. Only a pixel that
 * still carries the key's hue is measured this way; {@link KEY_LATITUDE_FLOOR} says how much of it.
 * The reasoning is in that file.
 *
 * Here rather than there because it is the number the tolerance ladder above is calibrated against,
 * and the two cannot be read apart: raising it would move every rung's meaning without changing a
 * digit of them.
 */
export const KEY_SHADING_LATITUDE = 2;

/**
 * The least of the key's chroma a pixel must carry along the key's own hue, as a fraction of the
 * key's, before {@link KEY_SHADING_LATITUDE} discounts its difference from the key.
 *
 * The plane the latitude runs along is unbounded, and it holds more than the key's variations: every
 * grey, and every colour on the far side of the grey axis. Measured with the whole plane discounted,
 * mid grey sat 43 from the recommended magenta and a mid green 64, so the ladder's top rung took
 * 107,738 of the 140,608 colours in the RGB cube sampled every fifth step, and on the test sheets it
 * left `armour.png` 306,490 opaque pixels of the 518,696 the default rung leaves, `cyborg_healer.png`
 * 182,433 of 480,677 and `three-quarter-view_tiles1.png` 75,898 of 540,022. A grey carries none of
 * the key's chroma and a green carries less than none, so below this floor a pixel is measured
 * straight: both of those now read 86 and more, and the top rung takes 41,917 cube colours.
 *
 * **0.25 because the key's own variations keep more than that, as far as the ladder reaches.** A
 * shade reaches it only at 1/64 of the key's light, `#220022`, and a wash at about 63% white in
 * linear light, `#FFD0FF`. The field fixtures in `keyDistance.test.ts` keep 0.67 to 0.98. So every
 * rung up to the default keys exactly what it keyed before on all eight test sheets and across the
 * cube, and 32 keeps 45 more cube colours and at most 21 more pixels on a test sheet, on
 * `cyborg_monk.png`. **0.35** moves rung 24 by a pixel on `vehicles_and_props.png`, and at 32
 * leaves 193 more of the monk's pixels standing, dusty mauve such as `#B070A0`, which keeps 0.32 of
 * the key's chroma along its hue. **0.1** lets 60,349 more pixels of `cyborg_black_red.png`'s dark
 * red armour go at the top rung. `tests/quantiser-figures-key-latitude.test.ts` pins these figures.
 */
export const KEY_LATITUDE_FLOOR = 0.25;

/**
 * Where the tolerance starts: loose enough that the recommended magenta works on the sheets models
 * actually return, and still clear of every colour that is not the key's own hue.
 *
 * 24 rather than a tighter rung because a field the generator *painted* — the ordinary case, not the
 * bad one — measures up to about 21 once the shading latitude is applied, and the rung below it
 * leaves the deepest of that drift on screen. The nearest artwork colours sit at 40 and above, so
 * this keeps a rung of margin.
 *
 * **`PURE_WHITE` and `PURE_BLACK` get no latitude at all**, so for them this is a plain distance —
 * now the plain OKLab one: a white key reaches greys down to about `#E0E0E0`, while a black key
 * reaches only a few steps up, because OKLab spaces the dark greys as far apart as a reader sees
 * them where RGB crowded them together. A black key that needs to swallow a drifted dark field
 * wants the ladder's top rung, which reaches to about `#212121` — and that asymmetry is the space
 * telling the truth, not the ladder failing: differences near black are visible in a way the same
 * byte distance near white is not. Those two keys share their colour with real artwork whatever
 * the metric, so the tab's guidance — raise it until the field goes, stop before the sprite does —
 * is where the stopping point is judged; `keyDistance.ts` says why they are held to the straight
 * measurement.
 */
export const DEFAULT_KEY_TOLERANCE = 24;

/**
 * The coverage thresholds the edge-hardening control offers, as percentages of a pixel.
 *
 * **A ladder rather than a slider**, for the reason {@link KEY_TOLERANCES} is one: this pipeline's
 * cheapest pass is already linear in an image that may be {@link MAX_IMAGE_PIXELS}, so a range input
 * would recompute the whole transform on each pointer move of a drag.
 *
 * `0` is on the ladder because it is the off position, and it is the position the tab opens at — see
 * {@link DEFAULT_SILHOUETTE_THRESHOLD}. The rest are read as “a pixel this covered is artwork”: at
 * **10** almost every soft pixel is kept and made solid, so the silhouette grows by whatever fringe it
 * arrived with; **25** keeps the fringe that is mostly artwork; **50** is the standard answer, the
 * position at which a pixel goes whichever way it was already mostly drawn; **75** and **90** clear
 * progressively more of the fringe, so the silhouette tightens back towards the pixels that were
 * nearly solid to begin with.
 *
 * Deliberately not stated as a scaled-OKLab distance, which is what every *colour* tolerance on this
 * tab is stated in. Those answer “how far apart are these two colours”; this is a *coverage*, which
 * is a share of one pixel — and a share is what a reader compares against the fringe they can see
 * rather than against the ladder’s other rungs. Each dial here is stated in the unit of the quantity
 * it measures, so a colour distance is only one of several: a displacement such as
 * `FRAME_DRIFT_RANGE` is counted in drawn pixels, and a count such as `CLEANUP_PASSES_RANGE` in
 * passes.
 */
export const SILHOUETTE_THRESHOLDS = [0, 10, 25, 50, 75, 90] as const;

/**
 * Where the edge hardening starts: off.
 *
 * **Opt-in, on the same ground `keyingEnabled` is.** The pass deletes pixels — every partly covered
 * pixel below the threshold is cleared outright — and a sheet whose soft outline is the finished
 * result is a legitimate sheet rather than a fault waiting to be repaired. A reader who dropped in a
 * hand-drawn PNG with an anti-aliased silhouette has not asked for it to be hardened, and nothing
 * about the sheet says whether they want it.
 *
 * It is also the position at which the pass costs a linear read of the alpha channel and no copy at
 * all, which is what the reader who never touches this control should pay.
 */
export const DEFAULT_SILHOUETTE_THRESHOLD = 0;

/**
 * The alpha below which a pixel is absent to every pass that judges a pixel by its colour — that
 * votes on it, averages it, ranks it, snaps to it or names it — exactly as the keyed field is.
 *
 * **Below it, a pixel's colour is not a colour.** A browser holds a decoded image premultiplied, at
 * eight bits a channel, so a pixel at alpha `a` comes back from `getImageData` with each channel
 * rounded to a step of `255 / a`. At an alpha of 1 a channel can be off by 127, and at 8 by 16 —
 * so a pass that judged such a pixel by its lightness, or copied its RGB onto an opaque neighbour,
 * was reading rounding noise. At this floor the worst error is 5, a sixth of {@link LINE_LUMA_GAP}.
 *
 * **The figure is the first rung of {@link SILHOUETTE_THRESHOLDS} past its off position**: 10% of a
 * pixel, the lowest alpha the edge hardening keeps at its most permissive. A pixel under it is one
 * the tab's own hardening already calls fringe rather than artwork, so the passes that run while
 * the hardening is off agree with what it would say were it on.
 *
 * **At or above the floor a pixel takes part, in proportion to its coverage.** Where a pass averages
 * colour, it averages premultiplied and divides the coverage back out, so a faint pixel tints a cell
 * only as much as it shows; where a pass shares out a cell, a pixel's share is its alpha rather than
 * one vote. `tests/coverage-floor.test.ts` holds the figure to the ladder and to the error bound.
 *
 * **Where it applies.** The three readings (`alignToGrid`, `inkWeightedCells`, `kCentroidCells`),
 * `outlineExpansion` and `outlinePolarity`, `mergeColors`, `despeckle`, the anti-aliasing snap, and
 * the palette readers through `flattenOpacity` and `paletteEntriesFrom`. A pass asking only whether
 * a pixel has any coverage at all — segmentation, symmetry, keying's own count — still tests for
 * zero, because that is a question about the silhouette rather than about colour, and
 * `clearTraceAlpha` has already emptied the haze a sheet arrived with. So does the budget palette's
 * histogram: a faint colour stays a candidate there so that `applyPalette` can give a faint pixel an
 * entry at its own coverage, where leaving it out would draw it with an opaque one.
 */
export const COVERAGE_FLOOR = 26;

/**
 * How much further than {@link KEY_TOLERANCES} the one-pixel fringe pass reaches.
 *
 * A pixel on an anti-aliased edge is a blend of the key colour and the artwork beside it, so it sits
 * *outside* any tolerance tight enough to be safe — which is why removing the field exactly leaves a
 * halo. Reaching three times as far is what puts those blends inside it.
 *
 * It is safe to be this loose only because the fringe pass is restricted to pixels that touch the
 * keyed field. The same threshold applied everywhere would swallow a genuinely magenta-ish sprite
 * colour; applied at the boundary alone it only ever reaches pixels that are blends by construction.
 *
 * **The factor alone was never a bound, which is what {@link FRINGE_TOLERANCE_CEILING} is for** — and
 * the ceiling, not this, is what decides how far the *radius half* of the pass reaches. It is only
 * half: `carriesKeyTint` is the other, and on a sheet whose subject is dark it is the one doing the
 * work.
 */
export const FRINGE_TOLERANCE_FACTOR = 3;

/**
 * The furthest the *radius half* of the fringe pass reaches, however high the tolerance goes.
 *
 * Half, because a radius answers only half the question — see `carriesKeyTint`, which is the other
 * half and the one that clears a halo against a dark subject. This bound is still exactly right for
 * the half it governs, and the derivation below still holds; what it never was is the bound on the
 * pass.
 *
 * A factor with nothing above it is not a threshold, it is a ramp off the end of the scale: at the
 * ladder's top rung the product is 192, which against a magenta key reaches past every colour the
 * sprite could be made of — rose and purple sit at 40. So the loosest settings on the ladder eroded
 * a pixel of *everything* that touched the field — the sprite's whole contour, whatever colour it
 * was — while the panel described a one-pixel edge clean-up. Nothing failed; the sheet simply came
 * back a pixel thinner on every silhouette, which is indistinguishable from the artwork having been
 * drawn that way.
 *
 * 32 is fixed by the two things it has to sit between, and it is the second of them that is
 * load-bearing. Measured across every art colour it could be blending with, a pixel three-quarters
 * key sits **at most 21** from it, so a ceiling above that admits every one at that share. And the
 * nearest colours to the recommended magenta that are *not* its own hue are rose and purple at
 * **40**, so a ceiling below that reaches no unblended artwork. 32 is between them.
 *
 * **What that derivation does not cover is the blends nearer half, and it cannot.** How far a blend
 * sits from the key is decided mostly by how far its *partner* sits, so the share where a blend
 * escapes depends entirely on what it is a blend of: half the key into a mid grey measures 19 and is
 * taken, while half into near-black measures 37 and a quarter measures 57 — both past the 40 where
 * unblended artwork begins. No value of this constant separates those from the sprite, which is why
 * a second test exists rather than a looser number here.
 *
 * Above the rung where this binds, the field's own radius has overtaken it and the radius half has
 * nothing left to add — every pixel *it* could reach, pass 1 has already marked. The hue test carries
 * the pass from there.
 */
export const FRINGE_TOLERANCE_CEILING = 32;

/**
 * The least of the key's own chroma a fringe pixel must carry, as a fraction of the key's, before
 * the fringe pass will take it.
 *
 * {@link FRINGE_TOLERANCE_CEILING} above is a radius, and a radius is the wrong instrument for a
 * blend — `carriesKeyTint` says why at length. This is one of the two thresholds on the other test,
 * and on the sheet that prompted it that test is the half doing the work. At the recommended magenta
 * and the default tolerance the pass has **11030 candidates** — the drawn pixels touching the keyed
 * field — and **97.1% of them are still visibly magenta**. The radius takes 1997, which is 18.1%:
 * the rest are blends of the key with near-black armour, which the radius places between 32 and 98
 * away, out among the artwork. With the hue test beside it the pass takes 10529, which is 95.5%.
 *
 * **0.1 rather than a firmer figure, because the reachable set is halo by construction.** Only a
 * pixel 4-adjacent to the keyed field is ever asked, and 97.1% of that set is contaminated on this
 * sheet, so the cost of the floor being loose is bounded by the 2.9% that is not — 70 pixels here,
 * one deep, on a silhouette the pass is entitled to clean. Raising it to 0.15 cuts that to 1 and
 * leaves 389 of the halo standing instead of 251; 0.2 leaves 836 and 0.25 leaves 1542, which is the
 * fringe the report was about. Dropping to 0.05 leaves no more halo and reaches 120 rather than 70.
 *
 * The floor is not zero because zero is every grey in the sheet: a pixel carrying none of the key's
 * chroma is not a blend of it. It is also what makes {@link KEY_TINT_OFF_HUE}'s ratio well defined.
 */
export const KEY_TINT_SHARE = 0.1;

/**
 * How many pixels in from the keyed field `despillKey` takes the key's hue back out of a drawn pixel.
 *
 * The fringe pass deletes the one pixel of blend touching the field, and the tint runs further in
 * than that. Measured on the reference sheet keyed on the recommended magenta at
 * {@link DEFAULT_KEY_TOLERANCE}, `carriesKeyTint` reports **23.2%** of the drawn pixels one pixel in
 * from the transparent field (2,465 of 10,640), **8.4%** two in, **1.9%** three in and **0.2%**
 * four in, against about 0.01% from five in onward — so four rings of spill, not three, and on
 * several other sheets five. With the despill at 5 none of the reference sheet's five rings carries
 * the tint, and at a grid of 6 the key-tinted pixels on the outermost ring of the result fall to none
 * from 40 with no reduction and from 18 under a 64-colour budget. The terrain sheet,
 * `three-quarter-view_tiles1.png`, is the widest case: 365 of the 2,361 pixels on its result's
 * outermost ring were key-tinted under that budget, and none are.
 *
 * **5 because the guard needs the ring past the band to hold artwork and no spill.** A sheet's
 * interior rate — the mean of rings 6 to 10, which no sheet's spill reaches — is what its own
 * artwork carries, and at 5 every sheet's band ends at or under it but one: `armour.png` 0 against
 * 0.01%, `cyborg_black_red.png` 0.04% against 0.15%, `character_space_marine_blue.png` 0.63% against
 * 1.11%, `cyborg_monk.png` 0.51% against 0.52%, `cyborg_healer.png` 2.85% against 3.59%, the terrain
 * sheet none against none and `ui_elements1.png` 0.02% against 0.07%, while
 * `vehicles_and_props.png` ends at 0.39% against 0.35%. At 4 the guard reads ring 5, which still
 * holds spill on six of the eight — 0.96% against 0.35% on the vehicles — and protects what it
 * touches; at 3 it reads ring 4, which holds spill on seven. `tests/despill-corpus.test.ts` pins
 * every figure in this docblock.
 *
 * The guard in `despillKey` is what the band is paired with: a tint that runs past the band is read
 * as artwork, and the pixels joined to it on the way out are left alone. So a region painted in the
 * key's hue keeps its colour where it reaches {@link DESPILL_DEPTH} + 2 pixels in from the field —
 * the fringe pass takes its outermost pixel, and the guard needs one past the band — which a stripe
 * with the field on both sides reaches at thirteen pixels across. A narrower one loses the key's hue
 * throughout. That is the price of the depth, and it falls on the colours `KEY_TINT_OFF_HUE` names,
 * which the prompt already steers a palette away from; the ladder's `exact` rung runs neither pass.
 */
export const DESPILL_DEPTH = 5;

/**
 * How far off the key's hue a fringe pixel may sit and still count as a blend of it — as a fraction
 * of the chroma the pixel carries *along* the key's hue, which makes it the tangent of an angle.
 *
 * {@link KEY_TINT_SHARE} says how much of the key is in the pixel; this says how straight. Mixing the
 * key with something achromatic scales its chroma and turns it nowhere, so a blend against grey,
 * black or white — which is what an anti-aliased silhouette on a dark sheet is made of — measures
 * near zero at every depth. A colour of its own turns it a long way: the reference sheet's armour red
 * projects 0.56 of its chroma onto magenta's axis and 0.83 off it, which is an angle of 0.98, and
 * `#FF0000` itself is 1.06.
 *
 * **It is a ratio to the pixel's own on-axis chroma and not to the key's, and that is the whole
 * point of the shape.** Measured against the key's chroma the threshold is one *length*, so it
 * constrains a saturated pixel tightly and a faint one barely at all — at the bottom of the share
 * range it admits a cone over 60° wide, which takes in every desaturated violet, periwinkle and dusty
 * pink. Those are not hypothetical: eight entries of the NES palette this app ships, two of PICO-8's
 * and one of the C64's fall inside it, so a sprite outlined in `#F8A4C0` lost a ring of silhouette to
 * a pass that is supposed to remove halo. As a ratio the cone is one angle at every chroma, and all
 * but the three colours that sit on magenta's hue *exactly* fall back outside it.
 *
 * 0.35 is where the knee is. Measured over the pass's own candidates the hue angle runs 0.081 at the
 * median and 0.234 at the ninetieth percentile, so this clears the fringe's whole spread with room
 * and still sits a third of the way to the armour red. Tightening it to 0.3 leaves 416 of the halo
 * standing instead of 251 and buys nothing back; loosening it to 0.4 leaves 134 but starts admitting
 * `#D8B8F8`, and 0.5 leaves 28 and admits PICO-8's dark purple.
 *
 * **Three colours are admitted at any usable setting, and no colour test can refuse them.**
 * `#F8B8F8`, `#F8D8F8` and `#A057A3` lie on magenta's hue axis at reduced chroma, which is precisely
 * what the key mixed with white *is* — they are the same colour, so a sprite painted in them cannot
 * be told from a halo. The escape is the ladder's `exact` rung, which runs no fringe pass and no
 * despill. (`#A057A3` is inside the radius as well, so it was never the hue test's to refuse.)
 */
export const KEY_TINT_OFF_HUE = 0.35;

/**
 * The largest image the tab will accept, in pixels.
 *
 * Most passes in the pipeline are linear in this number, so it is what bounds the bulk of the work
 * one job asks for. **It is not the only bound**, and reading it as one is how a cost gets missed:
 * three passes are quadratic in a sprite count {@link SCATTERED_SPRITE_CEILING} caps instead, and
 * `duplicateSprites` records what those come to at that ceiling. The honest response to a
 * 40000 × 40000 PNG is still to decline it with a message rather than appear to hang — the same
 * reasoning that bounds the anatomy multiplier.
 *
 * The pipeline runs in a worker now, so exceeding this no longer freezes the page — but the limit is
 * not therefore redundant. A sheet this size still costs a second of real work per settings change
 * and holds two copies of itself in memory, and neither of those improves by being invisible.
 */
export const MAX_IMAGE_PIXELS = MAX_IMAGE_EDGE * MAX_IMAGE_EDGE;

/**
 * The most pixels the whole mirror-axis sweep may visit on one sheet, across every sprite on it.
 *
 * {@link SYMMETRY_AXIS_SEARCH} bounds how far the search *wanders*; this bounds what the wandering
 * costs. The two
 * are not the same bound, and only the first of them was there at first: the sweep is `4 × reach + 1`
 * passes over each sprite, so a sheet whose subjects are large pays thirty-three passes over most of
 * the result, and pays them again on every dial the reader moves anywhere on the tab. One sprite
 * 2048 drawn pixels square is enough to turn a keystroke into seconds of work.
 *
 * **One pass over the largest sheet this tab admits**, which is what {@link MAX_IMAGE_PIXELS} is —
 * so the whole symmetry reading costs, at worst, what a single linear pass of the pipeline beside it
 * costs, and a sheet cannot be shaped in a way that makes it cost more. `symmetryAxis` divides this
 * by the sprites' combined area to arrive at a reach they all share.
 *
 * **It is filed here rather than beside the reach it bounds** only because it is stated in terms of
 * the ceiling above it, and a `const` cannot name one declared further down the file.
 *
 * **It narrows only the sheets the reach was never going to help.** The reach is eight drawn pixels
 * whatever the sprite, so it is a real correction on a subject 32 across and four tenths of one per
 * cent on one 2048 across — where an appendage would have to run a thousand pixels past the
 * silhouette's mirror before the search could reach its axis.
 *
 * **The quantity divided out is the sprites' combined bounding-box area**, which is what
 * `affordableReach` sums and is not the same as the sheet's drawn pixels: the reference sheet's
 * fifteen boxes total **17,851** where the opaque pixels inside them number 14,589, eighteen per cent
 * fewer. Both are in the coordinates of the reduced result the pass reads rather than the source
 * sheet's. So the budget affords 939 sweeps against the 33 the full reach costs — 28 times over,
 * which is why **this** bound narrows that sheet by nothing, and the quarter-width cap in `bestAxis`
 * is what actually narrows ten of its fifteen. A figure of “18,073 drawn pixels” stood here and
 * reproduced under none of fifteen readings of the conditions its neighbour states (issue #237);
 * `tests/quantiser-figures-symmetry-pass.test.ts` now re-derives the area from the segmentation and
 * the reach from `affordableReach` itself.
 */
export const SYMMETRY_SWEEP_BUDGET = MAX_IMAGE_PIXELS;

/**
 * The most coverage-mask words the whole frame registration may touch on one sheet, across every
 * frame on it.
 *
 * {@link FRAME_DRIFT_SEARCH} bounds how far the registration *wanders*; this bounds what the
 * wandering costs, and it is the bound {@link SYMMETRY_SWEEP_BUDGET} is to the mirror sweep. The
 * sweep is `(2 × reach + 1)²` candidates, each comparing every word of the frame's mask, so a sheet
 * of large frames pays 289 passes over each of them at the full reach. `registrationWords` states
 * what one frame touches, and `affordableDriftReach` takes the widest reach whose total across the
 * sheet stays within this.
 *
 * Before this bound existed, and before the masks were packed, a 4096 × 1100 sheet of four painted
 * frames (discs 1000 × 1001 with 785,348 opaque pixels each) cost up to 289 image reads per opaque
 * reference pixel, 226,965,572 per frame. It is now read at a reach of five and touches at most
 * 4,228,224 words per frame: a ratio of about 54 to 1, before counting that one word compares 32
 * pixels (issue #470).
 *
 * **One word per pixel of the largest sheet this tab admits**, which is what {@link MAX_IMAGE_PIXELS}
 * is. A word is thirty-two pixels of one row, compared against the frame's in one AND and one bit
 * count, so the whole registration touches at most as many words as that sheet has pixels, however
 * the frames on it are shaped.
 *
 * **It narrows only frames the reach was never going to help much.** The reach is eight drawn pixels
 * whatever the frame, so the sheets it narrows hold frames hundreds of pixels across, where a pose
 * that displaced the box by eight is a fraction of a per cent of the drawing. None of the eight
 * sheets in `test_sprites/` is narrowed at all, even keyed and read at a grid of 1, where its frames
 * are largest. `tests/quantiser-figures-frame-registration.test.ts` re-derives every figure in
 * this docblock.
 */
export const FRAME_SWEEP_BUDGET = MAX_IMAGE_PIXELS;

/**
 * How long the grid and tolerance controls settle before the transform is asked for.
 *
 * Not a throttle on a stream of events — a **filter on states nobody chose**. The grid box is typed
 * into, so reaching 16 means passing through 1, and 1 is the most expensive scale the pipeline has:
 * every pixel becomes a cell of its own and nothing is downscaled before the palette step. Holding
 * the spinner arrow repeats at roughly thirty a second, so without this every intermediate value is a
 * full transform of a sheet that may be 16.8 million pixels.
 *
 * Long enough to span ordinary typing between two digits, short enough that a single deliberate click
 * on a candidate scale still feels immediate.
 */
export const QUANTISE_DEBOUNCE_MS = 250;

/**
 * The order the tab's controls are meant to be used in, as the guide panel lists them.
 *
 * Here rather than inline in the component for the reason every other block of user-facing copy in
 * this app is: it is content, it ships in the bundle, and it is read by strangers. It is also the one
 * place the tab says what to *do* rather than what it is — see `QuantiseGuide`.
 */
export const QUANTISE_STEPS = [
  {
    title: 'Bring the sheet in',
    detail:
      'drop it anywhere on this tab, paste it from the clipboard, or choose a file. It never leaves the tab.',
  },
  {
    title: 'Check the scale in the sheet',
    detail:
      'the pixel grid is read from the image itself — exactly where the art is crisp, and as an estimate to click where resampling has softened it. Overrule it if the preview disagrees, and type it yourself if no reading found one.',
  },
  {
    title: 'Key the background, if it has one',
    detail:
      'raise the tolerance until the field goes and stop before the sprite does. The colour comes from the studio.',
  },
  {
    title: 'Compare, then download',
    detail:
      'the two previews stay on the same part of the sheet at the same magnification. Judge an edge at 4× or 8×, lay the two over one another and drag the divider to see the same pixels before and after, and switch to the difference map when a dial’s effect is too small to see.',
  },
  {
    title: 'Lock the palette, if this sheet is one of a series',
    detail:
      'the colours of a sheet you are happy with can be held and applied to the sheets that follow, so a character’s armour is the same green on the walk sheet and the run sheet. Drop the next sheet in afterwards — the lock survives it, which is the whole point of it.',
  },
] as const;

/**
 * What the panel says when no reading found a scale, or none could be taken.
 *
 * Here rather than inline in `GridControls` for the reason {@link QUANTISE_STEPS} is: it is content,
 * it ships in the bundle, and it is read by strangers. One paragraph inline is a component with some
 * copy in it, and a choice between paragraphs is a component deciding what the app says.
 *
 * A record of two, because the other paragraph the panel can show is {@link estimatedScaleGuidance}
 * — the same choice, made against a reading that answered rather than against silence. `failed` is
 * the paragraph for a survey that threw on this sheet: no reading answered, but for want of a look
 * rather than for want of a scale.
 *
 * It names no scale, since there is none to name; the estimated paragraph names none either, for
 * the reason given there.
 */
export const QUANTISE_SCALE_GUIDANCE = {
  /** Nothing was read at all — the sheet is smooth, with no regular spacing left in it to measure. */
  none: 'Nothing in this image changes on a regular grid, its edges do not soften at a regular spacing, its texture repeats at no pitch from one part of the sheet to the next, and such boundaries as it has keep to no one typical spacing either — so none of the four readings of the sheet found a scale. Type the scale the art was meant to be drawn at: a 16 × 16 sprite handed back on a 128 × 128 canvas is a grid of 8. A grid of 1 keeps the size and reduces the palette only. The grid does not have to start at the image’s corner — where it sits on the art is measured from the image whenever a scale is applied.',
  /** The survey threw on this sheet, which leaves the worker holding it, so a typed scale still runs. */
  failed:
    'The sheet could not be measured, so neither its scale nor its colour count is known. You can still quantise it: type the scale the art was meant to be drawn at, and a 16 × 16 sprite handed back on a 128 × 128 canvas is a grid of 8. A grid of 1 keeps the size and reduces the palette only.',
} as const;

/**
 * What each of the three estimates found, in the words the surfaces beside the number use.
 *
 * **One record rather than a sentence written at each surface**, because the number is described in
 * four places — the badge, the panel’s own paragraph, the empty result pane and the live region —
 * and every one of them used to say “from the spacing of this sheet’s edges” whichever reading had
 * answered. (The candidate button beside them says only “estimated”, and has never had room for
 * more.) That describes `EDGE_PERIOD` alone, and it is the reading that answers on
 * none of the eight sheets in `test_sprites/`, so on real generator output the number was credited
 * to the one reading that did not produce it. The wording follows the reading now, and it follows it
 * from here so that four surfaces cannot drift apart again.
 *
 * `source` is the clause naming where the number came from, written to sit after “estimated”.
 * `evidence` is the sentence the panel’s paragraph carries, which says what the sheet does hold
 * given that nothing in it changes on a regular grid.
 */
export const ESTIMATED_SCALE_READING: Record<EstimatedMeasurement, { source: string; evidence: string }> = {
  EDGE_PERIOD: {
    source: 'from the spacing of its softened edges',
    evidence:
      'Its edges do keep to one typical spacing, though — exactly, or drifting a pixel about it — and that spacing is the scale offered above.',
  },
  REPEAT_DISTANCE: {
    source: 'from the distance its detail repeats over',
    evidence:
      'Its detail does repeat over one distance across the sheet, though, wherever each block happens to start — and the scale offered above is that distance, or the whole pixel below it where the distance falls between two.',
  },
  BOUNDARY_SPACING: {
    source: 'from the gaps between the boundaries it still shows',
    evidence:
      'The boundaries it still shows do keep to one typical gap, though, give or take a pixel of drift — and the scale offered above is that gap, or the whole pixel below it where the gap falls between two.',
  },
};

/**
 * The panel’s paragraph for a sheet whose scale was estimated and left unapplied.
 *
 * A function rather than a second entry in {@link QUANTISE_SCALE_GUIDANCE}, for the reason
 * `targetCeilingAdvice` is one: the middle sentence is the reading’s own, and copy with a value
 * substituted into it is still copy, so the place to read it whole is here beside the rest.
 *
 * It names no number, as the `none` paragraph beside it names none: the badge above and the button
 * next to it both state the scale already, and a third copy of it in prose is one more place for the
 * three to disagree.
 */
export function estimatedScaleGuidance(measurement: EstimatedMeasurement): string {
  return `Nothing in this image changes on a regular grid, which is what smooth artwork downscaled to sprite size looks like — the thing the prompt asks against and models deliver anyway. ${ESTIMATED_SCALE_READING[measurement].evidence} It is an estimate rather than a measurement, so it has not been applied: click it, then judge an edge at 4× or 8× before downloading, and type a different number if the preview disagrees.`;
}

/**
 * What the result pane says when it has no result to show, keyed to the reason it has none.
 *
 * Four reasons, not two, and they call for four different things from the reader — which is the
 * whole reason this is a set rather than the one line it began as. A pane that tells someone to type
 * a number the grid panel is already offering them, or to type one they have just typed, reads as a
 * working feature having failed. The fourth is {@link estimatedScalePlaceholder} rather than an
 * entry here, because it names the reading that produced the number.
 *
 * **None of them may say where anything is.** The pane and the grid panel are stacked on a
 * narrow page and side by side on a wide one, so a caption reading "the box above" is wrong in one of
 * the two layouts whichever word it picks. They name the control instead.
 *
 * Beside {@link QUANTISE_SCALE_GUIDANCE} rather than inside it: that is the *panel's* prose, several
 * sentences of instruction, and this is a caption on an empty frame. They are answering the same
 * question at different lengths, and each says only what its own surface has room for.
 */
export const QUANTISE_RESULT_PLACEHOLDER = {
  /** The worker is still reading the sheet, before any setting could apply. */
  reading: 'Reading the sheet and working out the scale it was drawn at…',
  /** No reading found a scale, so there is nothing to align to until one is typed. */
  none: 'No pixel scale was measured in this image, so there is nothing to align it to yet. Type one into the Pixel grid box.',
  /**
   * A scale **is** in force and still produced nothing, which only a failure explains.
   *
   * Reachable two ways — the transform threw, or the worker died — and both put a message at the head
   * of the controls saying which. So this points at that rather than repeating it, and above all does
   * not fall back to "type a scale", which is what the reader has already done.
   */
  failed:
    'This sheet could not be quantised at the scale in force. The message at the head of the controls says why.',
} as const;

/**
 * The empty result pane’s caption for a scale that was estimated and deliberately not applied.
 *
 * Out of {@link QUANTISE_RESULT_PLACEHOLDER} and into a function for the reason
 * {@link estimatedScaleGuidance} is one: it names the reading that answered, which is a value rather
 * than a constant. It keeps the record’s own rule about place — it names the Pixel grid control
 * instead of saying where it is, because the pane and the grid panel are stacked on a narrow page
 * and side by side on a wide one.
 */
export function estimatedScalePlaceholder(measurement: EstimatedMeasurement): string {
  return `The scale in this sheet was estimated ${ESTIMATED_SCALE_READING[measurement].source} rather than measured outright, so it has not been applied. Click it to align the sheet to it, or type a different one into the Pixel grid box.`;
}

/**
 * The live region’s sentence for the same state, which is what a screen-reader user gets in place
 * of the badge, the button and the paragraph a sighted reader is being shown.
 *
 * It states the number, where the two above deliberately do not: nothing else in this state reaches
 * the region, so leaving the scale out would announce that something had been found without saying
 * what.
 */
export function estimatedScaleStatus(grid: PixelGrid, measurement: EstimatedMeasurement): string {
  return `Estimated this sheet’s pixel scale as ${String(grid)} ${ESTIMATED_SCALE_READING[measurement].source}. It has not been applied — choose it, or type a scale, to quantise the sheet.`;
}

/**
 * How the colour merge comes back under a stated palette, said in its card and in both reasons it
 * gives for being withdrawn — one origin for one fact, so the three cannot drift apart.
 */
const MERGE_RUNS_UNDER_DITHER = 'It runs again under a dither, which applies the palette last.';

/** Guidance shown against the quantiser's controls, keyed to the control it explains. */
export const QUANTISE_TOOLTIPS = {
  grid:
    'How many image pixels wide one drawn pixel is. Art drawn at 8 only changes colour every 8 pixels, so that is the scale reported.\n\n' +
    'Where resampling has softened those changes away, a scale is estimated instead and offered for you to click rather than applied. Type one yourself when no reading found a scale, or when the reported one disagrees with the preview.\n\n' +
    'Art inset from the image’s corner needs no cropping: where the grid sits on the art is measured separately whenever a scale is applied. A grid of `1` leaves the size alone and only reduces the palette.',
  previewMode:
    'Which of five ways the result is shown. It changes only what this panel draws; the result, the download and everything stored are the same in all five.\n\n' +
    '- Side by side shows the two frames on the same part of the sheet at the same magnification.\n' +
    '- Wipe lays them over one another under a divider you can drag, so you see the same screen pixels before and after.\n' +
    '- Difference maps what the reduction cost, one mark per drawn pixel: dark where it is faithful, green then gold as it drifts, red where it lost what it replaced.\n' +
    '- Sprites draws a dashed box around each separate piece of artwork found on the keyed sheet.\n' +
    '- Onion skin lays every frame of each row over the first, so a frame that wandered shows as a ghost.',
  differenceScale:
    'How large a difference must be to reach the top of the heatmap’s ramp, measured the way every colour tolerance on this tab is. It changes only the heatmap.\n\n' +
    'Lower rungs grade the small differences most of a sheet is made of, and paint anything coarser in red. Higher rungs flatten those to dark and keep the ramp for edges, and for keyed silhouettes where transparency landed differently from the artwork.\n\n' +
    'The scale is fixed rather than fitted to each sheet, so you can compare the map before and after you move a dial.',
  wipe:
    'Drag this to move the divider between the sheet as it arrived, on its left, and the quantised sheet, on its right. Both are drawn at the same magnification on the same part of the sheet, so the pixels either side of the divider are the same pixels before and after, and a change of a single shade is easy to find.\n\n' +
    'Once it has focus, the arrow keys move it too. Dragging anywhere else in the frame pans both images together.',
  // Where panning is named. The grab cursor only appears once a pointer is already over the image,
  // so it teaches nobody on a touchscreen, and nobody working from the keyboard. The middle sentence
  // is the other thing nothing on screen says: the panes are linked, and moving one moves both.
  zoom:
    'How many screen pixels one image pixel is drawn as. Magnifying never resamples: one pixel becomes a square of them. Both previews stay on the same part of the sheet, so moving one moves the other.\n\n' +
    'When a preview is larger than its frame, drag it with the left mouse button or a finger, or give it focus with Tab and use the arrow keys.',
  keying:
    'Replaces the background key with transparency, so you can import the sheet without a colour field behind it. The key colour comes from the studio, where the prompt stated it.\n\n' +
    'Above exact, a pixel touching the field goes with it only if it sits near the key or carries the key’s hue, which clears the halo around each sprite. A black or white key has no hue, so nearness alone decides, and a high tolerance reaches into a dark or pale contour. That is why magenta is the recommended key.\n\n' +
    `The ${String(DESPILL_DEPTH)} pixels inside that edge stay, and lose only the key’s hue, keeping their lightness, which clears most of the tint inside the halo. Where the key’s hue runs deeper into a sprite than that, as artwork painted in it does, it keeps its colour.`,
  keyTolerance:
    'How far a pixel may sit from the key colour and still count as background. A returned sheet is almost never the exact colour asked for, so exact usually keys nothing.\n\n' +
    'A key with a colour of its own, such as magenta, discounts its own shading: the key shaded darker or washed paler counts as nearer than a different colour, so the field goes without the sprite. A white or black key is measured straight and needs a closer eye.\n\n' +
    'Raise it until the field goes, and stop before the sprite does. If your artwork is a pale version of the key colour, exact leaves it alone.',
  silhouetteThreshold:
    'How much of a pixel must be covered for it to count as artwork. It clears every partly transparent pixel below the setting and makes every one above it solid, so a soft outline comes back as a hard edge one pixel wide.\n\n' +
    'It is for a sheet that arrives at its own pixel scale, which keeps whatever soft outline it was drawn with. A low setting keeps most of the fringe and grows the silhouette; a high one tightens it; `50%` sends each pixel whichever way it was mostly drawn.\n\n' +
    'Only transparency is read, so colours inside a sprite are untouched. Off leaves the sheet as it arrived, for a sheet whose soft outline is the finished artwork.',
  vote:
    'How each patch of the sheet is read down to its one pixel. It changes only the quantised result, and under all three a patch comes back transparent only when most of it is.\n\n' +
    '- `DOMINANT` takes the most common colour in the patch’s artwork and never invents one, so it is the standard choice. With a colour reduction in force, it keeps a near-black outline or bright trim even as a minority.\n' +
    '- `INK_WEIGHTED` darkens each patch toward the line crossing it: the strongest choice where contours break up, at the cost of blending colours the image never contained.\n' +
    '- `K_CENTROID` averages only the patch’s dominant colour cluster, which keeps hue smooth but lets a thin line lose its patch.\n\n' +
    'A dither switches off the outline rescue of `DOMINANT`, because it holds the colour reduction back to the end.',
  outlineExpansion:
    'How far a drawn line is thickened before the sheet is read down to pixels. A contour one pixel wide is a minority in the patch it crosses, so outlines come back broken. This grows dark ink on light art and bright trim on dark art, so a line keeps enough of its patch to survive.\n\n' +
    'It applies whichever reading the Downscale control has in force. It leaves transparency alone and adds no colour the sheet did not already contain.\n\n' +
    'Off leaves the sheet as it arrived. Raise it when contours come back dashed (`1` is enough on a typical sheet), and back off when fine detail starts to close up.',
  lineStrength:
    'How hard the ink-weighted reading pulls a patch toward the line crossing it. At `1×` a line darkens its patch only by the share it holds; higher settings give more defined contours and thicker-looking darks.\n\n' +
    'It appears only while Downscale is set to `INK_WEIGHTED`. Slide it up when outlines look faint, and back when dark areas swallow detail.',
  trimStrength:
    'How hard the ink-weighted reading pulls a patch toward a bright trim crossing it: the highlight counterpart of line strength, for gold edging and rim light. Where a dark line and a trim cross one patch, the line takes it.\n\n' +
    '`0` leaves highlights to the plain blend, the safer start, because generators often bloom highlights outward. Shown only with `INK_WEIGHTED` chosen; slide it up when bright edging fades out of the result.',
  inkThreshold:
    'How dark a pixel must be before the ink-weighted reading counts it as line ink. The default is the darkest quarter of the tonal range, shared with the line rescue of `DOMINANT`.\n\n' +
    'Lower it to pull only toward truly black strokes; raise it when the artwork outlines in dark colours rather than black. Shading is protected separately, but once the sheet’s own shadows qualify, watch the preview. This control is shown only for `INK_WEIGHTED`.',
  colorMerge:
    'How far apart two colours may sit and still be folded into one across the whole sheet. Reduced fills often dither between near-identical entries; each colour folds into the most-used colour within the distance, so a panel of a dozen greens becomes one.\n\n' +
    `It also makes the fill cleanup below far more effective. While a palette is pinned in the studio or locked from an earlier sheet, the merge does not run at all, because folding two of its colours would edit the palette. ${MERGE_RUNS_UNDER_DITHER}\n\n` +
    'Off keeps every colour. Raise it until fills read as surfaces, and back off when real shading, or a dark outline on a dark fill, starts to fold.',
  fillCleanup:
    'How far apart two colours may sit and still be merged when a pixel disagrees with its neighbours. A speckled pixel snaps to its neighbourhood’s most common colour, but only when most of its neighbours agree and the colours are within this distance.\n\n' +
    'It changes colour only, never transparency, and linework sits far outside its range. Off leaves the result as the reading made it.\n\n' +
    'On a densely dithered sheet, raise the colour merge first, then raise this until stray pixels go; back off if close shades begin to fuse.',
  cleanupPasses:
    'How many times the fill cleanup runs over its own output. A pixel two deep in a speckled patch settles only after its neighbour has, which the next pass picks up.\n\n' +
    'Each pass stops early when nothing changed, so a high setting costs nothing on a sheet that settles quickly. It does nothing while the fill cleanup is off.',
  paletteSnap:
    'How near a held colour a colour in this sheet must sit to be taken to it, measured the way every colour distance on this tab is. Anything further keeps its own colour, so the lock does not flatten a gem or a flame the locked sheet never had.\n\n' +
    'Off means the lock reaches nothing, and the studio’s colour setting decides as if no palette were held. The default leans towards keeping, because a colour kept by mistake costs one extra colour, while one taken by mistake changes the artwork.\n\n' +
    'Raise it when a shade that should have matched comes through as its own; lower it when a new colour is swallowed by the palette.',
  dither:
    'How the palette step spreads a colour the palette cannot hold across neighbouring pixels, instead of rounding each one to the nearest entry. The pattern is fixed to pixel position, so one colour lands on the same pattern in every frame and an animation does not crawl.\n\n' +
    '- `NONE` rounds every pixel on its own.\n' +
    '- `BAYER_4` and `BAYER_8` are the classic ordered crosshatch; the larger carries more mixing ratios.\n' +
    '- `BLUE_NOISE` spreads the same ratios with no repeating figure, the quieter choice where a crosshatch would read as texture.\n\n' +
    'It is offered only while a colour budget, a pinned palette or a locked palette is in force.\n\n' +
    '**A pattern switches off the outline rescue of `DOMINANT`.** Raise the outline expansion, or choose `INK_WEIGHTED`, if contours start to break up.',
  spriteGap:
    'How far apart two pieces of artwork may sit and still count as one sprite, in drawn pixels. A subject rarely comes back as one shape (a sword held clear of the hand, a shadow under the feet), so close pieces are read as one thing.\n\n' +
    '`0` is not an off position: pieces whose boxes overlap are still gathered. Raise it when one subject is counted as several; lower it when two neighbours are counted as one. Past the width of the gutter, the whole sheet folds into one box.\n\n' +
    'It changes no pixel of a PNG, but an Aseprite document, a sprite pack and a manifest are built from these boundaries. With Symmetry or Frame alignment on `SNAP`, or the duplicate snap on, it can change the sheet itself. Switch the preview to Sprites to see where the boundaries fall.',
  symmetry:
    'Whether each sprite is scored for vertical symmetry, and whether anything is done about it. Each sprite’s best mirror line is reported with how much of the sprite actually mirrors around it.\n\n' +
    '- `OFF` skips the symmetry reading.\n' +
    `- ${CHECK_CHANGES_NOTHING}\n` +
    '- `SNAP` also writes one colour across each mirrored pair of every sprite that passes the confidence floor below, so its two halves match exactly. A sprite with a stray pixel directly against its edge is left alone.\n\n' +
    '**Many subjects are asymmetric on purpose** (a sword in one hand, a single pauldron), and nothing here can tell those from drift. Read the sheet with `CHECK` first, and switch the preview to Sprites to see each axis.',
  symmetryTolerance:
    'How far apart two mirrored pixels may sit and still agree, measured the way every colour distance on this tab is. The reported confidence is a share of pairs within it: raise it and more of a sprite counts as symmetric.\n\n' +
    '`0` is the strictest setting, where mirrored pixels must be identical; the Symmetry control is what switches the pass off. It matters most on a sheet with no colour reduction, where almost no two pixels are exactly equal. It reaches the sheet only by lifting a sprite past the floor below, which lets `SNAP` settle it.',
  symmetryConfidence:
    'How much of a sprite must already mirror before `SNAP` settles it. It keeps the snap off subjects that are asymmetric on purpose: a figure holding a sword falls well below the floor and is reported untouched.\n\n' +
    'Lower it to snap sprites that have drifted further; raise it to settle only the nearly symmetric ones. It appears only under `SNAP`, and the panel names the sprites that pass. A sprite past the floor with a stray pixel directly against its edge is still left alone, because settling it could join the two.',
  duplicateTolerance:
    'How alike two sprites must be before they are read as one drawing. Generators repeat themselves (two identical facings, a repeated animation frame), and nothing else on this tab says so.\n\n' +
    'At `0` only sprites whose visible pixels match outright are grouped. Raise it to catch a pair that came back a shade apart; lower it when genuinely different poses are called the same.\n\n' +
    'It changes no pixel: a PNG and an Aseprite document download the same, while a manifest, and the sprite pack that carries one, records each repeat as a link. Switch the preview to Sprites to see the bounds it works from.',
  duplicateSnap:
    'Rewrites every sprite grouped above as the most typical sprite of its group, the one closest to all the others, so a pose that came back three times slightly differently is written three times identically. That saves colours and atlas cells, and stops an animation flickering.\n\n' +
    'A flaw that only one copy has is not copied into the rest. A group of two has no majority, so it takes its first sprite.\n\n' +
    '**It changes the sheet by deleting artwork:** whatever made each copy different is gone from the download. Check the count above first, and raise the tolerance slowly with this on to see which sprites fold. It does nothing while the tolerance finds no groups.',
  frameAlignment:
    'Whether each row of sprites is checked for frames that have wandered off the row’s spacing, and whether anything is done about it. Each frame is measured by its artwork rather than its bounding box, so an outstretched arm does not read as drift.\n\n' +
    '- `OFF` skips the alignment reading.\n' +
    `- ${CHECK_CHANGES_NOTHING}\n` +
    '- `SNAP` also moves each frame that drifted further than the tolerance below back onto its slot, without altering the artwork or reaching a neighbouring sprite.\n\n' +
    'A row needs at least three frames. Not every row is an animation: four facings share a spacing too, and one drawn wider belongs where it is. The Onion skin preview lays each row’s frames over one another.',
  frameDriftTolerance:
    'How far a frame may sit from its slot before `SNAP` moves it, in drawn pixels. `0` is the strictest setting, moving every frame not exactly on the spacing; the Frame alignment control is what switches the pass off.\n\n' +
    'Raise it for a row meant to breathe, such as an idle that bobs a pixel or two, while still straightening a frame that landed four pixels out. It appears only under `SNAP`, and the panel names the frames that pass.\n\n' +
    `A frame more than ${String(FRAME_DRIFT_SEARCH)} pixels from its slot holds a different drawing, so \`SNAP\` leaves it where it is.`,
  antiAlias:
    'Whether the staircase edges this tab produces are softened with anti-aliasing, and where. It works out where the intended edge ran and writes each pixel’s coverage as a blended shade, as a pixel artist does by hand. A clean 45° line is left alone.\n\n' +
    '- `OFF` is the default, because anti-aliasing adds pixels you drew nothing of.\n' +
    '- `INTERIOR` softens only boundaries between two solid pixels, so no silhouette moves.\n' +
    '- `SILHOUETTE` softens the outer edge, writing partial transparency that changes the bounds of every sprite.\n' +
    '- `BOTH` does the two.\n\n' +
    'It changes the result and the download, never the prompt or anything stored. Softening the outer edge adds colours, and a sheet past a few hundred is saved in full colour rather than as a palette.',
  antiAliasThreshold:
    'How different two neighbouring pixels must be before the edge between them counts as a contour worth softening, measured the way every colour distance on this tab is. Below it, a boundary is treated as two shades of one region and left alone.\n\n' +
    'Raise it when the pass smears the shading steps inside a fill; lower it when a visible contour stays a staircase. `0` is the loosest setting, where every boundary counts; the Anti-aliasing control is what switches the pass off.',
  antiAliasStrength:
    'How much of the reconstructed coverage is written, as a percentage. At `100` each pixel is blended by exactly the fraction the intended edge covered.\n\n' +
    'Lower settings keep the fringe in the same places but fainter, which suits a small sprite, where a heavy fringe reads as noise. To turn it off, use the Anti-aliasing control.',
  antiAliasRun:
    'The shortest step of a contour worth softening, in drawn pixels. A slope comes back as straight runs: long runs are a gentle diagonal, short ones are close to 45°.\n\n' +
    'Raising this leaves the short steps as they are and softens only the long, shallow stretches, which suits a small sprite. The dial opens at its lowest position, which keeps every run.',
  antiAliasPalette:
    'What happens to a blended shade the colour setting does not allow.\n\n' +
    '- `SNAP` takes each blend to the nearest colour the setting allows: a machine’s palette or colour depth, a locked palette, or the colours a budget chose for this sheet. A fixed palette keeps exactly its shades. With few colours to choose from, some contours stay unsoftened.\n' +
    '- `BLEND` writes the mixed shade as computed, softening every contour and adding shades the palette does not hold.\n\n' +
    'It appears only while a colour setting constrains the sheet.',
  presetName:
    'What this set of dial positions is called. Name it for what it suits (the generator whose sheets need it, or the style of artwork) rather than the settings, which are already on screen.\n\n' +
    'Names only have to be unique inside one project: a name the chosen project already holds updates that set.',
  presetDescription:
    'An optional sentence shown under the name, for what the name has no room to say: which sheets these settings suit, or what to check after loading them. It has no effect on the sheet or the dials, and you can leave it empty.',
  downloadFormat:
    'Which file the sheet is saved as. None of the four changes the previews, the prompt or anything stored.\n\n' +
    '- PNG is one picture of the whole sheet, which an engine importer, tile editor or asset pipeline reads.\n' +
    '- Aseprite is an editable document: each sprite becomes a frame, each row a tag, and the palette is the document’s own.\n' +
    '- Sprite pack is a ZIP of the sheet, one PNG per sprite and a manifest naming them.\n' +
    '- Manifest is that description alone, as JSON, for a pipeline that already has the sheet.\n\n' +
    'The three that carry pixels write the same pixels and keep the palette where the colours fit one. A sheet with nothing separable on it is still written whole.',

  spriteCellSource:
    'What every sprite in a pack or manifest is cut into. It changes only the file you save.\n\n' +
    '- Bounding box keeps each piece’s own box, so pieces come out at different sizes, as hand slicing wants.\n' +
    '- Studio target pads each piece with transparency into the component size the studio’s prompt states.\n' +
    '- Fixed pads each piece into the width and height beside it, for a slot size your own pipeline declares.\n\n' +
    'A rig importer declares one slot size per piece, which is what the fixed cells are for. Under the As drawn fit a sprite larger than the cell refuses the download and names the piece. For a painted icon set, choose Studio target with Centre and Middle, and a Fit that scales.',

  spriteCellWidth:
    'How wide each cell is, in drawn pixels, the unit the Sprites panel reports the largest piece in. Type the width your importer declares for this slot.\n\n' +
    'The Save At control magnifies the cell with the artwork, so a cell of `20` saved at `4×` is 80 file pixels across. Under the As drawn fit every sprite has to fit it.',

  spriteCellHeight:
    'How tall each cell is, in drawn pixels. Rig pieces rarely want a square cell (a forearm is long and narrow, a pelvis wide and short), so height is set apart from width. The Save At control magnifies it with the artwork, and under the As drawn fit a taller piece is refused rather than squeezed.',

  spriteCellAnchorX:
    'Where the artwork sits across its cell when the cell is wider than the piece. Centre suits anything symmetric about its own middle. An edge suits a limb: a rig turns a piece about its joint, so a centred forearm swings from its own middle and the elbow comes apart.\n\n' +
    'Your choice is also the horizontal half of the manifest’s pivot, so an importer that reads it lands the piece where you cut it. For an icon set, choose Centre. It does not apply under Keep place, which keeps each piece where it was drawn.',

  spriteCellAnchorY:
    'Where the artwork sits down its cell. Bottom is the default, because a ground-standing sprite is placed by its feet. Top suits a piece hanging from a socket, such as an arm from a shoulder; Middle suits one that turns about its centre, such as a wheel.\n\n' +
    'It is also the vertical half of the pivot the manifest states. For an icon set, choose Middle, so every icon sits in the middle of its square. It does not apply under Keep place.',

  spriteCellFit:
    'How each sprite meets its cell. Only the files you save change.\n\n' +
    '- As drawn places each sprite at its own size, and refuses one larger than the cell. Pixel art wants this.\n' +
    '- Scale evenly resizes every sprite by one factor, so one step of the sheet’s grid fills one cell. Use it for isolated marks.\n' +
    '- Fill square crops each sprite to its centred square and resizes it to fill the cell. Use it for full-bleed squares.\n' +
    '- Keep place keeps each piece where it was drawn on the icon, so a corner badge stays in its corner. Only an icon set’s overlay sheets take it, and they take no other fit.\n\n' +
    'Use a scaling fit with Studio target to bring a painted icon set to 128 × 128 px. Each new pixel averages the pixels it covers. A sheet with a pixel scale above 1 is never resized.',

  downloadScale:
    'How many file pixels one drawn pixel is written as when you save. `1×` is the sheet’s own size, which is what an engine imports. Larger rungs write each pixel as a solid square, never resampled, for a copy you can see without magnifying. A Fit that scales resizes each sprite into the magnified cell.\n\n' +
    'It changes only the saved file. A rung whose file would outgrow the largest image this tab accepts is not offered.',
} as const;

/**
 * Why the Colour merge slider reaches nothing, keyed by the stated palette that holds the merge back.
 *
 * Shown under the dial rather than only in its card, because the merge is off *entirely* under
 * either — not only for the palette's own entries — and a slider that still moved would record an
 * undo step for a change the preview never shows. `mergeIsExempt` decides when; these say why, and
 * each names the dither because it is the one setting on this tab that lifts the hold.
 */
export const COLOR_MERGE_HELD_REASONS = {
  PALETTE: `Off while the studio pins a palette: the merge would fold together colours you stated are distinct. ${MERGE_RUNS_UNDER_DITHER}`,
  LOCKED: `Off while a palette is locked on this tab: the merge would edit the palette the rest of the series is mapped onto. ${MERGE_RUNS_UNDER_DITHER}`,
} as const;
