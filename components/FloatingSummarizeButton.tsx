import { cn } from '@/lib/utils';
import { X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

interface FloatingSummarizeButtonProps {
  onClick: () => void;
  onClose: () => void;
}

const iconUrl = browser.runtime.getURL('/icon/128.png');

const BUTTON_SIZE = 40;
const BUTTON_EXPANDED_WIDTH = 150;
const EDGE_PADDING = 16;
const DEFAULT_BOTTOM = 24;
const DEFAULT_RIGHT = 24;

// Thresholds for distinguishing click from drag
const DRAG_THRESHOLD_PX = 8;
const CLICK_THRESHOLD_MS = 300;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export function FloatingSummarizeButton({ onClick, onClose }: FloatingSummarizeButtonProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(() => !!document.fullscreenElement);

  const buttonRef = useRef<HTMLButtonElement>(null);

  // Position stored as offsets from bottom-right corner
  const positionRef = useRef({ right: DEFAULT_RIGHT, bottom: DEFAULT_BOTTOM });

  const dragStartRef = useRef<{
    x: number;
    y: number;
    right: number;
    bottom: number;
    time: number;
  } | null>(null);

  // Apply position using transform (for smooth dragging)
  const applyPosition = useCallback((right: number, bottom: number) => {
    if (!buttonRef.current) return;
    // Convert right/bottom to translate values from initial position
    const translateX = -(right - DEFAULT_RIGHT);
    const translateY = -(bottom - DEFAULT_BOTTOM);
    buttonRef.current.style.transform = `translate(${translateX}px, ${translateY}px)`;
  }, []);

  // Initialize position on mount
  useEffect(() => {
    applyPosition(positionRef.current.right, positionRef.current.bottom);
  }, [applyPosition]);

  // Fullscreen detection
  useEffect(() => {
    const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  const handleClose = useCallback(
    (e: React.PointerEvent | React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      onClose?.();
    },
    [onClose],
  );

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();

    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      right: positionRef.current.right,
      bottom: positionRef.current.bottom,
      time: Date.now(),
    };

    setIsDragging(true);
    buttonRef.current?.setPointerCapture(e.pointerId);

    // Add will-change for performance during drag
    if (buttonRef.current) {
      buttonRef.current.style.willChange = 'transform';
    }
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragStartRef.current || !isDragging) return;

      const deltaX = e.clientX - dragStartRef.current.x;
      const deltaY = e.clientY - dragStartRef.current.y;

      // Calculate new right/bottom (inverted from left/top movement)
      const newRight = clamp(
        dragStartRef.current.right - deltaX,
        EDGE_PADDING,
        window.innerWidth - BUTTON_SIZE - EDGE_PADDING,
      );
      const newBottom = clamp(
        dragStartRef.current.bottom - deltaY,
        EDGE_PADDING,
        window.innerHeight - BUTTON_SIZE - EDGE_PADDING,
      );

      // Update position ref and apply directly to DOM (no React state update)
      positionRef.current = { right: newRight, bottom: newBottom };
      applyPosition(newRight, newBottom);
    },
    [isDragging, applyPosition],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!dragStartRef.current) return;

      buttonRef.current?.releasePointerCapture(e.pointerId);

      // Remove will-change after drag
      if (buttonRef.current) {
        buttonRef.current.style.willChange = 'auto';
      }

      const deltaX = Math.abs(e.clientX - dragStartRef.current.x);
      const deltaY = Math.abs(e.clientY - dragStartRef.current.y);
      const elapsed = Date.now() - dragStartRef.current.time;

      const isClick =
        deltaX < DRAG_THRESHOLD_PX && deltaY < DRAG_THRESHOLD_PX && elapsed < CLICK_THRESHOLD_MS;

      setIsDragging(false);
      dragStartRef.current = null;

      if (isClick) {
        onClick();
      }
    },
    [onClick],
  );

  const handlePointerCancel = useCallback((e: React.PointerEvent) => {
    buttonRef.current?.releasePointerCapture(e.pointerId);
    if (buttonRef.current) {
      buttonRef.current.style.willChange = 'auto';
    }
    setIsDragging(false);
    dragStartRef.current = null;
  }, []);

  if (isFullscreen) return null;

  return (
    <button
      type="button"
      ref={buttonRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      // Pointer activation goes through handlePointerUp to tell clicks from drags; detail 0 means keyboard.
      onClick={(e) => {
        if (e.detail === 0) onClick();
      }}
      onMouseEnter={() => !isDragging && setIsExpanded(true)}
      onMouseLeave={() => setIsExpanded(false)}
      className="fixed z-2147483646 flex items-center justify-center bg-accent text-accent-foreground rounded-full shadow-lg hover:shadow-xl hover:brightness-90 select-none touch-none transition-all duration-200 ease-out overflow-hidden"
      style={{
        right: DEFAULT_RIGHT,
        bottom: DEFAULT_BOTTOM,
        height: BUTTON_SIZE,
        width: isExpanded ? BUTTON_EXPANDED_WIDTH : BUTTON_SIZE,
        cursor: isDragging ? 'grabbing' : 'grab',
      }}
      title="Summarize this page"
      aria-label="Summarize this page"
    >
      <div
        className={cn(
          'flex items-center justify-center overflow-hidden h-full',
          isExpanded && 'pr-3',
        )}
      >
        <div
          onPointerDown={handleClose}
          className={cn(
            'flex items-center justify-center shrink-0 h-5 rounded-full text-accent-foreground/70 hover:text-accent-foreground hover:bg-accent-foreground/15 transition-all cursor-pointer overflow-hidden',
            isExpanded ? 'w-5 opacity-100 ml-1.5' : 'w-0 opacity-0 ml-0 pointer-events-none',
          )}
          title="Close"
        >
          <X className="w-3 h-3 shrink-0" />
        </div>
        <img src={iconUrl} alt="" className="w-8 h-8 shrink-0 object-contain" />
        <span
          className={cn(
            'text-sm font-medium whitespace-nowrap transition-all duration-200 overflow-hidden',
            isExpanded ? 'opacity-100 w-auto ml-1' : 'opacity-0 w-0',
          )}
        >
          Summarize
        </span>
      </div>
    </button>
  );
}
