/**
 * Values for UI injected into the host page DOM, where the CSS variables from
 * entrypoints/styles.css aren't available. Keep in sync with those tokens.
 */

export const colors = {
  accent: {
    DEFAULT: 'oklch(0.6824 0.1479 248.89)',
    foreground: 'oklch(0.9848 0 none)',
    glow: 'oklch(0.6824 0.1479 248.89 / 0.35)',
  },
} as const;

export const zIndex = {
  overlay: 2147483647,
} as const;
