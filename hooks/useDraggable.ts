import { useCallback, useLayoutEffect, useRef, useState } from 'react';

interface Position {
  x: number;
  y: number;
}

interface UseDraggableOptions {
  initialX: number;
  initialY: number;
  width: number;
  /** Height to leave room for before the element's own is known. */
  height: number;
  edgePadding?: number;
  /** Called when the user drags the element. */
  onMove?: () => void;
}

const INTERACTIVE_SELECTORS = 'button, a, input, textarea, [data-disable-drag]';

function clampPosition(x: number, y: number, w: number, h: number, edgePadding: number): Position {
  const maxX = Math.max(edgePadding, window.innerWidth - w - edgePadding);
  const maxY = Math.max(edgePadding, window.innerHeight - h - edgePadding);
  return {
    x: Math.min(Math.max(x, edgePadding), maxX),
    y: Math.min(Math.max(y, edgePadding), maxY),
  };
}

export function useDraggable({
  initialX,
  initialY,
  width,
  height,
  edgePadding = 12,
  onMove,
}: UseDraggableOptions) {
  const wrapperRef = useRef<HTMLElement>(null);
  const dragHandleRef = useRef<HTMLDivElement>(null);

  const sizeRef = useRef({ width, height });
  const positionRef = useRef<Position>({ x: 0, y: 0 });
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const dragRef = useRef({ isDragging: false, offset: { x: 0, y: 0 } });

  const [position, setPosition] = useState<Position>(() => {
    const next = clampPosition(initialX, initialY, width, height, edgePadding);
    positionRef.current = next;
    return next;
  });

  const setPositionSafe = useCallback((next: Position) => {
    const { x, y } = positionRef.current;
    if (next.x === x && next.y === y) return;
    positionRef.current = next;
    setPosition(next);
  }, []);

  const clamp = useCallback(
    (x: number, y: number, size = sizeRef.current) =>
      clampPosition(x, y, size.width, size.height, edgePadding),
    [edgePadding],
  );

  // Track element size and re-clamp current position on size changes
  useLayoutEffect(() => {
    const el = wrapperRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const nextSize = { width: rect.width, height: rect.height };
      sizeRef.current = nextSize;
      setPositionSafe(clamp(positionRef.current.x, positionRef.current.y, nextSize));
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [clamp, setPositionSafe]);

  // Re-clamp on viewport resize
  useLayoutEffect(() => {
    const onResize = () => {
      setPositionSafe(clamp(positionRef.current.x, positionRef.current.y));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [clamp, setPositionSafe]);

  // Drag handlers
  useLayoutEffect(() => {
    const handle = dragHandleRef.current;
    if (!handle) return;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if ((e.target as HTMLElement)?.closest(INTERACTIVE_SELECTORS)) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      dragRef.current.isDragging = true;
      dragRef.current.offset = {
        x: e.clientX - positionRef.current.x,
        y: e.clientY - positionRef.current.y,
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.isDragging) return;
      onMoveRef.current?.();
      setPositionSafe(
        clamp(e.clientX - dragRef.current.offset.x, e.clientY - dragRef.current.offset.y),
      );
    };

    const onDragEnd = () => {
      dragRef.current.isDragging = false;
    };

    handle.addEventListener('pointerdown', onPointerDown);
    handle.addEventListener('pointermove', onPointerMove);
    handle.addEventListener('pointerup', onDragEnd);
    handle.addEventListener('pointercancel', onDragEnd);
    handle.addEventListener('lostpointercapture', onDragEnd);

    return () => {
      handle.removeEventListener('pointerdown', onPointerDown);
      handle.removeEventListener('pointermove', onPointerMove);
      handle.removeEventListener('pointerup', onDragEnd);
      handle.removeEventListener('pointercancel', onDragEnd);
      handle.removeEventListener('lostpointercapture', onDragEnd);
    };
  }, [clamp, setPositionSafe]);

  return { position, wrapperRef, dragHandleRef };
}
