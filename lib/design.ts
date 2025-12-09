/**
 * Design tokens for consistent styling across the extension.
 * Uses inline styles for shadow DOM reliability.
 */

export const colors = {
  surface: {
    light: 'oklch(1 0 none)',
  },
  accent: {
    DEFAULT: '#60a5fa',  // Blue-400
    hover: '#3b82f6',    // Blue-500
    foreground: '#ffffff',
  },
  background: {
    DEFAULT: '#18181b',  // zinc-900
    surface: '#27272a',  // zinc-800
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
