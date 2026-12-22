/** What each section the app's prose cites is called in a brief, which has no numbered sections. */
const CITED: Readonly<Record<string, string>> = {
  SUBJECT: 'the subject',
  INVENTORY: 'the component list',
  CAMERA: 'the camera',
  STYLE: 'the style',
};

/**
 * The app's own prose as plain running text: no emphasis marks, no line breaks, and no citation of a
 * numbered section. Never called on the reader's text, where each of those is theirs.
 */
export function briefProse(text: string): string {
  return text
    .replace(/section \[SEC:([A-Z_]+)\]/g, (_, name: string) => CITED[name] ?? 'the sheet')
    .replaceAll('*', '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** `parts` as consecutive sentences, the empty ones left out and each closed by one full stop. */
export function briefSentences(parts: readonly string[]): string {
  return parts
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .map((part) => (/[.!?]$/.test(part) ? part : `${part}.`))
    .join(' ');
}
