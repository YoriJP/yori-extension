export type ColorTheme = 'light' | 'dark';

/** sRGB channels 0–255 and alpha 0–1. */
export type Rgba = [number, number, number, number];

function linearize(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Whether a background reads as a light or dark theme, or null if it mostly lets what's behind it show. */
export function themeOfRgba([r, g, b, alpha]: Rgba): ColorTheme | null {
  if (alpha < 0.5) return null;
  const luminance = 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
  // Mid-gray (~0.18) is where black and white text have equal contrast.
  return luminance < 0.18 ? 'dark' : 'light';
}

let pixel: CanvasRenderingContext2D | null = null;

/**
 * Converts any CSS color, including oklch(), lab(), and color(), to sRGB by letting the browser paint
 * it, so new color syntaxes need no parser here.
 */
export function readRgba(color: string): Rgba {
  pixel ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!pixel) return [0, 0, 0, 0];
  pixel.clearRect(0, 0, 1, 1);
  // An unparseable color leaves fillStyle unchanged, so reset it first.
  pixel.fillStyle = 'transparent';
  pixel.fillStyle = color;
  pixel.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = pixel.getImageData(0, 0, 1, 1).data;
  return [r, g, b, a / 255];
}
