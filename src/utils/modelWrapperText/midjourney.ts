import { MIDJOURNEY_VERSION } from '../../constants/models.ts';
import type { AspectRatio } from '../../types/output.ts';
import type { RenderStyleSurface } from '../../types/rendering.ts';
import type { CategoryAssembly } from '../../types/subject.ts';

/** Midjourney's aspect flag for each sheet format. */
const ASPECT_FLAGS: Readonly<Record<AspectRatio, string>> = {
  WIDE_16_9: '--ar 16:9',
  TALL_9_16: '--ar 9:16',
  ULTRAWIDE_21_9: '--ar 21:9',
  SQUARE_1_1: '--ar 1:1',
};

/** What one sheet decides about the flags that end its Midjourney brief. */
export interface MidjourneyFlagFacts {
  readonly aspectRatio: AspectRatio;
  readonly assembly: CategoryAssembly;
  readonly surface: RenderStyleSurface;
  /** A frame or border is one of the sheet's components, so `--no` must not name one. */
  readonly frameIsAComponent: boolean;
  /** Characters are the sheet's components, so `--no` must not name text. */
  readonly letteringIsAComponent: boolean;
  /** The sheet asks for a shadow: a key light puts one on each form, or a square's subject casts one. */
  readonly shadowIsDrawn: boolean;
  /** The reader's own exclusions that `--no` can state (`readerExclusions`). */
  readonly readerNegatives: readonly string[];
}

/**
 * The flags that end a Midjourney V9 brief: the aspect ratio, the version, and how it is drawn.
 *
 * **`--ar`** takes whole numbers: “--ar cannot contain decimals. Use 139:100 instead of 1.39:1.” The
 * Version page's chart gives V9 a maximum ratio of 14:1, or 4:1 for HD, and 21:9 is inside both.
 * **`--raw`** and **`--s 50`** keep the drawing literal. “The default value for stylize is 100, and you
 * can adjust it anywhere between 0 and 1000 with the latest Midjourney versions”, so 50 is half the
 * default: a layout brief gains nothing from stylisation.
 * https://docs.midjourney.com/hc/en-us/articles/31894244298125-Aspect-Ratio
 * https://docs.midjourney.com/hc/en-us/articles/32196176868109-Stylize
 * https://docs.midjourney.com/hc/en-us/articles/32634113811853-Raw
 *
 * **`--thinking` and `--hd` are left out, because the reader pays for them.** On V9 the two together
 * raise one prompt from about 1 minute of GPU time to 3.5, so the target's description offers them and
 * states the cost.
 *
 * `--thinking` is “a mode that puts more intelligence into how your images are created”, and the same
 * page says that it “works much like the V8.2 "Thinking" Rerun option”. That rerun “spots where it
 * might have missed your prompt (such as objects, layout, anatomy, or text)”: a missed object and a
 * wrong layout are the two ways a sprite sheet fails. `--hd` doubles the pixels each way (16:9 is
 * 2912 x 1632, not 1456 x 816), so each component has four times the pixels. “HD is compatible with
 * versions 8.1 and later.”
 * https://docs.midjourney.com/hc/en-us/articles/32016412137741-GPU-Speed-Fast-Relax-Turbo
 * https://docs.midjourney.com/hc/en-us/articles/32199405667853-Version
 * https://docs.midjourney.com/hc/en-us/articles/33329329805581-Modifying-Your-Creations
 * https://docs.midjourney.com/hc/en-us/articles/35577175650957-Resolution
 *
 * **`--no` is read one word at a time, so every word of every entry must be safe alone.**
 * “Midjourney's moderation system reads every word you add to the --no parameter independently.” No
 * page says how V9 draws an entry of two words, and the chart marks multi-prompt weights unavailable
 * in V9, so an entry stays only where the sheet asks for none of its words:
 * - `background` is never an entry, alone or inside one. The sheet is keyed on its background colour,
 *   and a sheet that loses the key cannot be cut apart.
 * - `text, labels` leave where characters are the components, and `frame, border` where a frame is one.
 * - `cast shadow` leaves where the sheet asks for a shadow, because one word of it is a bare `shadow`.
 * - The category's assembly terms lead, and the render style's surface terms follow. Each list is held
 *   clear of what its own sheets ask for (`categoryAssembly.test.ts`, `renderStyleSurface.test.ts`).
 * - The reader's exclusions come last, already sorted by `readerExclusions`.
 * An entry is listed once, whichever list names it first.
 * https://docs.midjourney.com/hc/en-us/articles/32173351982093-No
 */
export function midjourneyFlags({
  aspectRatio,
  assembly,
  surface,
  frameIsAComponent,
  letteringIsAComponent,
  shadowIsDrawn,
  readerNegatives,
}: MidjourneyFlagFacts): string {
  const negatives = new Set([
    ...assembly.negatives,
    ...(letteringIsAComponent ? [] : ['text', 'labels']),
    ...(shadowIsDrawn ? [] : ['cast shadow']),
    ...surface.negatives,
    ...(frameIsAComponent ? [] : ['frame', 'border']),
    ...readerNegatives,
  ]);
  return `${ASPECT_FLAGS[aspectRatio]} ${MIDJOURNEY_VERSION} --raw --s 50 --no ${[...negatives].join(', ')}`;
}
