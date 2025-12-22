import { useState, useRef, useCallback, useEffect } from 'react';
import { cn } from '@/lib/utils';

interface FloatingSummarizeButtonProps {
  onClick: () => void;
}

const iconUrl = browser.runtime.getURL('/icon/128.png');

const BUTTON_SIZE = 40;
const BUTTON_EXPANDED_WIDTH = 124;
const EDGE_PADDING = 16;
const DEFAULT_BOTTOM = 24;
const DEFAULT_RIGHT = 24;

// Thresholds for distinguishing click from drag
const DRAG_THRESHOLD_PX = 8;
const CLICK_THRESHOLD_MS = 300;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export function FloatingSummarizeButton({ onClick }: FloatingSummarizeButtonProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  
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

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragStartRef.current || !isDragging) return;
    
    const deltaX = e.clientX - dragStartRef.current.x;
    const deltaY = e.clientY - dragStartRef.current.y;
    
    // Calculate new right/bottom (inverted from left/top movement)
    const newRight = clamp(
      dragStartRef.current.right - deltaX,
      EDGE_PADDING,
      window.innerWidth - BUTTON_SIZE - EDGE_PADDING
    );
    const newBottom = clamp(
      dragStartRef.current.bottom - deltaY,
      EDGE_PADDING,
      window.innerHeight - BUTTON_SIZE - EDGE_PADDING
    );
    
    // Update position ref and apply directly to DOM (no React state update)
    positionRef.current = { right: newRight, bottom: newBottom };
    applyPosition(newRight, newBottom);
  }, [isDragging, applyPosition]);

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    if (!dragStartRef.current) return;
    
    buttonRef.current?.releasePointerCapture(e.pointerId);
    
    // Remove will-change after drag
    if (buttonRef.current) {
      buttonRef.current.style.willChange = 'auto';
    }
    
    const deltaX = Math.abs(e.clientX - dragStartRef.current.x);
    const deltaY = Math.abs(e.clientY - dragStartRef.current.y);
    const elapsed = Date.now() - dragStartRef.current.time;
    
    const isClick = deltaX < DRAG_THRESHOLD_PX && deltaY < DRAG_THRESHOLD_PX && elapsed < CLICK_THRESHOLD_MS;
    
    setIsDragging(false);
    dragStartRef.current = null;
    
    if (isClick) {
      onClick();
    }
  }, [onClick]);

  const handlePointerCancel = useCallback((e: React.PointerEvent) => {
    buttonRef.current?.releasePointerCapture(e.pointerId);
    if (buttonRef.current) {
      buttonRef.current.style.willChange = 'auto';
    }
    setIsDragging(false);
    dragStartRef.current = null;
  }, []);

  return (
    <button
      ref={buttonRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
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
    >
      <div className={cn(
        "flex items-center justify-center overflow-hidden h-full",
        isExpanded && "pl-2 pr-3"
      )}>
        <img 
          src={iconUrl} 
          alt="" 
          className={cn(
            "w-8 h-8 shrink-0 object-contain",
            isExpanded && "-ml-1 -mr-1"
          )} 
        />
        <span 
          className="text-sm font-medium whitespace-nowrap transition-opacity duration-200"
          style={{
            opacity: isExpanded ? 1 : 0,
            width: isExpanded ? 'auto' : 0,
            marginLeft: isExpanded ? '4px' : 0,
          }}
        >
          Summarize
        </span>
      </div>
    </button>
  );
}
