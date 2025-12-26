import { SummarizeCard } from './SummarizeCard';
import { Button } from './ui';
import { X } from 'lucide-react';
import { useDraggable } from '@/hooks';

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
      className="fixed z-2147483647 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.4)] rounded-2xl overflow-hidden border border-zinc-700/70 bg-zinc-900 flex flex-col ring-1 ring-zinc-600/30"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        width: CARD_WIDTH,
        maxHeight: CARD_MAX_HEIGHT,
      }}
    >
      {/* Header - logo and close */}
      <div
        ref={dragHandleRef}
        className="flex items-center justify-between gap-3 px-4 pl-5 h-12 border-b border-white/5 bg-zinc-900 cursor-move select-none shrink-0"
      >
        <div className="flex items-center gap-2.5 text-zinc-200">
          <img src={iconUrl} alt="" className="w-5 h-5" />
          <span className="text-sm font-semibold tracking-wide text-zinc-100">Yori</span>
        </div>
        <div className="flex items-center gap-1" data-disable-drag>
          {onClose && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="h-8 w-8 rounded-lg text-zinc-400 hover:text-red-300 hover:bg-red-500/10 transition-all"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
      
      {/* Content area */}
      <SummarizeCard onClose={onClose} />
    </div>
  );
}
