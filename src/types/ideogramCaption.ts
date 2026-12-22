/**
 * A box on the sheet as Ideogram reads one: `[y_min, x_min, y_max, x_max]`, whole numbers from 0 to
 * 1000 on each axis with the origin at the top left. The vertical figure comes first.
 */
export type CaptionBox = readonly [yMin: number, xMin: number, yMax: number, xMax: number];

/**
 * One component. The keys are declared in the order the vendor's training captions write them, which
 * is the order they are built in and so the order `JSON.stringify` emits.
 */
export type CaptionElement =
  | { readonly type: 'obj'; readonly bbox: CaptionBox; readonly desc: string }
  | { readonly type: 'text'; readonly bbox: CaptionBox; readonly text: string; readonly desc: string };

/** How the sheet is drawn. A key with nothing to state is left out rather than sent empty. */
export interface CaptionStyle {
  readonly aesthetics: string;
  readonly lighting?: string;
  readonly medium: string;
  readonly art_style: string;
  /** At most sixteen uppercase `#RRGGBB` values. */
  readonly color_palette?: readonly string[];
}

/** The structured prompt Ideogram 4.0 and later read in place of prose. */
export interface IdeogramCaption {
  readonly high_level_description: string;
  readonly style_description: CaptionStyle;
  readonly compositional_deconstruction: {
    readonly background: string;
    readonly elements: readonly CaptionElement[];
  };
}
