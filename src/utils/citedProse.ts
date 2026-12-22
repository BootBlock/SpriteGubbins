/**
 * The app's own prose for a prompt that has no numbered sections: each `section [SEC:X]` citation becomes
 * the words `cited` gives for it, or `otherwise`, and the text runs on one line.
 *
 * A brief and a caption are both written from the specification's sentences, and neither has a section
 * for a citation to name. Each gives its own words for where a fact is now stated.
 */
export function citedProse(text: string, cited: Readonly<Record<string, string>>, otherwise: string): string {
  return text
    .replace(/section \[SEC:([A-Z_]+)\]/g, (_, name: string) => cited[name] ?? otherwise)
    .replace(/\s+/g, ' ')
    .trim();
}
