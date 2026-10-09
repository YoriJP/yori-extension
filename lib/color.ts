export type ColorTheme = 'light' | 'dark';

/** Reads a computed `rgb()`/`rgba()` color. Returns null for colors that are unreadable or nearly transparent. */
function parseOpaqueRgb(color: string): [number, number, number] | null {
  const match = color.match(
    /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)/,
  );
  if (!match) return null;
  const [, r, g, b, alpha, percent] = match;
  const opacity = alpha === undefined ? 1 : Number(alpha) / (percent ? 100 : 1);
  if (opacity < 0.5) return null;
  return [Number(r), Number(g), Number(b)];
}

function linearize(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Whether a background color reads as a light or dark theme, or null if it lets what is behind it show. */
export function themeOfBackground(color: string): ColorTheme | null {
  const rgb = parseOpaqueRgb(color);
  if (!rgb) return null;
  const [r, g, b] = rgb.map(linearize);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Mid-gray (~0.18) is where black and white text have equal contrast.
  return luminance < 0.18 ? 'dark' : 'light';
}
