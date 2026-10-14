import { ErrorBoundary } from '@/components/ErrorBoundary';
import { QuickActionRail } from '@/components/QuickActionRail';
import {
  GET_RAIL_VIEW_MESSAGE,
  type RailUpdate,
  type RailView,
  UPDATE_RAIL_MESSAGE,
} from '@/lib/rail';
import ReactDOM from 'react-dom/client';
import { CONTAINER_ID, RAIL_WRAPPER_ID } from './constants';
import { getInnerContainer, whenStylesLoaded } from './container';

export interface RailControllerOptions {
  onSummarize: () => void;
  onTranslate: (railY: number) => void;
  onOpenSettings: () => void;
}

export interface RailController {
  /** Reads the rail's state from the background and shows, moves, or removes it to match. */
  refresh: () => Promise<void>;
  /** Shows the rail on this site if it's hidden, or hides it here if it's showing. */
  toggleHere: () => Promise<void>;
  /** Steps aside while a card is open. */
  show: () => void;
  hide: () => void;
  remove: () => void;
}

function sendUpdate(update: RailUpdate): Promise<void> {
  // The background refuses pages that aren't http(s); there is no rail to update there.
  return browser.runtime.sendMessage({ type: UPDATE_RAIL_MESSAGE, update }).catch(() => {});
}

export function createRailController({
  onSummarize,
  onTranslate,
  onOpenSettings,
}: RailControllerOptions): RailController {
  let root: ReactDOM.Root | null = null;
  let view: RailView | null = null;
  let isSteppedAside = false;
  // Bumped on removal, so a refresh still waiting on styles doesn't bring the rail back.
  let generation = 0;

  const findWrapper = () => getInnerContainer().querySelector<HTMLElement>(`#${RAIL_WRAPPER_ID}`);

  const remove = () => {
    generation++;
    root?.unmount();
    root = null;
    findWrapper()?.remove();
  };

  const render = (current: RailView) => {
    let wrapper = findWrapper();
    if (!wrapper) {
      wrapper = document.createElement('div');
      wrapper.id = RAIL_WRAPPER_ID;
      getInnerContainer().appendChild(wrapper);
      root = ReactDOM.createRoot(wrapper);
    }
    wrapper.style.display = isSteppedAside ? 'none' : '';

    root?.render(
      <ErrorBoundary silent>
        <QuickActionRail
          top={current.top}
          shortcuts={current.shortcuts}
          overlayHost={document.getElementById(CONTAINER_ID)}
          onSummarize={onSummarize}
          onTranslate={onTranslate}
          onOpenSettings={onOpenSettings}
          onHideHere={() => sendUpdate({ action: 'hide-here' })}
          onHideEverywhere={() => sendUpdate({ action: 'hide-everywhere' })}
          onMove={(top) => sendUpdate({ action: 'move', top })}
        />
      </ErrorBoundary>,
    );
  };

  const refresh = async () => {
    if (!/^https?:$/.test(window.location.protocol)) return;
    try {
      view = await browser.runtime.sendMessage({ type: GET_RAIL_VIEW_MESSAGE });
    } catch {
      return;
    }
    if (!view?.visible) {
      remove();
      return;
    }
    // Mounting before the stylesheet applies flashes the rail unstyled and skips its slide-in.
    const current = generation;
    await whenStylesLoaded();
    if (current === generation) render(view);
  };

  const toggleHere = async () => {
    await sendUpdate({ action: view?.visible ? 'hide-here' : 'show-here' });
  };

  const show = () => {
    isSteppedAside = false;
    const wrapper = findWrapper();
    if (wrapper) wrapper.style.display = '';
  };

  const hide = () => {
    isSteppedAside = true;
    const wrapper = findWrapper();
    if (wrapper) wrapper.style.display = 'none';
  };

  return { refresh, toggleHere, show, hide, remove };
}
