import { CARD_WIDTH, DraggableCard } from '@/components/DraggableCard';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { SummarizeCard } from '@/components/SummarizeCard';
import { useLangAttribute, useSettings, useTheme } from '@/hooks';
import type { ReplaceSelection } from '@/lib/content/replace-selection';
import type { SelectionContext, TranslateMode } from '@/lib/types';
import type { ReactNode } from 'react';
import ReactDOM from 'react-dom/client';
import { TranslateCard } from './TranslateCard';
import { CARD_WRAPPER_ID, SUMMARIZE_CARD_WRAPPER_ID } from './constants';
import { getInnerContainer } from './container';

/** Cards follow the user's theme and language; the rail outside them follows the page's theme instead. */
function CardScope({ wrapper, children }: { wrapper: HTMLElement; children: ReactNode }) {
  const { settings } = useSettings();
  useTheme(settings.theme, wrapper);
  useLangAttribute(wrapper);
  return children;
}

export interface CardControllerOptions {
  onOpenOptions: () => void;
  onShowRail: () => void;
  onHideRail: () => void;
}

interface ShowCardOptions {
  text?: string;
  x: number;
  y: number;
  mode?: TranslateMode;
  context?: SelectionContext;
  /** Set when the text was selected in an editable field. */
  onReplace?: ReplaceSelection;
}

export interface CardController {
  showCard: (options: ShowCardOptions) => void;
  hideCard: () => void;
  /** For a click on the page: closes the translation unless the user moved it or typed in it. */
  dismissCard: () => void;
  showSummarizeCard: () => void;
  hideSummarizeCard: () => void;
  /** Closes the translation if it's open, otherwise the summary. False when neither is open. */
  closeTopCard: () => boolean;
  isCardOpen: () => boolean;
  isSummarizeCardOpen: () => boolean;
}

export function createCardController({
  onOpenOptions,
  onShowRail,
  onHideRail,
}: CardControllerOptions): CardController {
  let cardRoot: ReactDOM.Root | null = null;
  let summarizeRoot: ReactDOM.Root | null = null;
  let keepCard = false;

  const hideCard = () => {
    if (cardRoot) {
      cardRoot.unmount();
      cardRoot = null;
    }

    const inner = getInnerContainer();
    const wrapper = inner.querySelector(`#${CARD_WRAPPER_ID}`);
    if (wrapper) {
      wrapper.remove();
    }

    if (!inner.querySelector(`#${SUMMARIZE_CARD_WRAPPER_ID}`)) {
      onShowRail();
    }
  };

  const showCard = ({
    text = '',
    x,
    y,
    mode = 'translate',
    context,
    onReplace,
  }: ShowCardOptions) => {
    const inner = getInnerContainer();

    hideCard();
    keepCard = false;
    const keep = () => {
      keepCard = true;
    };

    const wrapper = document.createElement('div');
    wrapper.id = CARD_WRAPPER_ID;
    inner.appendChild(wrapper);

    cardRoot = ReactDOM.createRoot(wrapper);
    cardRoot.render(
      <CardScope wrapper={wrapper}>
        <ErrorBoundary onClose={hideCard}>
          <DraggableCard
            initialX={x}
            initialY={y}
            onClose={hideCard}
            onEscape={closeTopCard}
            onMove={keep}
          >
            <TranslateCard
              initialText={text}
              initialContext={context}
              initialMode={mode}
              onReplace={onReplace}
              onTextChange={(current) => {
                if (current !== text) keep();
              }}
              onClose={hideCard}
              onOpenSettings={onOpenOptions}
            />
          </DraggableCard>
        </ErrorBoundary>
      </CardScope>,
    );
  };

  const dismissCard = () => {
    if (!keepCard) hideCard();
  };

  const hideSummarizeCard = () => {
    if (summarizeRoot) {
      summarizeRoot.unmount();
      summarizeRoot = null;
    }

    const inner = getInnerContainer();
    const wrapper = inner.querySelector(`#${SUMMARIZE_CARD_WRAPPER_ID}`);
    if (wrapper) {
      wrapper.remove();
    }

    if (!inner.querySelector(`#${CARD_WRAPPER_ID}`)) {
      onShowRail();
    }
  };

  const showSummarizeCard = () => {
    const inner = getInnerContainer();

    hideSummarizeCard();
    hideCard();
    onHideRail();

    const wrapper = document.createElement('div');
    wrapper.id = SUMMARIZE_CARD_WRAPPER_ID;
    inner.appendChild(wrapper);

    const x = window.innerWidth / 2 - CARD_WIDTH / 2;
    const y = window.innerHeight / 4;

    summarizeRoot = ReactDOM.createRoot(wrapper);
    summarizeRoot.render(
      <CardScope wrapper={wrapper}>
        <ErrorBoundary onClose={hideSummarizeCard}>
          <DraggableCard
            initialX={x}
            initialY={y}
            onClose={hideSummarizeCard}
            onEscape={closeTopCard}
          >
            <SummarizeCard onOpenSettings={onOpenOptions} />
          </DraggableCard>
        </ErrorBoundary>
      </CardScope>,
    );
  };

  const isCardOpen = () => Boolean(getInnerContainer().querySelector(`#${CARD_WRAPPER_ID}`));

  const isSummarizeCardOpen = () =>
    Boolean(getInnerContainer().querySelector(`#${SUMMARIZE_CARD_WRAPPER_ID}`));

  const closeTopCard = () => {
    if (isCardOpen()) hideCard();
    else if (isSummarizeCardOpen()) hideSummarizeCard();
    else return false;
    return true;
  };

  return {
    showCard,
    hideCard,
    dismissCard,
    showSummarizeCard,
    hideSummarizeCard,
    closeTopCard,
    isCardOpen,
    isSummarizeCardOpen,
  };
}
