import { describe, expect, it } from 'vitest';
import { everySheetOf } from '../../test/categoryProse.ts';
import { LIBRARY_CONFIGURATIONS } from '../../test/libraryConfigurations.ts';
import { measurePromptFit } from '../../test/promptFit.ts';
import { SPECIFICATION_TARGET_IDS } from '../../test/specificationTargets.ts';
import { SUBJECT_CATEGORIES } from '../../types/subject.ts';
import type { SubjectCategory } from '../../types/subject.ts';
import { readPromptBudget } from '../../utils/promptBudget.ts';
import { generatePrompt } from '../../utils/promptCompiler.ts';
import { CATEGORY_OPTIONS, fieldLabelFor } from '../categories/index.ts';
import type { SheetPlan } from '../../types/components.ts';
import { CATEGORY_GUARD_TEXT } from './exclusions.ts';

/**
 * The exemption `guardExemption` and `auditExemption` splice into a category's guard and audit,
 * priced against every ceiling the app is demonstrated against.
 *
 * **A preset used to do this by accident, and stopped.** The clause lands only in a prompt whose sheet
 * lists the subject's own pieces, and `Side-On Rail Gun Car` — the library's only worked example for
 * Qwen, whose 4,500-token ceiling is the tightest the app compiles against — carried a towed trailer
 * and sat eighteen estimated tokens under its allowance. So a draft of the clause that ran long failed
 * `presetCoverage.test.ts`, and the wording that landed was sized against that card. The card later
 * gave its trailer up to buy back the margin a one-sentence template change had taken, and from that
 * moment no prompt in the library carrying the clause sat anywhere near a ceiling: a later pass could
 * have made it as long as it liked. Issue #249 recorded the gap.
 *
 * **What is measured is the constraint itself rather than a card standing in for it.** The claim is
 * that a reader on a target whose ceiling holds some of what the app composes can still name pieces
 * of their own and be read. So every configuration the app composes unprompted is compiled once per
 * option its own category's pool offers for that field — a pick from a list, not text the reader
 * wrote — and once as it stands, for each such target in turn, with the target set on the output so
 * the target's own wrapper and its section gating are what gets measured. The leanest prompt that
 * carries the exemption has to fit the same {@link measurePromptFit} allowance every other reading
 * in the suite answers to.
 *
 * **The leanest, and not every one.** A sheet already near a ceiling does not have room for extra
 * pieces, and it is not meant to: `Side-On Rail Gun Car` with `Roof Turret ×1, Ammo Box ×2` measures
 * past its allowance today, which is the trade #248 made on purpose. Holding every configuration
 * would put that card back on a margin of single tokens, which is what the trade escaped. What has
 * to stay true is that the feature is still reachable at all on a target the app claims to fit, and
 * a clause that grew past the slack `MAX_BUDGET_SHARE` leaves is what would stop it being.
 *
 * **The targets are found by measurement, not listed**, as `presetCoverage.test.ts` finds the ones it
 * exempts: a ceiling nothing the app composes fits is out, and a new target whose ceiling holds some
 * of the library is in without anyone adding it. That also prices each ceiling in its own unit, so
 * a character budget is never compared with a token one. They are found among the targets that are
 * handed the specification: the guard is one of its sentences, and Midjourney's brief has no guard for
 * an exemption to be spliced into.
 *
 * **The clause is found by the category's own sentence rather than by a copy of its words**, composed
 * for each sheet the category can be asked for. This suite prices length, and a rewording that moved
 * the detection out from under it would pass on having measured nothing; the wording itself is pinned
 * in `utils/sheetPlans.test.ts`.
 *
 * **Only the guard's half is priced against a ceiling that binds.** The audit's half is gated on the
 * same value, but it reaches only a target that deliberates, and every such target measured today has
 * a ceiling far past anything the app composes — so an audit-only regression cannot fail here yet.
 * Nothing in this file exempts it: a deliberating target with a tight ceiling would be measured, audit
 * clause included, the moment its ceiling held some of the library.
 */

/** The field whose pieces the exemption names. */
const ADDITIONS = 'additional_anatomy';

/** The opening claim of a category's guard on one sheet, which is the sentence the exemption is spliced into. */
function openingClaim(category: SubjectCategory, plan: SheetPlan, label: string | null): string {
  const [claim = ''] = CATEGORY_GUARD_TEXT[category](plan, label).split('. ');
  return claim;
}

