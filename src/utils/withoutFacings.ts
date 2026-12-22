/**
 * An authored inventory line without the facings it ends on, as `viewsOf` and `atEachYaw` word them. A
 * brief and a caption each state the facings in words of their own.
 */
export function withoutFacings(line: string): string {
  return line.replace(/(?:: [^:]*|, at each of the yaws .*)$/, '');
}
