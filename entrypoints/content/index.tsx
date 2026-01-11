import './style.css';

import { getSettings } from '@/lib/storage';
import { createCardController } from './overlay/cards';
import { createFabController } from './overlay/fab';
import { createYouTubeController } from './overlay/youtube';
import { hideThumb, setThumbClickHandler, showThumb } from './overlay/thumb';
import { isEventInsideContainer } from './overlay/container';

type RuntimeMessage = {
  type?: string;
};

let fabController: ReturnType<typeof createFabController> | null = null;

const cardController = createCardController({
  onOpenOptions: () => {
    browser.runtime.sendMessage({ type: 'open-options-page' });
  },
  onShowFab: () => fabController?.show(),
  onHideFab: () => fabController?.hide(),
});

fabController = createFabController({
  onSummarize: () => cardController.showSummarizeCard(),
  hasOpenCard: cardController.isAnyCardOpen,
});

const youtubeController = createYouTubeController({
  onSummarize: () => cardController.showSummarizeCard(),
});

setThumbClickHandler(({ text, x, y }) => {
  hideThumb();
  cardController.showCard(text, x, y);
});

async function handleSelection(event: MouseEvent) {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) return;

  const selectedText = selection.toString().trim();
  if (!selectedText) return;

  const settings = await getSettings();
  if (!settings.showIconOnSelection) return;

  showThumb(event.pageX, event.pageY, selectedText);
}

function handleMouseDown(event: MouseEvent) {
  if (!isEventInsideContainer(event)) {
    hideThumb();
    cardController.hideCard();
    cardController.hideSummarizeCard();
  }
}

function handleMessage(message: RuntimeMessage) {
  if (message.type === 'translate-selection') {
    const selection = window.getSelection();
    const selectedText = selection?.toString().trim() || '';

    if (selectedText) {
      let x = 100;
      let y = 100;

      try {
        const range = selection?.getRangeAt(0);
        const rect = range?.getBoundingClientRect();
        if (rect && (rect.width > 0 || rect.height > 0)) {
          x = rect.left + rect.width / 2;
          y = rect.bottom + 8;
        } else {
          x = window.innerWidth / 2 - 240;
          y = window.innerHeight / 3;
        }
      } catch {
        x = window.innerWidth / 2 - 240;
        y = window.innerHeight / 3;
      }

      cardController.showCard(selectedText, x, y);
    }
  }

  if (message.type === 'summarize-page') {
    cardController.showSummarizeCard();
  }
}

export default defineContentScript({
  matches: ['<all_urls>'],
  cssInjectionMode: 'ui',

  main() {
    document.addEventListener('mouseup', handleSelection);
    document.addEventListener('mousedown', handleMouseDown);
    browser.runtime.onMessage.addListener(handleMessage);

    youtubeController.setup();

    const fabTimeout = window.setTimeout(() => {
      fabController?.inject();
    }, 1500);

    window.addEventListener('beforeunload', () => {
      document.removeEventListener('mouseup', handleSelection);
      document.removeEventListener('mousedown', handleMouseDown);
      browser.runtime.onMessage.removeListener(handleMessage);

      window.clearTimeout(fabTimeout);
      youtubeController.cleanup();
      fabController?.remove();
    });
  },
});
