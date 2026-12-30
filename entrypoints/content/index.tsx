import './style.css';

import { CARD_WIDTH } from '@/components/DraggableCard';
import { extractCurrentPageContent, seekYouTubeVideo } from '@/lib/content';
import { getSettings } from '@/lib/storage';
import type { ExtensionMessage, ExtractPageContentResponse } from '@/lib/types';
import { createCardController } from './overlay/cards';
import { isEventInsideContainer } from './overlay/container';
import { createRailController } from './overlay/rail';
import { hideThumb, setThumbClickHandler, showThumb } from './overlay/thumb';
import { createYouTubeController } from './overlay/youtube';

const RAIL_CARD_GAP = 56;

let railController: ReturnType<typeof createRailController> | null = null;

const openOptionsPage = () => {
  browser.runtime.sendMessage({ type: 'open-options-page' });
};

const cardController = createCardController({
  onOpenOptions: openOptionsPage,
  onShowRail: () => railController?.show(),
  onHideRail: () => railController?.hide(),
});

railController = createRailController({
  onSummarize: () => cardController.showSummarizeCard(),
  onTranslate: (railY) => {
    cardController.showCard('', window.innerWidth - CARD_WIDTH - RAIL_CARD_GAP, railY - 120);
  },
  onOpenSettings: openOptionsPage,
});

const youtubeController = createYouTubeController({
  onSummarize: () => cardController.showSummarizeCard(),
  onVideoChange: () => cardController.hideSummarizeCard(),
});

setThumbClickHandler(({ text, x, y }) => {
  hideThumb();
  const anchor = getSelectionAnchor() ?? { x, y };
  cardController.showCard(text, anchor.x, anchor.y);
});

/** Next to the selected text, so the card doesn't cover what it explains. */
function getSelectionAnchor(): { x: number; y: number } | null {
  const field = getFocusedElement();
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
    // Browsers don't say where text is inside a field, so stay clear of the whole field.
    const rect = field.getBoundingClientRect();
    const fitsBeside = rect.right + CARD_WIDTH + 24 <= window.innerWidth;
    return fitsBeside ? { x: rect.right + 12, y: rect.top } : { x: rect.left, y: rect.bottom + 8 };
  }

  const selection = window.getSelection();
  if (!selection?.rangeCount) return null;
  const rect = selection.getRangeAt(0).getBoundingClientRect();
  if (!rect.width && !rect.height) return null;
  return { x: rect.left, y: rect.bottom + 8 };
}

async function handleSelection(event: MouseEvent) {
  if (isPasswordField(getFocusedElement())) return;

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
    cardController.dismissCard();
  }
}

// Keys pressed inside a card reach only the card, which closes itself.
function handleKeyDown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.isComposing || isEventInsideContainer(event)) return;
  // The page shouldn't also act on it, such as by closing its own dialog.
  if (cardController.closeTopCard()) event.stopPropagation();
}

/** The focused element, looking inside web components and same-site frames, where `activeElement` stops. */
function getFocusedElement(): Element | null {
  let element = document.activeElement;
  while (element) {
    // A frame from another site has no readable document.
    const inner =
      element.shadowRoot?.activeElement ??
      (isFrame(element) ? element.contentDocument?.activeElement : null);
    if (!inner) break;
    element = inner;
  }
  return element;
}

// Elements inside a frame belong to that frame's own classes, so these go by name, not instanceof.
function isFrame(element: Element | null): element is HTMLIFrameElement {
  return element?.localName === 'iframe';
}

/** Also true when a "show password" button has turned the field into a plain text one. */
function isPasswordField(element: Element | null): boolean {
  if (element?.localName !== 'input') return false;
  const { type, autocomplete } = element as HTMLInputElement;
  return type === 'password' || autocomplete.includes('password');
}

function getTextFieldSelection(): string {
  const field = getFocusedElement();
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return '';
  const { selectionStart, selectionEnd, value } = field;
  if (selectionStart === null || selectionEnd === null) return '';
  return value.slice(selectionStart, selectionEnd).trim();
}

function handleMessage(
  message: ExtensionMessage,
  _sender: unknown,
  sendResponse: (response: unknown) => void,
): boolean | undefined {
  if (message.type === 'translate-selection' || message.type === 'polish-selection') {
    const mode = message.type === 'polish-selection' ? 'polish' : 'translate';
    const selection = window.getSelection();
    // Selections inside inputs and iframes don't appear in getSelection(), but the context menu captured them.
    const focused = getFocusedElement();
    // What's typed in another site's frame can't be told apart from a password, so leave it alone.
    const mayBePassword = isPasswordField(focused) || (message.isEditable && isFrame(focused));
    const selectedText = mayBePassword
      ? ''
      : selection?.toString().trim() || getTextFieldSelection() || message.text?.trim() || '';

    if (!selectedText) {
      // With nothing selected, the shortcut opens Yori to type into, or closes it if it's open.
      if (cardController.isCardOpen()) {
        cardController.hideCard();
        return;
      }
      cardController.showCard(
        '',
        window.innerWidth / 2 - CARD_WIDTH / 2,
        window.innerHeight / 4,
        mode,
      );
    } else {
      const anchor = getSelectionAnchor() ?? {
        x: window.innerWidth / 2 - CARD_WIDTH / 2,
        y: window.innerHeight / 3,
      };
      cardController.showCard(selectedText, anchor.x, anchor.y, mode);
    }
  }

  if (message.type === 'summarize-page') {
    // Pressing it again closes the summary rather than paying for a new one.
    if (cardController.isSummarizeCardOpen()) {
      cardController.hideSummarizeCard();
    } else {
      cardController.showSummarizeCard();
    }
  }

  if (message.type === 'toggle-rail') {
    railController?.toggleHere();
  }

  if (message.type === 'rail-changed') {
    railController?.refresh();
  }

  // Handle page content extraction request from popup
  if (message.type === 'extract-page-content') {
    extractCurrentPageContent()
      .then((content) => {
        sendResponse({ success: true, content } as ExtractPageContentResponse);
      })
      .catch((error) => {
        sendResponse({
          success: false,
          error: error instanceof Error ? error.message : String(error),
        } as ExtractPageContentResponse);
      });
    return true; // Keep channel open for async response
  }

  // Handle YouTube seek request from popup
  if (message.type === 'seek-youtube') {
    seekYouTubeVideo(message.seconds);
  }
}

export default defineContentScript({
  matches: ['<all_urls>'],
  cssInjectionMode: 'ui',

  main(ctx) {
    ctx.addEventListener(document, 'mouseup', handleSelection);
    ctx.addEventListener(document, 'mousedown', handleMouseDown);
    ctx.addEventListener(document, 'keydown', handleKeyDown, { capture: true });
    browser.runtime.onMessage.addListener(handleMessage);

    youtubeController.setup();

    railController?.refresh();
    // Shortcuts are changed on the browser's own page, which sends no message; pick up new keys on return.
    ctx.addEventListener(document, 'visibilitychange', () => {
      if (document.visibilityState === 'visible') railController?.refresh();
    });

    // After an extension reload or update, this script is orphaned and runtime calls throw.
    ctx.onInvalidated(() => {
      browser.runtime.onMessage.removeListener(handleMessage);
      youtubeController.cleanup();
      cardController.hideCard();
      cardController.hideSummarizeCard();
      hideThumb();
      railController?.remove();
    });
  },
});
