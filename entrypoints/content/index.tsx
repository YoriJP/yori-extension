import './style.css';

import { CARD_WIDTH } from '@/components/DraggableCard';
import { extractCurrentPageContent, seekYouTubeVideo } from '@/lib/content';
import { captureSelection } from '@/lib/content/replace-selection';
import { getSelectionContext } from '@/lib/content/selection-context';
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
    cardController.showCard({
      x: window.innerWidth - CARD_WIDTH - RAIL_CARD_GAP,
      y: railY - 120,
    });
  },
  onOpenSettings: openOptionsPage,
});

const youtubeController = createYouTubeController({
  onSummarize: () => cardController.showSummarizeCard(),
  onVideoChange: () => cardController.hideSummarizeCard(),
});

// Kept until the thumb is clicked, so the page around a selection is only read when it's translated.
let thumbRange: Range | null = null;

setThumbClickHandler(({ text, x, y }) => {
  const context = getSelectionContext(thumbRange);
  thumbRange = null;
  hideThumb();
  const anchor = getSelectionAnchor() ?? { x, y };
  const onReplace = captureSelection(getFocusedElement());
  cardController.showCard({ text, ...anchor, context, onReplace });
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

  const range = selection.getRangeAt(0).cloneRange();
  const settings = await getSettings();
  if (!settings.showIconOnSelection) return;

  thumbRange = range;

  showThumb(event.pageX, event.pageY, selectedText);
}

function handleMouseDown(event: MouseEvent) {
  if (!isEventInsideContainer(event)) {
    thumbRange = null;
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

// Fields a "show password" button has turned into plain text ones.
const revealedPasswords = new WeakSet<Node>();
const passwordObserver = new MutationObserver((changes) => {
  for (const { target, oldValue } of changes) {
    if (oldValue?.toLowerCase() === 'password') revealedPasswords.add(target);
  }
});

/** Revealed passwords the observer can't see, in frames and web components, go by what the page calls them. */
function isPasswordField(element: Element | null): boolean {
  if (element?.localName !== 'input') return false;
  const { type, autocomplete, name, id } = element as HTMLInputElement;
  return (
    type === 'password' ||
    revealedPasswords.has(element) ||
    /passw|pwd/i.test(`${autocomplete} ${name} ${id}`)
  );
}

/** False where the page or browser hides what is being edited, such as another site's frame. */
function isReadableTextEntry(element: Element | null): boolean {
  if (!element) return false;
  return (
    element.localName === 'input' ||
    element.localName === 'textarea' ||
    (element as HTMLElement).isContentEditable ||
    element.ownerDocument.designMode === 'on'
  );
}

/** What's selected where the user is typing, including in web components and same-site frames. */
function getFieldSelection(field: Element | null): string {
  if (!field) return '';
  if (field.localName === 'input' || field.localName === 'textarea') {
    const { selectionStart, selectionEnd, value } = field as HTMLInputElement;
    // Email fields and a few others don't say what's selected, but the document does.
    if (selectionStart !== null && selectionEnd !== null) {
      return value.slice(selectionStart, selectionEnd).trim();
    }
  }
  const root = field.getRootNode() as Node & { getSelection?: () => Selection | null };
  const selection = root.getSelection ? root.getSelection() : field.ownerDocument.getSelection();
  return selection?.toString().trim() ?? '';
}

function handleMessage(
  message: ExtensionMessage,
  _sender: unknown,
  sendResponse: (response: unknown) => void,
): boolean | undefined {
  if (message.type === 'translate-selection' || message.type === 'polish-selection') {
    const mode = message.type === 'polish-selection' ? 'polish' : 'translate';
    const selection = window.getSelection();
    const focused = getFocusedElement();
    // The shortcut doesn't say whether the text is editable. A collapsed selection means it sits inside
    // whatever has focus, such as a web component that hides its fields.
    const isEditable =
      message.isEditable ?? (selection?.isCollapsed && focused !== document.body && !!focused);
    // Typed text can't be told apart from a password when its field is out of reach, so leave it alone.
    const mayBePassword = isPasswordField(focused) || (isEditable && !isReadableTextEntry(focused));
    let pageSelection = '';
    let selectedText = '';
    if (!mayBePassword) {
      // The menu's own copy of typed text could come from a password field that has since lost focus.
      // Anywhere else it's safe, and covers frames that getSelection() can't see into.
      pageSelection = message.isEditable ? '' : (selection?.toString().trim() ?? '');
      const menuText = message.isEditable ? '' : (message.text?.trim() ?? '');
      selectedText = pageSelection || getFieldSelection(focused) || menuText;
    }

    if (!selectedText) {
      // With nothing selected, the shortcut opens Yori to type into, or closes it if it's open.
      if (cardController.isCardOpen()) {
        cardController.hideCard();
        return;
      }
      cardController.showCard({
        x: window.innerWidth / 2 - CARD_WIDTH / 2,
        y: window.innerHeight / 4,
        mode,
      });
    } else {
      const anchor = getSelectionAnchor() ?? {
        x: window.innerWidth / 2 - CARD_WIDTH / 2,
        y: window.innerHeight / 3,
      };
      // Text picked in an input or iframe leaves an unrelated page selection behind.
      const context = pageSelection ? getSelectionContext(selection?.getRangeAt(0)) : undefined;
      const onReplace = captureSelection(focused);
      cardController.showCard({ text: selectedText, ...anchor, mode, context, onReplace });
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
    passwordObserver.observe(document, {
      subtree: true,
      attributeFilter: ['type'],
      attributeOldValue: true,
    });

    youtubeController.setup();

    railController?.refresh();
    // Shortcuts are changed on the browser's own page, which sends no message; pick up new keys on return.
    ctx.addEventListener(document, 'visibilitychange', () => {
      if (document.visibilityState === 'visible') railController?.refresh();
    });

    // After an extension reload or update, this script is orphaned and runtime calls throw.
    ctx.onInvalidated(() => {
      browser.runtime.onMessage.removeListener(handleMessage);
      passwordObserver.disconnect();
      youtubeController.cleanup();
      cardController.hideCard();
      cardController.hideSummarizeCard();
      hideThumb();
      railController?.remove();
    });
  },
});
