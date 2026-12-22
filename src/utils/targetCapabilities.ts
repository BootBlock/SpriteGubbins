import { TARGET_MODELS } from '../constants/models.ts';
import type {
  AlphaDelivery,
  CanvasDelivery,
  PromptBudget,
  PromptBudgetFigure,
  TargetCapabilities,
  TargetModelId,
} from '../types/output.ts';

/**
 * What each target generator can do with the prompt, looked up by id.
 *
 * The capabilities themselves are declared on the model entries in `constants/models.ts`, beside
 * the name and description, so there is one place a target is described rather than a set of ids per
 * capability sitting somewhere else. See {@link TargetCapabilities} for what each one means and why
 * it is a property of the endpoint rather than a preference.
 *
 * Built once. `TARGET_MODELS` is a compile-time constant, so rebuilding this map per call would be
 * work with no possible change in answer.
 */
const CAPABILITIES: ReadonlyMap<TargetModelId, TargetCapabilities> = new Map(
  TARGET_MODELS.map((model) => [model.id, model.capabilities]),
);

/**
 * Every id in the union has an entry, because `TARGET_MODELS` is typed `TargetModel[]` and a
 * `TargetModel` cannot be written without its capabilities. A test pins the converse — that the
 * table covers the union — since the type cannot say the list is exhaustive.
 */
function capabilitiesFor(target: TargetModelId): TargetCapabilities {
  const capabilities = CAPABILITIES.get(target);
  if (!capabilities) throw new Error(`No capabilities declared for target model “${target}”.`);
  return capabilities;
}

/**
 * Whether this target works *through* the prompt as a procedure rather than conditioning on it as
 * one description.
 *
 * What it gates is instruction the target cannot carry out: the self-audit tells the reader
 * to check the sheet against the specification before it is delivered, which a single-pass
 * diffusion endpoint has no step for. Whether that check is of pixels or of a plan is
 * {@link seesCanvasBeforeDelivery}'s question. Emitting it there spends tokens on the most
 * rule-list-shaped block in the template for no return.
 *
 * That is the whole argument, and it used to close on a second one — that the tokens are spent at
 * the end of the prompt, where attention is weakest, "which is exactly what the guidance for Imagen
 * warns against". Two things were wrong with it. **Imagen has not been a target since it was
 * retired** (see the header of `constants/models.ts`), so the clause justified a live gate by a
 * product this app no longer writes for. And **the "guidance for Imagen" is this repository's own
 * note, not a vendor's**: `docs/todo/baseline-prompt-new.md`'s `GOOGLE_IMAGEN` section says Imagen
 * "handles descriptive natural language well and long rule lists poorly", and traces that to
 * nothing Google published. The one Imagen page the repository does cite — the Imagen guide, in
 * that document's migration-target paragraph — is quoted for which model to migrate to, and says
 * none of this.
 *
 * The gate is right either way, because the argument above stands on its own for every
 * single-pass endpoint. What went is an appeal to a source that was never the source it named.
 */
export function deliberates(target: TargetModelId): boolean {
  return capabilitiesFor(target).deliberates;
}

/**
 * Whether this target sees the image it rendered before the reader does.
 *
 * What it gates is the *tense* of the self-audit, not its presence: a target that sees its canvas
 * checks the pixels and redraws before delivering, and one that does not checks its plan before the
 * render and delivers what comes back. See {@link TargetCapabilities.seesCanvasBeforeDelivery}.
 */
export function seesCanvasBeforeDelivery(target: TargetModelId): boolean {
  return capabilitiesFor(target).seesCanvasBeforeDelivery;
}

/**
 * Whether this target hands back text alongside the image.
 *
 * A pure image endpoint has no channel for it, so anything the template asks to be *written* spends
 * tokens on an instruction it can only drop — which is why both companion outputs are gated rather
 * than emitted and silently ignored.
 *
 * Named for the capability rather than for the component map it was first added to gate: the
 * adherence report needs the same channel, and a predicate called `supportsComponentMap` answering
 * "may this target write a report?" would be the loose seam where the two quietly stop meaning the
 * same thing.
 */
