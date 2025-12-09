import { useCallback, useEffect, useRef, useState } from 'react';
import { TranslatorCard } from './TranslatorCard';
import { Button } from './ui';
import { Settings, X } from 'lucide-react';

const iconUrl = browser.runtime.getURL('/icon/32.png');

interface DraggableCardProps {
  initialText?: string;
  initialX: number;
  initialY: number;
  initialMode?: 'translate' | 'polish' | 'summarize';
  autoStartSummarize?: boolean;
  onClose?: () => void;
  onOpenSettings?: () => void;
}

const EDGE_PADDING = 12;
const CARD_WIDTH = 480;
const CARD_MAX_HEIGHT = 600;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export function DraggableCard({
  initialText = '',
  initialX,
  initialY,
  initialMode,
  autoStartSummarize,
  onClose,
  onOpenSettings,
}: DraggableCardProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dragHandleRef = useRef<HTMLDivElement>(null);
  const dragState = useRef({ active: false, offsetX: 0, offsetY: 0, pointerId: -1 });
  const positionRef = useRef({ x: 0, y: 0 });

  const computeInitialPosition = useCallback(() => {
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let posX = initialX;
    let posY = initialY;

    // Ensure card doesn't overflow right edge
    if (posX + CARD_WIDTH > viewportWidth - EDGE_PADDING) {
      posX = Math.max(EDGE_PADDING, viewportWidth - CARD_WIDTH - EDGE_PADDING);
    }
    // Ensure card doesn't overflow bottom edge (using max height)
    if (posY + CARD_MAX_HEIGHT > viewportHeight - EDGE_PADDING) {
      posY = Math.max(EDGE_PADDING, viewportHeight - CARD_MAX_HEIGHT - EDGE_PADDING);
    }

    return { x: posX, y: posY };
  }, [initialX, initialY]);

  const [position, setPosition] = useState(() => {
    const initial = computeInitialPosition();
    positionRef.current = initial;
    return initial;
  });

  useEffect(() => {
    const nextPosition = computeInitialPosition();
    setPosition(nextPosition);
    positionRef.current = nextPosition;
  }, [computeInitialPosition]);

  useEffect(() => {
    positionRef.current = position;
  }, [position]);

  const updatePosition = useCallback((clientX: number, clientY: number) => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const rect = wrapper.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    const maxX = window.innerWidth - width - EDGE_PADDING;
    const maxY = window.innerHeight - height - EDGE_PADDING;

    const newX = clamp(clientX - dragState.current.offsetX, EDGE_PADDING, Math.max(EDGE_PADDING, maxX));
    const newY = clamp(clientY - dragState.current.offsetY, EDGE_PADDING, Math.max(EDGE_PADDING, maxY));

    const next = { x: newX, y: newY };
    setPosition(next);
  }, []);

  useEffect(() => {
    const dragHandle = dragHandleRef.current;
    if (!dragHandle) return;

    const handlePointerMove = (event: PointerEvent) => {
      if (!dragState.current.active || dragState.current.pointerId !== event.pointerId) return;
      updatePosition(event.clientX, event.clientY);
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (dragState.current.pointerId !== event.pointerId) return;
      dragHandle.releasePointerCapture?.(event.pointerId);
      dragState.current = { active: false, offsetX: 0, offsetY: 0, pointerId: -1 };
      dragHandle.removeEventListener('pointermove', handlePointerMove);
      dragHandle.removeEventListener('pointerup', handlePointerUp);
    };

    const interactiveSelectors = 'button, a, [data-disable-drag]';

    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const wrapper = wrapperRef.current;
      if (!wrapper) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest(interactiveSelectors)) {
        return;
      }
      event.preventDefault();
      dragState.current = {
        active: true,
        offsetX: event.clientX - positionRef.current.x,
        offsetY: event.clientY - positionRef.current.y,
        pointerId: event.pointerId,
      };
      dragHandle.setPointerCapture?.(event.pointerId);
      dragHandle.addEventListener('pointermove', handlePointerMove);
      dragHandle.addEventListener('pointerup', handlePointerUp);
    };

    dragHandle.addEventListener('pointerdown', handlePointerDown);

    return () => {
      dragHandle.removeEventListener('pointerdown', handlePointerDown);
      dragHandle.removeEventListener('pointermove', handlePointerMove);
      dragHandle.removeEventListener('pointerup', handlePointerUp);
    };
  }, [updatePosition]);

  return (
    <div
      ref={wrapperRef}
      className="fixed z-2147483647 shadow-2xl rounded-2xl overflow-hidden border border-zinc-800/50 bg-zinc-900 flex flex-col ring-1 ring-white/5"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        width: CARD_WIDTH,
        maxHeight: CARD_MAX_HEIGHT,
      }}
    >
      <div
        ref={dragHandleRef}
        className="flex items-center justify-between gap-3 px-3 pl-4 h-11 border-b border-white/5 bg-zinc-900 cursor-move select-none"
      >
        <div className="flex items-center gap-2 text-zinc-200">
          <img src={iconUrl} alt="" className="w-5 h-5" />
          <span className="text-[13px] font-semibold tracking-wide text-zinc-100">Yori</span>
        </div>
        <div className="flex items-center gap-0.5" data-disable-drag>
          {onOpenSettings && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onOpenSettings}
              className="h-7 w-7 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-all"
              aria-label="Open settings"
            >
              <Settings className="h-3.5 w-3.5" />
            </Button>
          )}
          {onClose && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="h-7 w-7 rounded-lg text-zinc-400 hover:text-red-300 hover:bg-red-500/10 transition-all"
              aria-label="Close"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
      <TranslatorCard
        initialText={initialText}
        initialMode={initialMode}
        autoStartSummarize={autoStartSummarize}
        onClose={onClose}
        onOpenSettings={onOpenSettings}
        showCloseButton={false}
        showSettingsIcon={false}
      />
    </div>
  );
}
