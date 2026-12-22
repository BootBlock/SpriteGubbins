/**
 * The highest alpha that is always trace: a pixel at or below it is empty wherever it is.
 *
 * Some models that return true alpha leave a haze of it in a sheet's empty areas. Google's guide for
 * Gemini image generation states the range (https://aistudio.google.com/docs/image-generation):
 * "Empty areas can contain trace pixels with alpha values between `1` and `5`." At this alpha a
 * pixel covers 2% of what is behind it, and a browser rounds its channels to steps of 51 or more, so
 * neither its presence nor its colour says anything about the artwork.
 */
export const TRACE_ALPHA_CEILING = 5;

/**
 * The alpha from which a pixel is artwork wherever it is. Between {@link TRACE_ALPHA_CEILING} and
 * this, a pixel is artwork only as the faint end of a soft edge — see `clearTraceAlpha`.
 *
 * The same guide's figure: "When computing tight bounding boxes or slicing sprite sheets, treat
 * `alpha < 16` as empty." It is not `COVERAGE_FLOOR`, which is higher and answers another question:
 * whether a pixel's *colour* can be trusted, not whether the pixel is there.
 */
export const ARTWORK_ALPHA_FLOOR = 16;
