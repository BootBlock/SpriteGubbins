import { citedProse } from '../citedProse.ts';

/** What each section the app's prose cites is called in a caption, which has no numbered sections. */
const CITED: Readonly<Record<string, string>> = {
  SUBJECT: 'the subject description',
  INVENTORY: 'the element list',
};

/**
 * The app's own prose made fit for a JSON string: no emphasis marks, no line breaks, and no citation of
 * a numbered section. Never called on the reader's text, where each of those is theirs.
 */
export function captionProse(text: string): string {
  return citedProse(text.replaceAll('**', ''), CITED, 'this caption');
}
