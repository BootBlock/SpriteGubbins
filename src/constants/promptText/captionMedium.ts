import type { RenderStyle } from '../../types/rendering.ts';

/**
 * The medium a structured caption names for each render style, in the short free text Ideogram's
 * schema asks for (“photograph”, “illustration”, “3D render”). `RENDER_STYLE_TEXT` says how the style
 * is drawn, and the caption states that beside this in `art_style`.
 */
export const CAPTION_MEDIUM: Readonly<Record<RenderStyle, string>> = {
  PIXEL_ART: 'pixel art',
  RETRO_PIXEL_ART: 'retro pixel art',
  PAINTED_2D: 'digital painting',
  CEL_SHADED: 'cel-shaded illustration',
  VECTOR_FLAT: 'flat vector illustration',
  HAND_DRAWN_INK: 'ink illustration',
  RENDERED_3D: '3D render',
  LOW_POLY_3D: 'low-poly 3D render',
  CLAY_RENDER: '3D clay render',
  SILHOUETTE_ONLY: 'solid silhouette illustration',
};
