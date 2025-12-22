import { useCallback, useRef, useState, useEffect } from 'react';

interface Position {
  x: number;
  y: number;
}

interface UseDraggableOptions {
  initialX: number;
  initialY: number;
  width: number;
  height: number;
  edgePadding?: number;
}

export function useDraggable({
  initialX,
  initialY,
  width,
  height,
  edgePadding = 12,
}: UseDraggableOptions) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dragHandleRef = useRef<HTMLDivElement>(null);
  const positionRef = useRef<Position>({ x: initialX, y: initialY });
  const [position, setPosition] = useState<Position>({ x: initialX, y: initialY });
  const dragState = useRef({ active: false, offsetX: 0, offsetY: 0, pointerId: -1 });

  const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

  const computeInitialPosition = useCallback(() => {
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let posX = initialX;
    let posY = initialY;

    if (posX + width > viewportWidth - edgePadding) {
      posX = Math.max(edgePadding, viewportWidth - width - edgePadding);
    }
    if (posY + height > viewportHeight - edgePadding) {
      posY = Math.max(edgePadding, viewportHeight - height - edgePadding);
    }

    return { x: posX, y: posY };
  }, [initialX, initialY, width, height, edgePadding]);

  // Handle window resize or initial position changes
  useEffect(() => {
    const nextPosition = computeInitialPosition();
    setPosition(nextPosition);
    positionRef.current = nextPosition;
  }, [computeInitialPosition]);

  const updatePosition = useCallback((clientX: number, clientY: number) => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    
    // We use the wrapper's actual size if possible, otherwise fall back to provided width/height
    const rect = wrapper.getBoundingClientRect();
    const currentWidth = rect.width || width;
    const currentHeight = rect.height || height;

    const maxX = window.innerWidth - currentWidth - edgePadding;
    const maxY = window.innerHeight - currentHeight - edgePadding;

    const newX = clamp(clientX - dragState.current.offsetX, edgePadding, Math.max(edgePadding, maxX));
    const newY = clamp(clientY - dragState.current.offsetY, edgePadding, Math.max(edgePadding, maxY));

    const next = { x: newX, y: newY };
    setPosition(next);
    positionRef.current = next;
  }, [width, height, edgePadding]);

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
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };

    const interactiveSelectors = 'button, a, input, textarea, [data-disable-drag]';

    const handlePointerDown = (event: PointerEvent) => {
      // Only left click
      if (event.button !== 0) return;
      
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
      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
    };

    dragHandle.addEventListener('pointerdown', handlePointerDown);

    return () => {
      dragHandle.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [updatePosition]);

  return {
    position,
    wrapperRef,
    dragHandleRef,
  };
}
