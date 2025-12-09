import './style.css';
import ReactDOM from 'react-dom/client';
import { DraggableCard } from '@/components/DraggableCard';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { YouTubeSummarizeButton } from '@/components/YouTubeSummarizeButton';
import { getSettings } from '@/lib/storage';
import { zIndex } from '@/lib/design';
import { isYouTubePage, extractVideoId } from '@/lib/content';

const CONTAINER_ID = 'yori-translator-container';
const THUMB_ID = 'yori-translator-thumb';
const YT_BUTTON_ID = 'yori-yt-summarize-button';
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

    // Inject Tailwind styles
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

    // Prevent event propagation
    thumb.addEventListener('mousemove', (e) => e.stopPropagation());

    inner.appendChild(thumb);
  }

  attachThumbClickHandler(thumb);

  return thumb;
}

// Thumb only handles click - no dragging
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

  const wrapper = document.createElement('div');
  wrapper.id = 'yori-card-wrapper';
  inner.appendChild(wrapper);

  root = ReactDOM.createRoot(wrapper);
  root.render(
    <ErrorBoundary>
      <DraggableCard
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

// YouTube integration
let ytButtonRoot: ReactDOM.Root | null = null;

function showCardWithSummarize() {
  const x = window.innerWidth / 2 - 240;
  const y = window.innerHeight / 3;
  // Pass autoStartSummarize=true to immediately start summarizing
  showCard('', x, y, 'summarize', true);
}

function injectYouTubeButton() {
  if (!isYouTubePage()) return;

  // Check if already injected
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

  // Try each strategy until one succeeds
  for (const strategy of injectionStrategies) {
    const container = strategy();
    if (container) {
      // Render the button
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

// Watch for YouTube navigation (SPA)
function setupYouTubeObserver() {
  let lastVideoId: string | null = null;

  const checkAndInject = () => {
    const currentVideoId = extractVideoId(window.location.href);

    // Only act if video ID changed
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

  // Also listen for YouTube's custom navigation event
  window.addEventListener('yt-navigate-finish', checkAndInject);

  // Initial check
  checkAndInject();
}

export default defineContentScript({
  matches: ['<all_urls>'],
  cssInjectionMode: 'ui',

  main() {
    document.addEventListener('mouseup', handleSelection);
    document.addEventListener('mousedown', handleMouseDown);

    // Setup YouTube integration
    setupYouTubeObserver();

    window.addEventListener('beforeunload', () => {
      document.removeEventListener('mouseup', handleSelection);
      document.removeEventListener('mousedown', handleMouseDown);
      removeYouTubeButton();
    });
  },
});
