import { useDraggable } from '@/hooks';
import { X } from 'lucide-react';
import { SummarizeCard } from './SummarizeCard';
import { Button } from './ui';

const iconUrl = browser.runtime.getURL('/icon/32.png');

interface DraggableSummarizeCardProps {
  initialX: number;
  initialY: number;
  onClose?: () => void;
}

const EDGE_PADDING = 12;
const CARD_WIDTH = 420;
const CARD_MAX_HEIGHT = 500;

export function DraggableSummarizeCard({
  initialX,
  initialY,
  onClose,
}: DraggableSummarizeCardProps) {
  const { position, wrapperRef, dragHandleRef } = useDraggable({
    initialX,
    initialY,
    width: CARD_WIDTH,
    height: CARD_MAX_HEIGHT,
    edgePadding: EDGE_PADDING,
  });

  return (
    <div
      ref={wrapperRef}
      className="fixed z-2147483647 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.4)] rounded-2xl overflow-hidden border border-border/70 bg-background flex flex-col ring-1 ring-border/30"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        width: CARD_WIDTH,
        maxHeight: CARD_MAX_HEIGHT,
      }}
    >
      <div
        ref={dragHandleRef}
        className="flex items-center justify-between gap-3 px-3 pl-4 h-11 border-b border-border/50 bg-background cursor-move select-none shrink-0"
      >
        <div className="flex items-center gap-2 text-foreground">
          <img src={iconUrl} alt="" className="w-5 h-5" />
          <span className="text-[13px] font-semibold tracking-wide text-foreground">Yori</span>
        </div>
        <div className="flex items-center gap-0.5" data-disable-drag>
          {onClose && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="h-7 w-7 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
              aria-label="Close"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Content area */}
      <SummarizeCard onClose={onClose} />
    </div>
  );
}
