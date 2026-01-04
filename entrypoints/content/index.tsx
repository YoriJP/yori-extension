import './style.css';
import ReactDOM from 'react-dom/client';
import { DraggableYoriCard } from '@/components/DraggableYoriCard';
import { DraggableSummarizeCard } from '@/components/DraggableSummarizeCard';
import { FloatingSummarizeButton } from '@/components/FloatingSummarizeButton';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { YouTubeSummarizeButton } from '@/components/YouTubeSummarizeButton';
import { getSettings } from '@/lib/storage';
import { zIndex } from '@/lib/design';
import { isYouTubePage, extractVideoId } from '@/lib/content';

const CONTAINER_ID = 'yori-translator-container';
const THUMB_ID = 'yori-translator-thumb';
const YT_BUTTON_ID = 'yori-yt-summarize-button';
const FAB_WRAPPER_ID = 'yori-fab-wrapper';
const THUMB_SIZE = 24;
const CARD_OFFSET = 8;

let root: ReactDOM.Root | null = null;
let stylesLoaded = false;

function getContainer(): HTMLDivElement {
  let container = document.getElementById(CONTAINER_ID) as HTMLDivElement;
  if (!container) {
    container = document.createElement('div');
    container.id = CONTAINER_ID;
    container.style.zIndex = String(zIndex.overlay);
    const shadow = container.attachShadow({ mode: 'open' });

    if (!stylesLoaded) {
      const tailwindLink = document.createElement('link');
      tailwindLink.rel = 'stylesheet';
      tailwindLink.href = browser.runtime.getURL('content-scripts/content.css' as import('wxt/browser').PublicPath);
      shadow.appendChild(tailwindLink);
      stylesLoaded = true;
    }
    
    // Add base styles for shadow DOM
    const baseStyle = document.createElement('style');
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

    const inner = document.createElement('div');
    inner.id = 'yori-inner';
    shadow.appendChild(inner);

    document.body.appendChild(container);

    const stopEvents = ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend'] as const;
    stopEvents.forEach((eventName) => {
      container.addEventListener(eventName, (event) => {
        event.stopPropagation();
      });
    });
  }
  return container;
}

function getInnerContainer(): HTMLDivElement {
  const container = getContainer();
  // Use querySelector instead of getElementById (getElementById not available on ShadowRoot)
  return container.shadowRoot!.querySelector('#yori-inner') as HTMLDivElement;
}

function createThumb(): HTMLDivElement {
  const inner = getInnerContainer();
  let thumb = inner.querySelector(`#${THUMB_ID}`) as HTMLDivElement;

  if (!thumb) {
    thumb = document.createElement('div');
    thumb.id = THUMB_ID;

    // Use inline styles for shadow DOM reliability
    thumb.style.position = 'absolute';
    thumb.style.zIndex = String(zIndex.overlay);
    thumb.style.cursor = 'pointer';
    thumb.style.userSelect = 'none';
    thumb.style.width = `${THUMB_SIZE}px`;
    thumb.style.height = `${THUMB_SIZE}px`;
    thumb.style.visibility = 'hidden';

    // Use the extension icon image (32px for better clarity at 24px display)
    const img = document.createElement('img');
    img.src = browser.runtime.getURL('icon/32.png' as import('wxt/browser').PublicPath);
    img.style.display = 'block';
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.filter = 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))';
    thumb.appendChild(img);

    thumb.addEventListener('mousemove', (e) => e.stopPropagation());

    inner.appendChild(thumb);
  }

  attachThumbClickHandler(thumb);

  return thumb;
}

function attachThumbClickHandler(thumb: HTMLDivElement) {
  if (thumb.dataset.handlersBound === 'true') return;

  thumb.addEventListener('click', (event) => {
    const text = thumb.dataset.text ?? '';
    if (!text) return;

    event.preventDefault();
    event.stopPropagation();
    hideThumb();
    const rect = thumb.getBoundingClientRect();
    showCard(text, rect.left, rect.top);
  });

  thumb.dataset.handlersBound = 'true';
}

function showThumb(pageX: number, pageY: number, selectedText: string) {
  const thumb = createThumb();

  // Position using page coordinates (includes scroll offset)
  const posX = pageX + CARD_OFFSET;
  const posY = pageY + CARD_OFFSET;

  thumb.style.left = `${posX}px`;
  thumb.style.top = `${posY}px`;
  thumb.style.visibility = 'visible';
  thumb.style.opacity = '1';
  thumb.dataset.text = selectedText;
}

function hideThumb() {
  const inner = getInnerContainer();
  const thumb = inner.querySelector(`#${THUMB_ID}`) as HTMLDivElement;
  if (thumb) {
    thumb.style.visibility = 'hidden';
  }
}

