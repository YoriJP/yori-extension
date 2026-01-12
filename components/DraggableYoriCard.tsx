import { useDraggable } from '@/hooks';
import { Settings, X } from 'lucide-react';
import { YoriCard } from './YoriCard';
import { Button } from './ui';

const iconUrl = browser.runtime.getURL('/icon/32.png');

interface DraggableYoriCardProps {
  initialText?: string;
  initialX: number;
  initialY: number;
  initialMode?: 'translate' | 'polish' | 'summarize';
  autoStartSummarize?: boolean;
  onClose?: () => void;
  onOpenSettings?: () => void;
}

const EDGE_PADDING = 12;
const RESERVED_WIDTH = 480;
const RESERVED_HEIGHT = 600;

export function DraggableYoriCard({
  initialText = '',
  initialX,
  initialY,
  initialMode,
  autoStartSummarize,
  onClose,
  onOpenSettings,
}: DraggableYoriCardProps) {
  const { position, wrapperRef, dragHandleRef } = useDraggable({
    initialX,
    initialY,
    width: RESERVED_WIDTH,
    height: RESERVED_HEIGHT,
    edgePadding: EDGE_PADDING,
  });

  return (
    <div
      ref={wrapperRef}
      className="fixed z-2147483647 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.4)] rounded-2xl overflow-hidden border border-border/70 bg-background flex flex-col ring-1 ring-border/30"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        width: RESERVED_WIDTH,
        maxHeight: RESERVED_HEIGHT,
      }}
    >
      <div
        ref={dragHandleRef}
        className="flex items-center justify-between gap-3 p-4 pb-0 pr-3 border-b border-border/50 bg-background cursor-move select-none shrink-0"
      >
        <div className="flex items-center gap-2 text-foreground">
          <img src={iconUrl} alt="" className="w-5 h-5" />
          <span className="text-[13px] font-semibold tracking-wide text-foreground">Yori</span>
        </div>
        <div className="flex items-center gap-0.5" data-disable-drag>
          {onOpenSettings && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onOpenSettings}
              className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface transition-all"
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
              className="h-7 w-7 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-all"
              aria-label="Close"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
      <YoriCard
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
