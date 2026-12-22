/** What a brief does with the reader's exclusions: the things `--no` takes, and the rest in words. */
export interface ReaderExclusions {
  readonly negatives: readonly string[];
  readonly stated: readonly string[];
}

/** Words that place one thing against another, which `--no` cannot do: it names things to avoid. */
const RELATIONS =
  /\b(?:above|across|against|any|around|as|at|behind|below|beneath|beside|between|by|except|for|from|in|inside|into|of|on|only|other|outside|over|set|than|that|to|told|under|unless|where|with|within)\b/i;

/** One to three plain words, which is as much as an entry can hold and still name one thing. */
const NAMES_A_THING = /^\p{L}[\p{L}\p{N}’'-]*(?: \p{L}[\p{L}\p{N}’'-]*){0,2}$/u;

/**
 * The reader's exclusions, sorted by whether `--no` can state them.
 *
 * Midjourney's guidance is to describe what the image shows and leave what it does not show to `--no`,
 * which may read an entry word by word (`midjourneyFlags`). So a thing goes to the flag only where the
 * sheet asks for none of its words: `body` is the brief without the exclusions, and `reserved` the words
 * that would cost the sheet something the brief does not name. Every other exclusion is stated in the
 * reader's words, because a rewording could change what it rules out.
 */
export function readerExclusions(
  exclusions: string,
  body: string,
  reserved: readonly string[],
): ReaderExclusions {
  const wanted = new Set([...stemsOf(body), ...reserved.flatMap(stemsOf)]);
  const negatives: string[] = [];
  const stated: string[] = [];

  for (const clause of clausesOf(exclusions)) {
    if (RELATIONS.test(clause)) {
      stated.push(clause);
      continue;
    }
    for (const thing of clause.split(/,\s*(?:(?:and|or)\s+)?|\s+(?:and|or)\s+/)) {
      const safe = NAMES_A_THING.test(thing) && !stemsOf(thing).some((stem) => wanted.has(stem));
      if (thing !== '') (safe ? negatives : stated).push(safe ? thing.toLowerCase() : thing);
    }
  }
  return { negatives, stated };
}

/** The field as separate bans, each without the “No” that opens it. */
function clausesOf(exclusions: string): readonly string[] {
  return exclusions
    .split(/;\s*|(?:,\s*(?:(?:and|or)\s+)?|\s+(?:and|or)\s+)(?=(?:no|without|never|avoid)\s)/i)
    .map((clause) =>
      clause
        .trim()
        .replace(/\.$/, '')
        .replace(/^(?:no|without|never|avoid)\b\s*/i, ''),
    )
    .filter((clause) => clause !== '');
}

/** Each word of `text` in a form its singular and its plural share. */
function stemsOf(text: string): readonly string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).map((word) =>
    word
      .replace(/ies$/, 'y')
      .replace(/(?<=ch|sh|ss|x|z)es$/, '')
      .replace(/(?<=\p{L}{3})s$/u, ''),
  );
}
