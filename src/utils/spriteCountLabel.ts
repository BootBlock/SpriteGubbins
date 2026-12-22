/**
 * `1 sprite`, `12 sprites`, or `18 sprites in 14 pieces` where the download joins some or leaves some
 * out.
 *
 * Both figures, because a count beside this one judges the pieces against what was asked for, while
 * the preview draws a box round every sprite. The Sprites panel and the atlas modal both state it, in
 * the same words.
 */
export function spriteCountLabel(sprites: number, pieces: number): string {
  const found = `${String(sprites)} ${sprites === 1 ? 'sprite' : 'sprites'}`;
  if (pieces === sprites) return found;
  return `${found} in ${String(pieces)} ${pieces === 1 ? 'piece' : 'pieces'}`;
}
