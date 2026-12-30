import { useDraggable, useI18n } from '@/hooks';
import { Settings, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './ui';

const iconUrl = browser.runtime.getURL('/icon/96.png');

const EDGE_PADDING = 12;

interface DraggableCardProps {
  initialX: number;
  initialY: number;
  width: number;
  maxHeight: number;
  onClose?: () => void;
  onEscape: () => void;
  onOpenSettings?: () => void;
  children: ReactNode;
}

/** Floating, draggable window chrome for the content-script overlay cards. */
export function DraggableCard({
  initialX,
  initialY,
  width,
  maxHeight,
  onClose,
  onEscape,
  onOpenSettings,
  children,
}: DraggableCardProps) {
  const t = useI18n();
  const { position, wrapperRef, dragHandleRef } = useDraggable({
    initialX,
    initialY,
    width,
    height: maxHeight,
    edgePadding: EDGE_PADDING,
  });

  return (
    <div
      ref={wrapperRef}
      className="fixed z-2147483647 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.4)] rounded-2xl overflow-hidden border border-border/70 bg-background flex flex-col ring-1 ring-border/30"
      onKeyDown={(e) => {
        // Escape while an IME is composing cancels the conversion, not the card.
        if (e.key === 'Escape' && !e.nativeEvent.isComposing) onEscape();
      }}
      style={{ left: `${position.x}px`, top: `${position.y}px`, width, maxHeight }}
    >
      <div
        ref={dragHandleRef}
        className="flex items-center justify-between gap-3 px-3 pl-4 h-11 border-b border-border/50 bg-background cursor-move select-none shrink-0"
      >
        <div className="flex items-center gap-2">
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
              aria-label={t('card.openSettings')}
              title={t('common.settings')}
            >
              <Settings className="h-3.5 w-3.5" />
            </Button>
          )}
          {onClose && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="h-7 w-7 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
              aria-label={t('common.close')}
              title={t('common.close')}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
      {children}
    </div>
  );
}