/**
 * The opening claim with the exemption in it, as each of the category's sheets states it.
 *
 * Every sheet rather than the configuration's own, because the claim opens with the sheet's
 * `componentClass` (issue #278) and a prompt carries whichever of them its sheet has — so a prompt
 * carrying any of these carries the exemption.
 */
function exemptedClaims(category: SubjectCategory): readonly string[] {
  const label = fieldLabelFor(category, ADDITIONS);
  return [...new Set(everySheetOf(category).map((plan) => openingClaim(category, plan, label)))];
}

/** Every value a configuration's additions field is measured at: its own, and each one its pool offers. */
function additionsFor(category: SubjectCategory, own: string): readonly string[] {
  const pool = CATEGORY_OPTIONS[category].fields.find((field) => field.key === ADDITIONS)?.options ?? [];
  return [...new Set([own, ...pool])];
}

/**
 * Every target whose ceiling holds some of what the app composes, with its reading.
 *
 * Measured once here and handed to each case, because a reading compiles the whole library for its
 * target and the cases below would otherwise compile it a second time to learn the allowance.
 */
const MEASURED_FITS = new Map(
  SPECIFICATION_TARGET_IDS.flatMap((target) => {
    const fit = measurePromptFit(target);
    return fit !== null && fit.fit !== 'NONE' ? [[target, fit] as const] : [];
  }),
);
const MEASURED_TARGETS = [...MEASURED_FITS.keys()];

/** {@link exemptedClaims} for every category, composed once rather than once per configuration. */
const EXEMPTED_CLAIMS = new Map(SUBJECT_CATEGORIES.map((category) => [category, exemptedClaims(category)]));

describe('the exemption for the subject’s own pieces, against every ceiling that holds a sheet', () => {
  it('has a ceiling to measure against', () => {
    // An empty list would make the priced assertion below a test of nothing, and pass.
    expect(MEASURED_TARGETS.length).toBeGreaterThan(0);
  });

  it.each(SUBJECT_CATEGORIES)('%s states an exemption this suite can find', (category) => {
    // The detection below reads a prompt for the opening claim *with* the exemption in it. If the
    // two forms ever became one sentence, every prompt would match it and the leanest would be a
    // sheet listing no pieces at all.
    for (const plan of everySheetOf(category)) {
      expect(openingClaim(category, plan, fieldLabelFor(category, ADDITIONS)), plan.name).not.toBe(
        openingClaim(category, plan, null),
      );
    }
  });

  it.each(MEASURED_TARGETS)(
    '%s still reads the leanest sheet that lists the subject’s own pieces',
    (target) => {
      const fit = MEASURED_FITS.get(target);
      if (fit === undefined) throw new Error(`${target} was measured and has no ceiling`);

      // The leanest fits exactly when any one does, so the walk stops at the first prompt carrying
      // the exemption inside the allowance: compiling the rest could not change the verdict. A walk
      // that finds none has read every prompt, so the leanest a failure names is the true one.
      let leanest: { readonly name: string; readonly additions: string; readonly used: number } | null = null;
      for (const { name, category, subject, output } of LIBRARY_CONFIGURATIONS) {
        const exempted = EXEMPTED_CLAIMS.get(category) ?? [];
        for (const additions of additionsFor(category, subject[ADDITIONS])) {
          const prompt = generatePrompt(
            category,
            { ...subject, [ADDITIONS]: additions },
            { ...output, targetModel: target },
          );
          if (!exempted.some((claim) => prompt.includes(claim))) continue;

          const reading = readPromptBudget(prompt, target);
          if (reading === null) throw new Error(`${target} has a ceiling and read no budget`);
          if (reading.used <= fit.allowance) return;
          if (leanest === null || reading.used < leanest.used) {
            leanest = { name, additions, used: reading.used };
          }
        }
      }

      if (leanest === null) {
        throw new Error(`no configuration compiled for ${target} carries the exemption — nothing was priced`);
      }
      expect(
        leanest.used,
        `the leanest prompt carrying the exemption is ${leanest.name} with “${leanest.additions}”, at ` +
          `${String(leanest.used)} ${fit.budget.unit} against ${target}'s allowance of ` +
          `${String(fit.allowance)} — the exemption in exclusions.ts, or the block it points at, has ` +
          `outgrown the ceiling`,
      ).toBeLessThanOrEqual(fit.allowance);
    },
  );
});