function showCard(
  text: string,
  x: number,
  y: number,
  initialMode?: 'translate' | 'polish' | 'summarize',
  autoStartSummarize?: boolean
) {
  const inner = getInnerContainer();

  hideCard();
  hideFAB();

  const wrapper = document.createElement('div');

  wrapper.id = 'yori-card-wrapper';
  inner.appendChild(wrapper);

  root = ReactDOM.createRoot(wrapper);
  root.render(
    <ErrorBoundary>
      <DraggableYoriCard
        initialText={text}
        initialX={x}
        initialY={y}
        initialMode={initialMode}
        autoStartSummarize={autoStartSummarize}
        onClose={hideCard}
        onOpenSettings={() => {
          hideCard();
          browser.runtime.sendMessage({ type: 'open-options-page' });
        }}
      />
    </ErrorBoundary>
  );
}

function hideCard() {
  if (root) {
    root.unmount();
    root = null;
  }

  const inner = getInnerContainer();
  const wrapper = inner.querySelector('#yori-card-wrapper');
  if (wrapper) {
    wrapper.remove();
  }
  
  // Show FAB if no other cards are open
  if (!inner.querySelector('#yori-summarize-card-wrapper')) {
    showFAB();
  }
}

function hideFAB() {
  const inner = getInnerContainer();
  const wrapper = inner.querySelector(`#${FAB_WRAPPER_ID}`) as HTMLElement;
  if (wrapper) wrapper.style.display = 'none';
}

function showFAB() {
  const inner = getInnerContainer();
  const wrapper = inner.querySelector(`#${FAB_WRAPPER_ID}`) as HTMLElement;
  if (wrapper) wrapper.style.display = 'block';
}

async function handleSelection(e: MouseEvent) {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) return;

  const selectedText = selection.toString().trim();
  if (selectedText.length === 0) return;

  const settings = await getSettings();
  if (!settings.showIconOnSelection) return;

  showThumb(e.pageX, e.pageY, selectedText);
}

function handleMouseDown(e: MouseEvent) {
  const container = document.getElementById(CONTAINER_ID);
  if (!container) return;

  const path = e.composedPath();
  const isInsideContainer = path.some((el) => el === container);

  if (!isInsideContainer) {
    hideThumb();
    hideCard();
    hideSummarizeCard();
  }
}

browser.runtime.onMessage.addListener((message) => {
  if (message.type === 'translate-selection') {
    const selection = window.getSelection();
    const selectedText = selection?.toString().trim() || '';

    if (selectedText) {
      let x = 100;
      let y = 100;
      
      try {
        const range = selection?.getRangeAt(0);
        const rect = range?.getBoundingClientRect();
        // Only use rect if it has valid dimensions (not collapsed/empty)
        if (rect && (rect.width > 0 || rect.height > 0)) {
          x = rect.left + rect.width / 2;
          y = rect.bottom + 8;
        } else {
          // Fallback: center of viewport
          x = window.innerWidth / 2 - 240;
          y = window.innerHeight / 3;
        }
      } catch {
        // Selection might be invalid, use center fallback
        x = window.innerWidth / 2 - 240;
        y = window.innerHeight / 3;
      }
      
      showCard(selectedText, x, y);
    }
  }
  
  if (message.type === 'summarize-page') {
    showCardWithSummarize();
  }
});

// Summarize card (clean, focused UI for page summarization)
let summarizeCardRoot: ReactDOM.Root | null = null;

function showSummarizeCard() {
  const inner = getInnerContainer();
  
  hideSummarizeCard();
  hideCard();
  hideFAB();
  
  const wrapper = document.createElement('div');
  wrapper.id = 'yori-summarize-card-wrapper';
  inner.appendChild(wrapper);
  
  const x = window.innerWidth / 2 - 210;
  const y = window.innerHeight / 4;
  
  summarizeCardRoot = ReactDOM.createRoot(wrapper);
  summarizeCardRoot.render(
    <ErrorBoundary>
      <DraggableSummarizeCard
        initialX={x}
        initialY={y}
        onClose={hideSummarizeCard}
      />
    </ErrorBoundary>
  );
}

function hideSummarizeCard() {
  if (summarizeCardRoot) {
    summarizeCardRoot.unmount();
    summarizeCardRoot = null;
  }
  
  const inner = getInnerContainer();
  const wrapper = inner.querySelector('#yori-summarize-card-wrapper');
  if (wrapper) {
    wrapper.remove();
  }

  // Show FAB if no other cards are open
  if (!inner.querySelector('#yori-card-wrapper')) {
    showFAB();
  }
}

// Floating action button
let fabRoot: ReactDOM.Root | null = null;

