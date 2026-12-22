import type { SpriteBox, SpriteSegmentation } from '../types/quantiser.ts';

/**
 * The eighteen sprites `test_sprites/icons_fullbleed.png` segments into, in reading order.
 *
 * Written out because a component test cannot read the sheet: `src/` is checked without Node's types.
 * `tests/overlay-sheet-full-bleed.test.ts` reads them off the sheet and holds this list to them. The
 * second tier mark is two of the boxes and the fourth is four, so they are fourteen pieces.
 */
const BOXES: readonly SpriteBox[] = [
  { left: 61, top: 69, width: 217, height: 208, pixels: 44886 },
  { left: 366, top: 67, width: 214, height: 213, pixels: 25374 },
  { left: 669, top: 69, width: 220, height: 214, pixels: 23600 },
  { left: 1084, top: 69, width: 111, height: 112, pixels: 10116 },
  { left: 54, top: 357, width: 227, height: 221, pixels: 31097 },
  { left: 375, top: 500, width: 67, height: 65, pixels: 2926 },
  { left: 676, top: 502, width: 65, height: 65, pixels: 2895 },
  { left: 753, top: 502, width: 66, height: 65, pixels: 2892 },
  { left: 984, top: 437, width: 143, height: 130, pixels: 8569 },
  { left: 86, top: 699, width: 66, height: 66, pixels: 2866 },
  { left: 86, top: 776, width: 66, height: 66, pixels: 2875 },
  { left: 166, top: 699, width: 66, height: 66, pixels: 2844 },
  { left: 166, top: 776, width: 66, height: 66, pixels: 2851 },
  { left: 352, top: 631, width: 242, height: 246, pixels: 25977 },
  { left: 699, top: 662, width: 161, height: 200, pixels: 25384 },
  { left: 980, top: 653, width: 216, height: 217, pixels: 13446 },
  { left: 58, top: 949, width: 223, height: 221, pixels: 38554 },
  { left: 362, top: 948, width: 218, height: 221, pixels: 23972 },
];

export const FULL_BLEED_OVERLAY = {
  kind: 'SEGMENTED',
  boxes: BOXES,
  specks: 0,
  width: 1254,
} as const satisfies SpriteSegmentation;
