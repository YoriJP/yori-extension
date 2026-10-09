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
  manifest: ({ browser }) => ({
    name: 'Yori',
    description: 'AI-powered translation at your fingertips',
    // Firefox has no tts API; Yori falls back to the browser's speech synthesis there.
    // unlimitedStorage keeps the browser from evicting the IndexedDB that holds API keys.
    permissions: [
      'storage',
      'unlimitedStorage',
      'activeTab',
      'contextMenus',
      ...(browser === 'firefox' ? [] : ['tts']),
    ],
    // Background message handlers return promises, which Chrome supports from 148.
    ...(browser !== 'firefox' && { minimum_chrome_version: '148' }),
    commands: {
      'translate-selection': {
        // Firefox on macOS opens Downloads with Cmd+Shift+Y and may take the shortcut first.
        suggested_key:
          browser === 'firefox'
            ? { default: 'Alt+Shift+Y' }
            : { default: 'Ctrl+Shift+Y', mac: 'Command+Shift+Y' },
        description: 'Translate selected text',
      },
      'polish-selection': {
        // Firefox opens a private window with Cmd/Ctrl+Shift+P.
        suggested_key:
          browser === 'firefox'
            ? { default: 'Alt+Shift+P' }
            : { default: 'Ctrl+Shift+P', mac: 'Command+Shift+P' },
        description: 'Polish selected text',
      },
      'summarize-page': {
        suggested_key:
          browser === 'firefox'
            ? { default: 'Alt+Shift+U' }
            : { default: 'Ctrl+Shift+U', mac: 'Command+Shift+U' },
        description: 'Summarize this page',
      },
      // No suggested key: Chrome allows four, and this one is rarely needed.
      'toggle-rail': {
        description: 'Show or hide the quick action rail on this site',
      },
    },
    web_accessible_resources: [
      {
        resources: ['icon/*.png'],
        matches: ['<all_urls>'],
      },
    ],
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          // Permanent once the add-on is signed on addons.mozilla.org.
          id: 'yori-extension@yorijp',
          strict_min_version: '140.0',
          // Firefox checks this for new signed builds; the release workflow attaches it to each release.
          // Only self-hosted add-ons may set it: remove it if Yori is ever listed on addons.mozilla.org.
          update_url:
            'https://github.com/YoriJP/yori-extension/releases/latest/download/updates.json',
          // Selected text, page content, and the user's API key go to the AI provider they configure.
          data_collection_permissions: { required: ['websiteContent', 'authenticationInfo'] },
        },
        gecko_android: { strict_min_version: '142.0' },
      },
    }),
  }),
  vite: () => ({
    plugins: [tailwindcss(), remToPx(), shadowDomPropertyFallback()],
  }),
});