function injectFloatingButton() {
  const inner = getInnerContainer();
  
  // Don't inject if already exists
  if (inner.querySelector(`#${FAB_WRAPPER_ID}`)) return;
  
  // Don't inject on extension pages or localhost
  const url = window.location.href;
  if (
    url.startsWith('chrome://') ||
    url.startsWith('chrome-extension://') ||
    url.startsWith('moz-extension://') ||
    url.startsWith('about:') ||
    url.includes('localhost') ||
    url.includes('127.0.0.1')
  ) {
    return;
  }
  
  const wrapper = document.createElement('div');
  wrapper.id = FAB_WRAPPER_ID;
  
  // Hide FAB if any card is already open (prevents overlap during delayed injection)
  const hasOpenCard = inner.querySelector('#yori-card-wrapper') || inner.querySelector('#yori-summarize-card-wrapper');
  if (hasOpenCard) {
    wrapper.style.display = 'none';
  }
  
  inner.appendChild(wrapper);
  
  fabRoot = ReactDOM.createRoot(wrapper);
  fabRoot.render(
    <ErrorBoundary>
      <FloatingSummarizeButton onClick={showSummarizeCard} onClose={removeFloatingButton} />
    </ErrorBoundary>
  );
}

function removeFloatingButton() {
  if (fabRoot) {
    fabRoot.unmount();
    fabRoot = null;
  }
  
  const inner = getInnerContainer();
  const wrapper = inner.querySelector(`#${FAB_WRAPPER_ID}`);
  if (wrapper) {
    wrapper.remove();
  }
}

// YouTube integration
let ytButtonRoot: ReactDOM.Root | null = null;

function showCardWithSummarize() {
  // Use the new clean summarize card for YouTube
  showSummarizeCard();
}

function injectYouTubeButton() {
  if (!isYouTubePage()) return;
  if (document.getElementById(YT_BUTTON_ID)) return;

  // Strategy: Try multiple injection points with priority order
  const injectionStrategies = [
    // Strategy 1: Insert after subscribe button area
    () => {
      const ownerContainer = document.querySelector('#owner');
      if (ownerContainer) {
        const container = document.createElement('div');
        container.id = YT_BUTTON_ID;
        container.style.display = 'flex';
        container.style.alignItems = 'center';
        container.style.marginLeft = '12px';
        ownerContainer.appendChild(container);
        return container;
      }
      return null;
    },
    // Strategy 2: Insert in actions row (like/share buttons area)
    () => {
      const actionsRow = document.querySelector('ytd-menu-renderer.ytd-watch-metadata');
      if (actionsRow) {
        const container = document.createElement('div');
        container.id = YT_BUTTON_ID;
        container.style.display = 'flex';
        container.style.alignItems = 'center';
        container.style.marginRight = '8px';
        actionsRow.insertBefore(container, actionsRow.firstChild);
        return container;
      }
      return null;
    },
    // Strategy 3: Below video title
    () => {
      const belowPlayer = document.querySelector('#below');
      if (belowPlayer) {
        const container = document.createElement('div');
        container.id = YT_BUTTON_ID;
        container.style.display = 'flex';
        container.style.alignItems = 'center';
        container.style.padding = '8px 0';
        belowPlayer.insertBefore(container, belowPlayer.firstChild);
        return container;
      }
      return null;
    },
  ];

  for (const strategy of injectionStrategies) {
    const container = strategy();
    if (container) {
      ytButtonRoot = ReactDOM.createRoot(container);
      ytButtonRoot.render(
        <ErrorBoundary>
          <YouTubeSummarizeButton onClick={showCardWithSummarize} />
        </ErrorBoundary>
      );
      return;
    }
  }
}

function removeYouTubeButton() {
  if (ytButtonRoot) {
    ytButtonRoot.unmount();
    ytButtonRoot = null;
  }

  const button = document.getElementById(YT_BUTTON_ID);
  if (button) {
    button.remove();
  }
}

function setupYouTubeObserver() {
  let lastVideoId: string | null = null;

  const checkAndInject = () => {
    const currentVideoId = extractVideoId(window.location.href);

    if (currentVideoId !== lastVideoId) {
      lastVideoId = currentVideoId;
      removeYouTubeButton();

      if (currentVideoId && isYouTubePage()) {
        // Delay injection to let YouTube render the page
        setTimeout(injectYouTubeButton, 1000);
        // Retry if first attempt fails (YouTube still loading)
        setTimeout(injectYouTubeButton, 2500);
      }
    }
  };

  // Watch for URL changes via MutationObserver (YouTube SPA)
  const observer = new MutationObserver(checkAndInject);
  observer.observe(document.body, { childList: true, subtree: true });

  window.addEventListener('yt-navigate-finish', checkAndInject);
  checkAndInject();
}

export default defineContentScript({
  matches: ['<all_urls>'],
  cssInjectionMode: 'ui',

  main() {
    document.addEventListener('mouseup', handleSelection);
    document.addEventListener('mousedown', handleMouseDown);
    setupYouTubeObserver();
    
    // Inject floating summarize button after a short delay to let page load
    setTimeout(injectFloatingButton, 1500);

    window.addEventListener('beforeunload', () => {
      document.removeEventListener('mouseup', handleSelection);
      document.removeEventListener('mousedown', handleMouseDown);
      removeYouTubeButton();
      removeFloatingButton();
    });
  },
});
