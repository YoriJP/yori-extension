import { zIndex } from '@/lib/design';
import { CONTAINER_ID, INNER_ID } from './constants';

function applyShadowStyles(shadow: ShadowRoot) {
  if (!shadow.querySelector('link[data-yori-style="tailwind"]')) {
    const tailwindLink = document.createElement('link');
    tailwindLink.rel = 'stylesheet';
    tailwindLink.dataset.yoriStyle = 'tailwind';
    tailwindLink.href = browser.runtime.getURL(
      'content-scripts/content.css' as import('wxt/browser').PublicPath,
    );
    shadow.appendChild(tailwindLink);
  }

  if (!shadow.querySelector('style[data-yori-style="base"]')) {
    const baseStyle = document.createElement('style');
    baseStyle.dataset.yoriStyle = 'base';
    baseStyle.textContent = `
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap');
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
  container.style.zIndex = String(zIndex.overlay);

  const shadow = container.attachShadow({ mode: 'open' });
  applyShadowStyles(shadow);

  const inner = document.createElement('div');
  inner.id = INNER_ID;
  shadow.appendChild(inner);

  document.body.appendChild(container);

  const stopEvents = [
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

export function getInnerContainer(): HTMLDivElement {
  const container = getContainer();
  return container.shadowRoot?.querySelector(`#${INNER_ID}`) as HTMLDivElement;
}

export function isEventInsideContainer(event: Event): boolean {
  const container = document.getElementById(CONTAINER_ID);
  if (!container) return false;
  return event.composedPath().some((el) => el === container);
}
