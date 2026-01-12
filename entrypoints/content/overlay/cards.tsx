import { DraggableSummarizeCard } from '@/components/DraggableSummarizeCard';
import { DraggableYoriCard } from '@/components/DraggableYoriCard';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import ReactDOM from 'react-dom/client';
import { CARD_WRAPPER_ID, SUMMARIZE_CARD_WRAPPER_ID } from './constants';
import { getInnerContainer } from './container';

export interface CardControllerOptions {
  onOpenOptions: () => void;
  onShowFab: () => void;
  onHideFab: () => void;
}

export interface CardController {
  showCard: (
    text: string,
    x: number,
    y: number,
    initialMode?: 'translate' | 'polish' | 'summarize',
    autoStartSummarize?: boolean,
  ) => void;
  hideCard: () => void;
  showSummarizeCard: () => void;
  hideSummarizeCard: () => void;
  isAnyCardOpen: () => boolean;
}

export function createCardController({
  onOpenOptions,
  onShowFab,
  onHideFab,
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
      onShowFab();
    }
  };

  const showCard = (
    text: string,
    x: number,
    y: number,
    initialMode?: 'translate' | 'polish' | 'summarize',
    autoStartSummarize?: boolean,
  ) => {
    const inner = getInnerContainer();

    hideCard();

    const wrapper = document.createElement('div');
    wrapper.id = CARD_WRAPPER_ID;
    inner.appendChild(wrapper);

    cardRoot = ReactDOM.createRoot(wrapper);
    cardRoot.render(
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
            onOpenOptions();
          }}
        />
      </ErrorBoundary>,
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
      onShowFab();
    }
  };

  const showSummarizeCard = () => {
    const inner = getInnerContainer();

    hideSummarizeCard();
    hideCard();
    onHideFab();

    const wrapper = document.createElement('div');
    wrapper.id = SUMMARIZE_CARD_WRAPPER_ID;
    inner.appendChild(wrapper);

    const x = window.innerWidth / 2 - 210;
    const y = window.innerHeight / 4;

    summarizeRoot = ReactDOM.createRoot(wrapper);
    summarizeRoot.render(
      <ErrorBoundary>
        <DraggableSummarizeCard initialX={x} initialY={y} onClose={hideSummarizeCard} />
      </ErrorBoundary>,
    );
  };

  const isAnyCardOpen = () => {
    const inner = getInnerContainer();
    return Boolean(
      inner.querySelector(`#${CARD_WRAPPER_ID}`) ||
        inner.querySelector(`#${SUMMARIZE_CARD_WRAPPER_ID}`),
    );
  };

  return {
    showCard,
    hideCard,
    showSummarizeCard,
    hideSummarizeCard,
    isAnyCardOpen,
  };
}
