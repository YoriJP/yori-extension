import tailwindcss from '@tailwindcss/vite';
import type { NormalizedOutputOptions, OutputBundle } from 'rollup';
import { defineConfig } from 'wxt';

/**
 * Chrome ignores @property rules inside shadow roots, so Tailwind's --tw-* variables
 * (shadows, rings, transforms) would have no initial values in the content overlay.
 * Tailwind already emits those defaults behind an @supports check for browsers without
 * @property support; make that block unconditional for the content script stylesheet.
 */
function shadowDomPropertyFallback() {
  return {
    name: 'shadow-dom-property-fallback',
    enforce: 'post' as const,
    generateBundle(_options: NormalizedOutputOptions, bundle: OutputBundle) {
      for (const [fileName, chunk] of Object.entries(bundle)) {
        if (!fileName.startsWith('content-scripts/') || !fileName.endsWith('.css')) continue;
        if (chunk.type !== 'asset' || typeof chunk.source !== 'string') continue;
        chunk.source = chunk.source.replace(
          /(@layer properties\s*\{\s*@supports\s*)[^{]+\{/,
          '$1(display: block) {',
        );
      }
    },
  };
}

/**
 * Custom Vite plugin to convert rem units to px.
 * This ensures consistent sizing in Shadow DOM regardless of the host page's root font-size.
 * Uses generateBundle hook to transform final CSS output after Tailwind processing.
 */
function remToPx() {
  return {
    name: 'rem-to-px',
    enforce: 'post' as const,
    generateBundle(_options: NormalizedOutputOptions, bundle: OutputBundle) {
      for (const fileName of Object.keys(bundle)) {
        const chunk = bundle[fileName];

        // Only process CSS files
        if (fileName.endsWith('.css') && chunk.type === 'asset') {
          const asset = chunk as { type: 'asset'; source: string | Uint8Array };
          if (typeof asset.source === 'string') {
            // Replace rem with px (1rem = 16px base)
            asset.source = asset.source.replace(
              /(-?\d*\.?\d+)rem/g,
              (_match: string, value: string) => {
                const px = Number.parseFloat(value) * 16;
                return `${px}px`;
              },
            );
          }
        }
      }
    },
  };
}

// See https://wxt.dev/api/config.html
export default defineConfig({
  outDir: 'dist',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Yori Translator',
    description: 'AI-powered translation at your fingertips',
    permissions: ['storage', 'activeTab', 'contextMenus', 'tts'],
    commands: {
      'translate-selection': {
        suggested_key: {
          default: 'Ctrl+Shift+Y',
          mac: 'Command+Shift+Y',
        },
        description: 'Translate selected text',
      },
    },
    web_accessible_resources: [
      {
        resources: ['icon/*.png'],
        matches: ['<all_urls>'],
      },
    ],
  },
  vite: () => ({
    plugins: [tailwindcss(), remToPx(), shadowDomPropertyFallback()],
  }),
});
