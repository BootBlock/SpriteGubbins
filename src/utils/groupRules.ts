import type { SheetFacts } from './promptFacts.ts';

/**
 * The opening sentence of what each inventory group asks of its components together: that tiles are
 * seamless, that every state is the same widget. `prose` is the brief's or the caption's own, and
 * replaces the citations.
 *
 * The sentences after it argue the case to a reader, as does a clause that cites the contract, which
 * neither prompt has got. A rig sheet's are left out, since they tell the reader how to run the sheet or
 * restate the joints.
 */
export function groupRules(
  { plan }: Pick<SheetFacts, 'plan'>,
  prose: (text: string) => string,
): readonly string[] {
  if (plan.posing === 'AT_REST') return [];
  return plan.groups.map(({ outro = '' }) =>
    prose((outro.split(/(?<=\.)\s/)[0] ?? '').replace(/: [^:]*\[SEC:CONTRACT\][\s\S]*$/, '')),
  );
}
