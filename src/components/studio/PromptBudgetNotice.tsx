import { useOutputStore } from '../../stores/useOutputStore.ts';
import { describeOverage, describeUsage, readPromptBudget } from '../../utils/promptBudget.ts';
import { takesCaption } from '../../utils/takesCaption.ts';
import type { TargetModelId } from '../../types/output.ts';
import type { BudgetReading } from '../../utils/promptBudget.ts';
import { isWrittenABrief } from '../../utils/targetCapabilities.ts';
import { Badge } from '../common/Badge.tsx';

interface PromptBudgetNoticeProps {
  /** The compiled prompt, passed down rather than recompiled — the preview already has it. */
  readonly prompt: string;
}

/**
 * What each kind of published figure means once a prompt has gone past it.
 *
 * **Three warnings, not one warning reused.** A `CEILING` is where the target stops reading, so the
 * finding is that the specification will not arrive; a `GUIDANCE` figure is where the vendor says
 * quality starts falling, so the finding is that all of it arrives and some of it stops being acted
 * on. Wording the second as the first would tell a Seedream user their prompt is truncated, which
 * ByteDance do not say and which would send them shortening a brief that is being read in full.
 *
 * **A caption past its ceiling is a third.** The compiler cuts the detail of a caption to fit, so the
 * sentence that says nothing was trimmed is false there. What is left over the ceiling is the reader's
 * own text, and only the reader can shorten it.
 *
 * All stay gold rather than one of them going quiet, because the palette reserves gold for "needs
 * attention" and each of these is: the prompt is valid and compiles either way, and what is
 * reported is a disagreement with the target, put where the user is about to act on it.
 */
const FINDINGS = {
  CEILING: {
    badge: 'Over this target’s ceiling',
    against: 'a documented',
    consequence:
      'The prompt below is unchanged. Nothing here trims it to fit — a specification silently cut to a ceiling would contract for a sheet it no longer describes. Choose a target that reads the whole prompt, or take this one as a starting point to shorten by hand.',
  },
  // A target that is written a brief (`isWrittenABrief`) has a ceiling too, and other advice: the brief
  // is already as short as the app can write it, so what is left to shorten is the reader's own.
  BRIEF: {
    badge: 'Over this target’s ceiling',
    against: 'a documented',
    consequence:
      'The brief below already gives each component its shortest line, and your own words are never cut, so your fields make it too long. Shorten the longest fields. If you do not, the target shortens and rewords the prompt itself.',
  },
  CAPTION_CEILING: {
    badge: 'Over this target’s ceiling',
    against: 'a documented',
    consequence:
      'The JSON below has the detail of every component cut already, and it is still too long. What is left is the text you typed, which the app does not cut. Shorten your subject fields, or choose a target that reads the full specification.',
  },
  GUIDANCE: {
    badge: 'Past this target’s advised length',
    against: 'an advised',
    consequence:
      'The prompt below is unchanged, and this target does read all of it — what the vendor describes past this length is a brief whose detail starts getting dropped rather than one that is cut off. Expect the sheet to answer the specification’s headline and to miss some of its detail, and shorten by hand where a particular detail matters more than the rest.',
  },
} as const;

/**
 * Says so when the prompt has outgrown what the chosen target is documented to take.
 *
 * The app will cheerfully compose a two-thousand-word specification for a model whose text encoder
 * takes seventy-seven tokens, and until this existed said nothing: the word count and token estimate
 * beside it are facts about the prompt, not about whether the target will read it. This is the
 * difference.
 *
 * Shown only where a figure is actually published. Silence here means *nobody stated one* — never
 * that the target is unlimited — so an absent notice is not a reassurance, and the copy has no
 * "within budget" case that could be read as one. What decides it is the budget's own state:
 * `UNPUBLISHED` and `NO_VENDOR` carry no figure to measure against, and `readPromptBudget` answers
 * `null` for both.
 *
 * As with {@link ComponentBudgetNotice}, the notice trims nothing — what is reported is a disagreement,
 * put where the user is about to act on it. A caption is the one prompt the compiler has cut before it
 * arrives here, and its finding says so.
 */
export function PromptBudgetNotice({ prompt }: PromptBudgetNoticeProps) {
  const targetModel = useOutputStore((state) => state.output.targetModel);
  const reading = readPromptBudget(prompt, targetModel);

  // The live region is rendered always, with only its contents conditional — a region added to the
  // document at the same moment as its text is not reliably announced. `Toast` documents why.
  return (
    <div aria-live="polite" aria-atomic="true">
      {reading?.isOver === true && <BudgetFinding reading={reading} targetModel={targetModel} />}
    </div>
  );
}

/** The panel itself, worded for whichever kind of figure the prompt has gone past. */
function BudgetFinding({
  reading,
  targetModel,
}: {
  readonly reading: BudgetReading;
  /** A caption and a brief were each shortened by the compiler before this measured them. */
  readonly targetModel: TargetModelId;
}) {
  const kind = reading.budget.kind;
  const shortened = takesCaption(targetModel)
    ? 'CAPTION_CEILING'
    : isWrittenABrief(targetModel)
      ? 'BRIEF'
      : kind;
  const finding = FINDINGS[kind === 'CEILING' ? shortened : kind];

  return (
    <section className="animate-fade-in mb-3 rounded-2xl border border-gold/30 bg-gold/10 p-4 shadow-lg">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Badge tone="attention">{finding.badge}</Badge>
        <p className="text-xs font-bold text-gold">
          {describeUsage(reading)} against {finding.against} {reading.budget.limit} —{' '}
          {describeOverage(reading)}.
        </p>
      </div>

      <p className="text-xs leading-relaxed text-ink-muted">{reading.budget.note}</p>

      <p className="mt-2 text-xs leading-relaxed text-ink-faint">{finding.consequence}</p>
    </section>
  );
}
