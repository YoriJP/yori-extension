/**
 * Design tokens for the floating icon (thumb) in content script.
 * Uses inline styles for shadow DOM reliability.
 */

export const colors = {
  surface: {
    light: '#ffffff',
  },
} as const;

export const radius = {
  sm: '6px',
} as const;

export const shadows = {
  float: '0 4px 12px rgb(0 0 0 / 0.15)',
} as const;

export const zIndex = {
  overlay: 2147483647,
} as const;
