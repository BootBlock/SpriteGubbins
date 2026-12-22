import type { OutputConfig } from '../types/output.ts';
import type { SubjectCategory, SubjectDefinition } from '../types/subject.ts';
import { generatePrompt } from '../utils/promptCompiler.ts';

/** A Midjourney brief taken apart, as the tests of one read it. */
export interface BriefParts {
  /** Every paragraph, in order. The flags are the last. */
  readonly paragraphs: readonly string[];
  /** The component list, one line to an entry, without the sentence that opens it. */
  readonly lines: readonly string[];
  /** The last paragraph, which is the flags. */
  readonly flags: string;
  /** The entries of the `--no` flag, split on the comma so that a two-word entry stays one entry. */
  readonly negatives: readonly string[];
}

/** The sentence that opens the component list, which names the count a second time. */
const LIST_OPENING = /^The \d+ components?, from left to right and then from top to bottom:\n/;

/** The brief `generatePrompt` writes for Midjourney from one studio state, whatever target is stored. */
export function briefFor(
  category: SubjectCategory,
  subject: SubjectDefinition,
  output: OutputConfig,
): string {
  return generatePrompt(category, subject, { ...output, targetModel: 'MIDJOURNEY' });
}

/**
 * The parts of `brief`, read back off its text.
 *
 * Read from the text and not from the modules that write it, so a test that uses this fails when the
 * brief a reader copies has lost its list or its flags.
 */
export function briefParts(brief: string): BriefParts {
  const paragraphs = brief.split('\n\n');
  const list = paragraphs.find((paragraph) => LIST_OPENING.test(paragraph));
  if (list === undefined) throw new Error('The brief should hold a component list.');
  const flags = paragraphs.at(-1) ?? '';
  const [, negated] = flags.split(' --no ');
  return { paragraphs, lines: list.split('\n').slice(1), flags, negatives: negated?.split(', ') ?? [] };
}