export function returnsText(target: TargetModelId): boolean {
  return capabilitiesFor(target).emitsText;
}

/**
 * Whether this target can audit the sheet it just produced and write back about it.
 *
 * The conjunction of the two capabilities above, and it needs both halves for different reasons:
 * without {@link deliberates} there is no pass in which to re-read the specification against the
 * pixels, and without {@link returnsText} there is nowhere to put the answer. Seedream is the target
 * that proves they are separate questions — it plans before it renders, and still returns nothing
 * but an image.
 *
 * Stated once here rather than composed at each call site, because the compiler's gate and the
 * studio's availability check must agree: a checkbox the user can tick that compiles to nothing is
 * the failure this file exists to prevent.
 */
export function supportsPromptFeedback(target: TargetModelId): boolean {
  return deliberates(target) && returnsText(target);
}

/**
 * What the vendor publishes about how much prompt this target reads.
 *
 * Not exported: nothing outside this module needs the whole answer, and the one thing that does
 * need part of it is {@link promptBudgetFigureFor} below. A target's four-state declaration is read
 * where it is written, in `constants/models.ts`.
 *
 * Always answers — including with `UNPUBLISHED` or `NO_VENDOR`, which are the two ways of saying
 * nobody stated a figure and never that the target is unlimited. Treating those as the same as a
 * ceiling is how a prompt ends up silently truncated by a text encoder that was documented all
 * along; treating them as the same as *each other* is how the contradiction in the Seedream entry
 * stayed invisible.
 */
function promptBudgetFor(target: TargetModelId): PromptBudget {
  return capabilitiesFor(target).promptBudget;
}

/**
 * The same answer narrowed to the figure a prompt can actually be measured against, or `null` where
 * the target carries none.
 *
 * The one place the four states collapse back to two, and it is deliberately one place: every
 * measurement in the app runs through here, so “is there a number?” is asked once and a caller
 * cannot invent a third answer to it. What a caller must still decide for itself is what the number
 * *means* — a `CEILING` is where the target stops reading and a `GUIDANCE` figure is where the
 * vendor says quality starts falling, and only the first is a claim about a prompt arriving intact.
 */
export function promptBudgetFigureFor(target: TargetModelId): PromptBudgetFigure | null {
  const budget = promptBudgetFor(target);
  return budget.kind === 'CEILING' || budget.kind === 'GUIDANCE' ? budget : null;
}

/**
 * How this target returns a transparent background, if it can — see {@link AlphaDelivery}. Read by
 * `backgroundKeysFor`, which withdraws `TRANSPARENT` where the vendor documents none, by the Background
 * Key control's note, and by {@link paintsNamedCheckerboard}.
 */
export function alphaDeliveryFor(target: TargetModelId): AlphaDelivery {
  return capabilitiesFor(target).alpha;
}

/**
 * Whether this target's vendor warns that a prompt naming a checkerboard can paint one, even to forbid
 * it — see {@link AlphaDelivery}. It decides how the template asks for a transparent field: most targets
 * are told what not to draw there, as OpenAI advise, and these are told only that the space is empty.
 */
export function paintsNamedCheckerboard(target: TargetModelId): boolean {
  const alpha = alphaDeliveryFor(target);
  return alpha.kind === 'REQUEST_PARAMETER' && alpha.paintsNamedCheckerboard;
}

/**
 * What decides the shape of the canvas this target returns — see {@link CanvasDelivery}. Read by the
 * Aspect Ratio control's note, which states the size or the ratio to request where the request decides it.
 */
export function canvasDeliveryFor(target: TargetModelId): CanvasDelivery {
  return capabilitiesFor(target).canvas;
}

/**
 * Whether this target is written a brief of its own and not the specification (`midjourneyBrief`).
 * Read by the compiler, which chooses the text, and by the budget notice, whose advice differs: a
 * brief is already at its shortest form when it is over, and only the reader's own fields can shorten it.
 */
export function isWrittenABrief(target: TargetModelId): target is 'MIDJOURNEY' {
  return target === 'MIDJOURNEY';
}
