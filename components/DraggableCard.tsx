import { useDraggable, useI18n } from '@/hooks';
import { X } from 'lucide-react';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { IconButton } from './ui';

export const CARD_WIDTH = 384;

const EDGE_PADDING = 12;
const FITTED_WIDTH = `min(${CARD_WIDTH}px, calc(100vw - ${2 * EDGE_PADDING}px))`;
/** Room kept below a new card, so a typical answer can stream in without the card moving. */
const EXPECTED_HEIGHT = 320;

interface DraggableCardProps {
  initialX: number;
  initialY: number;
  onClose: () => void;
  onEscape: () => void;
  onMove?: () => void;
  children: ReactNode;
}

/** Floating card for the content-script overlay. Drag it by its top edge. */
export function DraggableCard({
  initialX,
  initialY,
  onClose,
  onEscape,
  onMove,
  children,
}: DraggableCardProps) {
  const t = useI18n();
  const { position, wrapperRef, dragHandleRef } = useDraggable({
    initialX,
    initialY,
    width: CARD_WIDTH,
    height: EXPECTED_HEIGHT,
    edgePadding: EDGE_PADDING,
    onMove,
  });

  // An explicit height, so the card can ease to its new size as the answer streams in.
  const contentRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const measure = () => setHeight(content.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={wrapperRef}
      aria-label="Yori"
      className="[--answer-max-height:min(280px,42vh)] [--close-button-room:24px] card-shadow animate-rise fixed z-2147483647 overflow-hidden rounded-[22px] bg-surface text-foreground motion-safe:transition-[height] motion-safe:duration-200 motion-safe:ease-out"
      onKeyDown={(e) => {
        // Escape while an IME is composing cancels the conversion, not the card.
        if (e.key === 'Escape' && !e.nativeEvent.isComposing) onEscape();
      }}
      style={{ left: position.x, top: position.y, width: FITTED_WIDTH, height }}
    >
      <div
        ref={contentRef}
        className="relative flex max-h-[min(560px,calc(100vh-24px))] flex-col font-sans"
      >
        <div
          ref={dragHandleRef}
          className="group absolute inset-x-0 top-0 z-10 flex h-5 cursor-move justify-center"
        >
          <div className="mt-1.5 h-1 w-8 rounded-full bg-muted-foreground/40 opacity-0 transition-opacity group-hover:opacity-100" />
        </div>
        {children}
        <IconButton
          icon={X}
          label={t('common.close')}
          onClick={onClose}
          className="absolute top-3 right-3 z-20 text-muted-foreground"
        />
      </div>
    </section>
  );
}
