import { ErrorBoundary } from '@/components/ErrorBoundary';
import { FloatingSummarizeButton } from '@/components/FloatingSummarizeButton';
import ReactDOM from 'react-dom/client';
import { FAB_WRAPPER_ID } from './constants';
import { getInnerContainer } from './container';

const BLOCKED_URL_PREFIXES = ['chrome://', 'chrome-extension://', 'moz-extension://', 'about:'];

const BLOCKED_URL_HOSTS = ['localhost', '127.0.0.1'];

function isFabAllowedUrl(url: string): boolean {
  if (BLOCKED_URL_PREFIXES.some((prefix) => url.startsWith(prefix))) {
    return false;
  }

  try {
    return !BLOCKED_URL_HOSTS.includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

export interface FabControllerOptions {
  onSummarize: () => void;
  hasOpenCard: () => boolean;
}

export interface FabController {
  inject: () => void;
  show: () => void;
  hide: () => void;
  remove: () => void;
}

export function createFabController({
  onSummarize,
  hasOpenCard,
}: FabControllerOptions): FabController {
  let fabRoot: ReactDOM.Root | null = null;

  const remove = () => {
    if (fabRoot) {
      fabRoot.unmount();
      fabRoot = null;
    }

    const inner = getInnerContainer();
    const wrapper = inner.querySelector(`#${FAB_WRAPPER_ID}`);
    if (wrapper) {
      wrapper.remove();
    }
  };

  const inject = () => {
    const inner = getInnerContainer();

    if (inner.querySelector(`#${FAB_WRAPPER_ID}`)) return;
    if (!isFabAllowedUrl(window.location.href)) return;

    const wrapper = document.createElement('div');
    wrapper.id = FAB_WRAPPER_ID;

    if (hasOpenCard()) {
      wrapper.style.display = 'none';
    }

    inner.appendChild(wrapper);

    fabRoot = ReactDOM.createRoot(wrapper);
    fabRoot.render(
      <ErrorBoundary silent>
        <FloatingSummarizeButton onClick={onSummarize} onClose={remove} />
      </ErrorBoundary>,
    );
  };

  const show = () => {
    const inner = getInnerContainer();
    const wrapper = inner.querySelector(`#${FAB_WRAPPER_ID}`) as HTMLElement | null;
    if (wrapper) {
      wrapper.style.display = 'block';
    }
  };

  const hide = () => {
    const inner = getInnerContainer();
    const wrapper = inner.querySelector(`#${FAB_WRAPPER_ID}`) as HTMLElement | null;
    if (wrapper) {
      wrapper.style.display = 'none';
    }
  };

  return { inject, show, hide, remove };
}
