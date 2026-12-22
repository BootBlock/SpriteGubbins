/**
 * Holding the reader's own text clear of the template's markup while a prompt compiles.
 *
 * Every marker the template engine reads opens with a square bracket, and the text a reader types is
 * composed into the app's own sentences before those are cited over: an extra overlay piece is an
 * entry of its sheet plan, and a palette's or a rig's name is written into the block describing it.
 * A name reading `[SEC:X]` was therefore a citation of a section no prompt has, and it threw out of a
 * render with no error boundary above it.
 *
 * **So the bracket is exchanged on the way in and restored on the way out**, by `generatePrompt`, which
 * is the one place all of that text enters. Telling the reader's words from the app's at each site that
 * composes the two is a rule every new sentence has to remember.
 */

/** A Unicode noncharacter, which no text interchange carries and so no reader types. */
const HELD_BRACKET = '\u{FDD0}';

/** `value` with the bracket held in every string it contains. A value holding none is returned itself. */
export function holdTypedText<T>(value: T): T {
  return held(value) as T;
}

/** The compiled prompt with every bracket {@link holdTypedText} held put back. */
export function releaseTypedText(prompt: string): string {
  return prompt.replaceAll(HELD_BRACKET, '[');
}

function held(value: unknown): unknown {
  if (typeof value === 'string') return value.replaceAll('[', HELD_BRACKET);
  if (Array.isArray(value)) {
    const items: readonly unknown[] = value;
    const next = items.map(held);
    return next.every((item, at) => item === items[at]) ? value : next;
  }
  if (typeof value !== 'object' || value === null) return value;
  const entries = Object.entries(value).map(([key, item]) => [key, item, held(item)] as const);
  return entries.every(([, item, next]) => item === next)
    ? value
    : Object.fromEntries(entries.map(([key, , next]) => [key, next]));
}
