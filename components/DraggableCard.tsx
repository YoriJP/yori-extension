import { useCallback, useEffect, useRef, useState } from 'react';
import { TranslatorCard } from './TranslatorCard';
import { Button } from './ui';
import { Settings, X, Languages } from 'lucide-react';

interface DraggableCardProps {
  initialText?: string;
  initialX: number;
  initialY: number;
  onClose?: () => void;
  onOpenSettings?: () => void;
}

const EDGE_PADDING = 12;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export function DraggableCard({
  initialText = '',
  initialX,
  initialY,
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
    const width = 480;
    const height = 726;

    let posX = initialX;
    let posY = initialY;

    if (posX + width > viewportWidth - EDGE_PADDING) {
      posX = Math.max(EDGE_PADDING, viewportWidth - width - EDGE_PADDING);
    }
    if (posY + height > viewportHeight - EDGE_PADDING) {
      posY = Math.max(EDGE_PADDING, viewportHeight - height - EDGE_PADDING);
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
      className="fixed z-2147483647 shadow-2xl rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        width: 480,
      }}
    >
      <div
        ref={dragHandleRef}
        className="flex items-center justify-between gap-3 px-4 py-3 bg-zinc-900 cursor-move select-none"
      >
        <div className="flex items-center gap-2 text-zinc-200">
          <Languages className="w-4 h-4 text-blue-400" />
          <span className="text-sm font-semibold tracking-tight">Yori Translator</span>
        </div>
        <div className="flex items-center gap-1" data-disable-drag>
          {onOpenSettings && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onOpenSettings}
              className="h-7 w-7 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800"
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
              className="h-7 w-7 rounded-md text-zinc-400 hover:text-red-400 hover:bg-zinc-800"
              aria-label="Close"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
      <TranslatorCard
        initialText={initialText}
        onClose={onClose}
        onOpenSettings={onOpenSettings}
        showCloseButton={false}
        showSettingsIcon={false}
      />
    </div>
  );
}
