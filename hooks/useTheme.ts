import type { Settings } from '@/lib/types';
import { useLayoutEffect } from 'react';

const darkScheme = '(prefers-color-scheme: dark)';

/** Applies the theme setting to `target` (the document root by default), following the OS when set to system. */
export function useTheme(theme: Settings['theme'], target?: HTMLElement | null) {
  useLayoutEffect(() => {
    const element = target ?? document.documentElement;
    const media = window.matchMedia(darkScheme);

    const apply = () => {
      const resolved = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme;
      element.dataset.yoriTheme = resolved;
      element.style.colorScheme = resolved;
    };

    apply();
    if (theme !== 'system') return;

    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme, target]);
}
