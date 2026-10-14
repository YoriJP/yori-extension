import { CONTAINER_ID, INNER_ID } from './constants';

const TAILWIND_LINK_SELECTOR = 'link[data-yori-style="tailwind"]';

function applyShadowStyles(shadow: ShadowRoot) {
  if (!shadow.querySelector(TAILWIND_LINK_SELECTOR)) {
    const tailwindLink = document.createElement('link');
    tailwindLink.rel = 'stylesheet';
    tailwindLink.dataset.yoriStyle = 'tailwind';
    tailwindLink.href = browser.runtime.getURL(
      'content-scripts/content.css' as import('wxt/browser').PublicPath,
    );
    // A failed load leaves no sheet and fires no more events, so record that it finished either way.
    const settle = () => {
      tailwindLink.dataset.settled = '';
    };
    tailwindLink.addEventListener('load', settle, { once: true });
    tailwindLink.addEventListener('error', settle, { once: true });
    shadow.appendChild(tailwindLink);
  }

  if (!shadow.querySelector('style[data-yori-style="base"]')) {
    const baseStyle = document.createElement('style');
    baseStyle.dataset.yoriStyle = 'base';
    baseStyle.textContent = `
      :host {
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      }
      * {
        box-sizing: border-box;
      }
    `;
    shadow.appendChild(baseStyle);
  }
}

export function getContainer(): HTMLDivElement {
  const existing = document.getElementById(CONTAINER_ID) as HTMLDivElement | null;
  if (existing) {
    return existing;
  }

  const container = document.createElement('div');
  container.id = CONTAINER_ID;

  const shadow = container.attachShadow({ mode: 'open' });
  applyShadowStyles(shadow);

  const inner = document.createElement('div');
  inner.id = INNER_ID;
  // The stylesheet loads after the overlay first renders; until then everything would flash unstyled.
  inner.style.visibility = 'hidden';
  shadow.appendChild(inner);

  document.body.appendChild(container);
  whenStylesLoaded().then(() => inner.style.removeProperty('visibility'));

  // Keep page handlers (e.g. YouTube's "k"/"f" shortcuts) from reacting to input inside the overlay.
  const stopEvents = [
    'keydown',
    'keyup',
    'keypress',
    'mousedown',
    'mouseup',
    'pointerdown',
    'pointerup',
    'touchstart',
    'touchend',
  ] as const;

  for (const eventName of stopEvents) {
    container.addEventListener(eventName, (event) => {
      event.stopPropagation();
    });
  }

  return container;
}

/** Resolves once the overlay's stylesheet has loaded, or failed to. */
export function whenStylesLoaded(): Promise<void> {
  const link = getContainer().shadowRoot?.querySelector<HTMLLinkElement>(TAILWIND_LINK_SELECTOR);
  if (!link || link.sheet || 'settled' in link.dataset) return Promise.resolve();
  return new Promise((resolve) => {
    link.addEventListener('load', () => resolve(), { once: true });
    link.addEventListener('error', () => resolve(), { once: true });
  });
}

export function getInnerContainer(): HTMLDivElement {
  const container = getContainer();
  return container.shadowRoot?.querySelector(`#${INNER_ID}`) as HTMLDivElement;
}

export function isEventInsideContainer(event: Event): boolean {
  const container = document.getElementById(CONTAINER_ID);
  if (!container) return false;
  return event.composedPath().some((el) => el === container);
}
