/**
 * Design tokens for the floating icon (thumb) in content script.
 * Uses inline styles for shadow DOM reliability.
 */

export const colors = {
  surface: {
    light: 'oklch(1 0 none)',
  },
} as const;

export const radius = {
  sm: '6px',
} as const;

export const shadows = {
  float: '0 4px 12px oklch(0 0 none / 0.15)',
} as const;

export const zIndex = {
  overlay: 2147483647,
} as const;
