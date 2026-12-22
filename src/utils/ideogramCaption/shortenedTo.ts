/**
 * `text` cut to at most `length` characters, between words, or `''` where not one word fits.
 *
 * No mark says that it was cut, because the caption's reader is a generator and an ellipsis is
 * something it may draw.
 */
export function shortenedTo(text: string, length: number): string {
  if (text.length <= length) return text;
  const end = text.lastIndexOf(' ', length);
  return end <= 0 ? '' : text.slice(0, end).replace(/[\s,;:—–-]+$/, '');
}
