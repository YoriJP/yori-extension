import { ErrorBoundary } from '@/components/ErrorBoundary';
import { YouTubeSummarizeButton } from '@/components/YouTubeSummarizeButton';
import { extractVideoId, isYouTubePage } from '@/lib/content';
import ReactDOM from 'react-dom/client';
import { YT_BUTTON_ID } from './constants';

export interface YouTubeController {
  setup: () => void;
  cleanup: () => void;
}

export interface YouTubeControllerOptions {
  onSummarize: () => void;
  /** YouTube navigates in-page, so a summary would outlive its video. */
  onVideoChange: () => void;
}

export function createYouTubeController({
  onSummarize,
  onVideoChange,
}: YouTubeControllerOptions): YouTubeController {
  let ytButtonRoot: ReactDOM.Root | null = null;
  let observer: MutationObserver | null = null;
  let lastVideoId: string | null = null;
  let lastHref = '';
  const timeouts = new Set<number>();

  const removeYouTubeButton = () => {
    if (ytButtonRoot) {
      ytButtonRoot.unmount();
      ytButtonRoot = null;
    }

    const button = document.getElementById(YT_BUTTON_ID);
    if (button) {
      button.remove();
    }
  };

  const injectYouTubeButton = () => {
    if (!isYouTubePage()) return;
    if (document.getElementById(YT_BUTTON_ID)) return;

    const injectionStrategies = [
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
          <ErrorBoundary silent>
            <YouTubeSummarizeButton onClick={onSummarize} />
          </ErrorBoundary>,
        );
        return;
      }
    }
  };

  const scheduleInject = (delay: number) => {
    const timeoutId = window.setTimeout(() => {
      timeouts.delete(timeoutId);
      injectYouTubeButton();
    }, delay);
    timeouts.add(timeoutId);
  };

  const clearPendingTimeouts = () => {
    for (const timeoutId of timeouts) {
      window.clearTimeout(timeoutId);
    }
    timeouts.clear();
  };

  const checkAndInject = () => {
    const href = window.location.href;

    if (href !== lastHref) {
      lastHref = href;
      const nextVideoId = extractVideoId(href);
      if (nextVideoId !== lastVideoId) {
        lastVideoId = nextVideoId;
        clearPendingTimeouts();
        removeYouTubeButton();
        onVideoChange();
      }
    }

    if (!lastVideoId || !isYouTubePage()) return;

    const buttonMissing = !document.getElementById(YT_BUTTON_ID);
    if (buttonMissing && timeouts.size === 0) {
      scheduleInject(1000);
      scheduleInject(2500);
    }
  };

  const setup = () => {
    // YouTube navigates in-page, so the observer must stay on for the whole site — but only there.
    if (observer || !/(^|\.)youtube\.com$/.test(window.location.hostname)) return;
    observer = new MutationObserver(checkAndInject);
    observer.observe(document.body, { childList: true, subtree: true });

    window.addEventListener('yt-navigate-finish', checkAndInject);
    checkAndInject();
  };

  const cleanup = () => {
    removeYouTubeButton();

    if (observer) {
      observer.disconnect();
      observer = null;
    }

    clearPendingTimeouts();

    window.removeEventListener('yt-navigate-finish', checkAndInject);
  };

  return { setup, cleanup };
}
