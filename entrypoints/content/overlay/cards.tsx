import { DraggableCard } from '@/components/DraggableCard';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { SummarizeCard } from '@/components/SummarizeCard';
import { YoriCard } from '@/components/YoriCard';
import { useLangAttribute, useSettings, useTheme } from '@/hooks';
import type { SelectionContext, TranslateMode } from '@/lib/types';
import type { ReactNode } from 'react';
import ReactDOM from 'react-dom/client';
import { CARD_WRAPPER_ID, SUMMARIZE_CARD_WRAPPER_ID } from './constants';
import { getInnerContainer } from './container';

const TRANSLATE_CARD_WIDTH = 480;
const TRANSLATE_CARD_MAX_HEIGHT = 600;
const SUMMARIZE_CARD_WIDTH = 420;
const SUMMARIZE_CARD_MAX_HEIGHT = 500;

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

export interface CardController {
  showCard: (
    text: string,
    x: number,
    y: number,
    mode?: TranslateMode,
    context?: SelectionContext,
  ) => void;
  hideCard: () => void;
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

  const showCard = (
    text: string,
    x: number,
    y: number,
    mode: TranslateMode = 'translate',
    context?: SelectionContext,
  ) => {
    const inner = getInnerContainer();

    hideCard();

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
            width={TRANSLATE_CARD_WIDTH}
            maxHeight={TRANSLATE_CARD_MAX_HEIGHT}
            onClose={hideCard}
            onEscape={closeTopCard}
            onOpenSettings={onOpenOptions}
          >
            <YoriCard
              initialText={text}
              initialContext={context}
              initialMode={mode}
              onClose={hideCard}
              onOpenSettings={onOpenOptions}
              showCloseButton={false}
              showSettingsIcon={false}
            />
          </DraggableCard>
        </ErrorBoundary>
      </CardScope>,
    );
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

    const x = window.innerWidth / 2 - SUMMARIZE_CARD_WIDTH / 2;
    const y = window.innerHeight / 4;

    summarizeRoot = ReactDOM.createRoot(wrapper);
    summarizeRoot.render(
      <CardScope wrapper={wrapper}>
        <ErrorBoundary onClose={hideSummarizeCard}>
          <DraggableCard
            initialX={x}
            initialY={y}
            width={SUMMARIZE_CARD_WIDTH}
            maxHeight={SUMMARIZE_CARD_MAX_HEIGHT}
            onClose={hideSummarizeCard}
            onEscape={closeTopCard}
          >
            <SummarizeCard onClose={hideSummarizeCard} />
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
    showSummarizeCard,
    hideSummarizeCard,
    closeTopCard,
    isCardOpen,
    isSummarizeCardOpen,
  };
}
