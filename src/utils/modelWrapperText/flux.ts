import type { RenderStyleSurface } from '../../types/rendering.ts';
import type { CategoryAssembly } from '../../types/subject.ts';

/**
 * Flux, which is **not** Stable Diffusion for this purpose: neither tier takes a negative prompt, so
 * SD's negative block would be silently discarded and the same two failures are stated positively
 * instead. **The two tiers establish that separately**, and the reason is how firmly each is
 * documented rather than a page existing for only one of them.
 *
 * Black Forest Labs say it outright in the tier-titled guide — "FLUX.2 does not support negative
 * prompts. Focus on describing what you want, not what you don't want" — in a guide titled for [pro]
 * and [max], whose Quick Reference addresses [flex] as well.
 * https://docs.bfl.ai/guides/prompting_guide_flux2
 *
 * **The family-scoped FLUX Prompting Guide is now written for FLUX 3 Image, and keeps FLUX.2 in one
 * section of its reference page.** This docblock quoted its scope as covering FLUX.1 to FLUX.2, a
 * hedge about most FLUX models, and a line advising [klein] by name. As read on 16 October 2026 the
 * summary opens "Prompt FLUX 3 Image with text, reference images, and optional bounding boxes", and
 * its Technical Parameters page says "FLUX 3 Image has no negative prompt field." The Prompt
 * Reference page lists "No negative prompts supported" under "FLUX.2 [pro] & [max]" — the hosted
 * tier again — and says of "FLUX.2 [klein]" only "What you write is exactly what the model
 * receives". What this wrapper does for FLUX 3 is issue #507.
 * https://docs.bfl.ai/guides/prompting_summary,
 * https://docs.bfl.ai/guides/prompting_unified_technical and
 * https://docs.bfl.ai/guides/prompting_unified_reference
 *
 * **Before that guide, this docblock said it did not exist**, in the words "which advises no open
 * weight anywhere" and "the one vendor page that says it outright is written for the hosted one". A
 * negative claim about a live third-party page decays without anything here changing, and the same
 * guide has now shown the positive kind decays too.
 *
 * **The open weights are argued from the code, and always were.** The guide never settled [dev]
 * and [klein], so the reference implementation settles it, which is why the two tiers are
 * argued apart. The CLI exposes no negative field, and classifier-free guidance runs its
 * unconditional branch on an empty prompt rather than on anything the caller supplies.
 * https://github.com/black-forest-labs/flux2/blob/main/scripts/cli.py
 *
 * **It leads the prompt rather than trailing it, and that is a fix rather than a preference.** On
 * the open-weight target this restatement was unreachable: tokenisation stops at 512 tokens and the
 * specification runs to **six to fourteen times that**, across every category the app offers and
 * read by the app's own `estimateTokens` — so the one sentence written specifically to survive
 * Flux's missing negative prompt was the one sentence guaranteed to be truncated away first. That
 * argument is the weights' own and borrows nothing. On the hosted tier, where the whole
 * specification is read, leading is instead what Black Forest Labs document about attention — "Word
 * order matters — FLUX.2 pays more attention to what comes first." — in the guide written for that
 * tier.
 *
 * **Stated as a multiple of the ceiling rather than as one prompt's length**, because the length
 * grows with every block the template gains while the multiple is what the argument needs. A figure
 * of “roughly 3,600 tokens” stood here, and by the time it was checked it was 1.8× low *and*
 * describing the smallest category rather than the specification (issue #266).
 * `tests/flux-ceiling-margin.test.ts` re-derives both bounds — this one and the `Style:` line's
 * below — from the compiler, so a template that grows or shrinks past either fails there rather than
 * leaving this paragraph asserting a margin the app no longer has.
 *
 * **Which is exactly why the last sentence states the style.** Section 2's `Style:` line sits past
 * **twice** the ceiling in every category the app offers, so on the open-weight tier it is never
 * read — and this wrapper opened by asserting "crisp hard edges" whatever that line said, which made
 * the one statement about the surface the model *did* read the wrong one on eight of the ten styles.
 * `RENDER_STYLE_SURFACE` holds the clause each style completes, in section 2's own words.
 *
 * **"No shadows" is now "no cast shadow" for the same reason**, and it is a narrowing rather than a
 * softening: what section 0 forbids is a cast shadow, a contact shadow and a ground plane, while a
 * form shadow is the shading that gives a component its volume — and it is `RENDERED_3D`'s and
 * `CLAY_RENDER`'s subject. The unqualified plural took both.
 *
 * **On a sheet of full-bleed squares (`ownBackdrop`) it is "no drop shadow" instead**, because that
 * sheet asks for the contact shadow each subject casts on the backdrop inside its square, which "no
 * cast shadow" forbade. What it still forbids is a shadow outside the square, on the gutters, and a
 * drop shadow is the name that shadow goes by. This sentence is the only statement of the ban the open
 * weights read, so it is narrowed rather than dropped.
 *
 * **`no text` is the sheet's too, and on one category it is the opposite of what the sheet needs.**
 * A glyph set's components *are* lettering, so the strongest position in the strongest sentence this
 * wrapper writes would be spent negating the subject — and Flux has no negative channel to correct it
 * from. `LETTERING_IS_A_COMPONENT` answers, and the clause is replaced rather than dropped: what a
 * font sheet must not carry is the characters *set together*, which is `assembly.statement`'s job on
 * every other category and does the whole of it here.
 *
 * **And the clause that closes the first sentence is the category's, from `CATEGORY_ASSEMBLY`.** It
 * read "no assembled figure" whatever the subject was, which put a claim about a figure in the
 * position Black Forest Labs' word-order guidance calls the strongest — on a terrain, building or
 * interface sheet, ahead of everything true about it. This is prose rather than a term list, so the
 * record carries the clause already worded as English rather than the wrapper assembling one.
 *
 * **What the components are is the sheet's own answer** (`everyComponent`, issue #408): the class
 * section 4's guard opens with, and the exemption it makes for the pieces the subject named. The
 * sentence said “only disconnected individual parts” on every sheet, which is wrong of a rigid
 * vehicle's whole views, an effect's frames and a portrait's expressions, and the guard that corrects
 * it sits past the ceiling, where the open weights never read it.
 */
export function wrapForFlux(
  prompt: string,
  backgroundKeyDescription: string,
  surface: RenderStyleSurface,
  letteringIsAComponent: boolean,
  assembly: CategoryAssembly,
  ownBackdrop: boolean,
  everyComponent: string,
): string {
  // Two clauses take `and`, three take a serial comma before it. Interpolating the middle clause on
  // its own left the two-clause form reading "no cast shadow, and …", which is the one category this
  // branch is for — so the whole closing run is written per shape rather than patched in the middle.
  const shadow = ownBackdrop ? 'no drop shadow' : 'no cast shadow';
  const closing = letteringIsAComponent
    ? `${shadow} and ${assembly.statement}`
    : `${shadow}, no text, and ${assembly.statement}`;
  return `The sheet shows only disconnected individual components on a ${backgroundKeyDescription} field, with ${closing}. Every component is ${everyComponent}. Each one is drawn ${surface.statement}.

${prompt}`;
}
