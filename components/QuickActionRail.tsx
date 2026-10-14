import { useI18n } from '@/hooks';
import { type ColorTheme, readRgba, themeOfRgba } from '@/lib/color';
import { type RailShortcuts, clampRailTop } from '@/lib/rail';
import { cn } from '@/lib/utils';
import { EyeOff, FileText, Languages, Settings } from 'lucide-react';
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';

interface QuickActionRailProps {
  /** Vertical center as a fraction of the viewport height. */
  top: number;
  shortcuts: RailShortcuts;
  /** The overlay host, skipped when sampling the page color under the rail. */
  overlayHost: Element | null;
  onSummarize: () => void;
  onTranslate: (railY: number) => void;
  onOpenSettings: () => void;
  onHideHere: () => void;
  onHideEverywhere: () => void;
  onMove: (top: number) => void;
}

// Drawn at 18px, so it needs 54px or more to stay sharp on 3x screens.
const iconUrl = browser.runtime.getURL('/icon/96.png');

const TAB_HEIGHT = 32;
const TAB_WIDTH = 26;
const TAB_WIDTH_OPEN = 34;
const EDGE_GAP = 8;
const DRAG_THRESHOLD_PX = 4;
// Hover intent keeps the rail shut when the pointer only passes by on its way to the scrollbar.
const OPEN_DELAY_MS = 120;
const CLOSE_DELAY_MS = 350;
const THEME_SAMPLE_DELAY_MS = 150;
// Catches what no event reports, like content that renders late or panels that open under the rail.
const THEME_POLL_MS = 1000;

const surfaceClass =
  'border border-r-0 border-border bg-background/95 text-foreground shadow-[0_4px_16px_-4px_rgba(0,0,0,0.25)] backdrop-blur-md';

export function QuickActionRail({
  top,
  shortcuts,
  overlayHost,
  onSummarize,
  onTranslate,
  onOpenSettings,
  onHideHere,
  onHideEverywhere,
  onMove,
}: QuickActionRailProps) {
  const t = useI18n();
  const [ratio, setRatio] = useState(top);
  const [viewportHeight, setViewportHeight] = useState(window.innerHeight);
  const [isOpen, setIsOpen] = useState(false);
  const [isHideMenuOpen, setIsHideMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [hasEntered, setHasEntered] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(() => !!document.fullscreenElement);

  const hoverTimerRef = useRef<number | undefined>(undefined);
  const dragRef = useRef<{
    pointerId: number;
    startY: number;
    startRatio: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const ratioRef = useRef(ratio);
  ratioRef.current = ratio;
  const toolbarId = useId();

  const tabY = clamp(
    ratio * viewportHeight - TAB_HEIGHT / 2,
    EDGE_GAP,
    viewportHeight - TAB_HEIGHT - EDGE_GAP,
  );
  const opensUp = ratio > 0.5;
  const theme = usePageTheme(tabY + TAB_HEIGHT / 2, overlayHost, !isDragging);

  // Another tab moved the rail.
  useEffect(() => {
    if (!dragRef.current) setRatio(top);
  }, [top]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setHasEntered(true));
    const onResize = () => setViewportHeight(window.innerHeight);
    const onFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(hoverTimerRef.current);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
    setIsHideMenuOpen(false);
  }, []);

  const scheduleOpen = (open: boolean) => {
    window.clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = window.setTimeout(
      open ? () => setIsOpen(true) : close,
      open ? OPEN_DELAY_MS : CLOSE_DELAY_MS,
    );
  };

  const runAction = (action: () => void) => {
    close();
    action();
  };

  const handleTabPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    suppressClickRef.current = false;
    // Capture now so a quick flick that leaves the tab before the drag threshold still drags it.
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startRatio: ratio,
      moved: false,
    };
  };

  const handleTabPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const deltaY = event.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.abs(deltaY) < DRAG_THRESHOLD_PX) return;
      drag.moved = true;
      setIsDragging(true);
      close();
    }

    setRatio(clampRailTop(drag.startRatio + deltaY / viewportHeight));
  };

  const handleTabPointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;

    if (drag.moved) {
      suppressClickRef.current = true;
      setIsDragging(false);
      onMove(ratioRef.current);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape') return;
    if (isHideMenuOpen) {
      setIsHideMenuOpen(false);
    } else {
      close();
      (event.target as HTMLElement).blur();
    }
  };

  if (isFullscreen) return null;

  return (
    <div
      data-rail-theme={theme}
      className={cn(
        'fixed right-0 z-2147483646 font-sans transition-transform duration-300 ease-out motion-reduce:transition-none',
        hasEntered ? 'translate-x-0' : 'translate-x-full',
      )}
      style={{ top: tabY }}
      onPointerEnter={(event) => event.pointerType === 'mouse' && scheduleOpen(true)}
      onPointerLeave={(event) =>
        event.pointerType === 'mouse' && !isDragging && scheduleOpen(false)
      }
      onFocus={() => {
        window.clearTimeout(hoverTimerRef.current);
        setIsOpen(true);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) close();
      }}
      onKeyDown={handleKeyDown}
    >
      <div className="flex justify-end">
        <button
          type="button"
          aria-label={t('rail.label')}
          aria-expanded={isOpen}
          aria-controls={toolbarId}
          onPointerDown={handleTabPointerDown}
          onPointerMove={handleTabPointerMove}
          onPointerUp={handleTabPointerUp}
          onPointerCancel={handleTabPointerUp}
          onClick={() => {
            if (suppressClickRef.current) {
              suppressClickRef.current = false;
              return;
            }
            window.clearTimeout(hoverTimerRef.current);
            setIsOpen(true);
          }}
          className={cn(
            surfaceClass,
            'flex items-center rounded-l-lg pl-[5px] touch-none select-none outline-none',
            'transition-[width,background-color,border-color] duration-200 ease-out motion-reduce:transition-none',
            'hover:bg-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
            isDragging ? 'cursor-grabbing' : 'cursor-pointer',
          )}
          style={{ height: TAB_HEIGHT, width: isOpen || isDragging ? TAB_WIDTH_OPEN : TAB_WIDTH }}
        >
          <img src={iconUrl} alt="" draggable={false} className="h-[18px] w-[18px] shrink-0" />
        </button>
      </div>

      <div
        id={toolbarId}
        role="toolbar"
        aria-label={t('rail.label')}
        aria-orientation="vertical"
        inert={!isOpen}
        className={cn(
          surfaceClass,
          'absolute right-0 flex gap-0.5 rounded-l-lg p-[3px]',
          'transition-[opacity,translate] duration-200 ease-out motion-reduce:transition-none',
          opensUp ? 'bottom-full mb-1 flex-col-reverse' : 'top-full mt-1 flex-col',
          isOpen ? 'translate-x-0 opacity-100' : 'pointer-events-none translate-x-2 opacity-0',
        )}
      >
        <RailButton
          icon={<FileText className="h-3.5 w-3.5" />}
          label={t('rail.summarizePage')}
          shortcut={shortcuts.summarize}
          onClick={() => runAction(onSummarize)}
        />
        <RailButton
          icon={<Languages className="h-3.5 w-3.5" />}
          label={t('common.translate')}
          shortcut={shortcuts.translate}
          onClick={() => runAction(() => onTranslate(tabY))}
        />
        <RailButton
          icon={<Settings className="h-3.5 w-3.5" />}
          label={t('common.settings')}
          onClick={() => runAction(onOpenSettings)}
        />
        <div className="relative">
          <RailButton
            icon={<EyeOff className="h-3.5 w-3.5" />}
            label={t('rail.hide')}
            expanded={isHideMenuOpen}
            hideTooltip={isHideMenuOpen}
            onClick={() => setIsHideMenuOpen((open) => !open)}
          />
          {isHideMenuOpen && (
            <HideMenu
              host={window.location.hostname}
              opensUp={opensUp}
              onHideHere={() => runAction(onHideHere)}
              onHideEverywhere={() => runAction(onHideEverywhere)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

interface RailButtonProps {
  icon: ReactNode;
  label: string;
  shortcut?: string;
  expanded?: boolean;
  hideTooltip?: boolean;
  onClick: () => void;
}

function RailButton({ icon, label, shortcut, expanded, hideTooltip, onClick }: RailButtonProps) {
  return (
    <div className="group/tile relative">
      <button
        type="button"
        aria-label={label}
        aria-keyshortcuts={shortcut}
        aria-expanded={expanded}
        onClick={onClick}
        className={cn(
          'flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground outline-none',
          'transition-colors duration-150 hover:bg-surface-highlight hover:text-foreground',
          'focus-visible:ring-2 focus-visible:ring-ring',
          expanded && 'bg-surface-highlight text-foreground',
        )}
      >
        {icon}
      </button>
      {!hideTooltip && <Tooltip label={label} shortcut={shortcut} />}
    </div>
  );
}

interface TooltipProps {
  label: string;
  shortcut?: string;
}

function Tooltip({ label, shortcut }: TooltipProps) {
  return (
    <div
      role="tooltip"
      className={cn(
        'pointer-events-none absolute right-full top-1/2 mr-2 flex -translate-y-1/2 translate-x-1 items-center gap-2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-[11px] font-medium leading-4 text-background opacity-0 shadow-md',
        'transition-[opacity,translate] duration-150 motion-reduce:transition-none',
        'group-hover/tile:translate-x-0 group-hover/tile:opacity-100 group-has-[:focus-visible]/tile:translate-x-0 group-has-[:focus-visible]/tile:opacity-100',
      )}
    >
      {label}
      {shortcut && <kbd className="font-sans text-background/60">{shortcut}</kbd>}
    </div>
  );
}

interface HideMenuProps {
  host: string;
  opensUp: boolean;
  onHideHere: () => void;
  onHideEverywhere: () => void;
}

function HideMenu({ host, opensUp, onHideHere, onHideEverywhere }: HideMenuProps) {
  const t = useI18n();
  const [beforeHost, afterHost] = t('rail.hideOn').split('{host}');
  const firstItemRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    firstItemRef.current?.focus({ preventScroll: true });
  }, []);

  const itemClass =
    'w-full rounded-md px-2 py-1.5 text-left text-xs text-foreground outline-none transition-colors duration-150 hover:bg-surface-highlight focus-visible:bg-surface-highlight';

  return (
    <div
      role="menu"
      aria-label={t('rail.hide')}
      className={cn(
        'absolute right-full mr-2 w-56 rounded-lg border border-border bg-background p-1 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.3)] animate-in',
        opensUp ? 'bottom-0' : 'top-0',
      )}
    >
      <button
        ref={firstItemRef}
        type="button"
        role="menuitem"
        onClick={onHideHere}
        className={itemClass}
      >
        {beforeHost}
        <span className="font-medium">{host}</span>
        {afterHost}
      </button>
      <button type="button" role="menuitem" onClick={onHideEverywhere} className={itemClass}>
        {t('rail.hideEverywhere')}
      </button>
      <p className="mt-1 border-t border-border px-2 pt-1.5 pb-1 text-[11px] leading-4 text-muted-foreground">
        {t('rail.turnBackOn')}
      </p>
    </div>
  );
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/**
 * The look of the page right under the rail, so it blends in on light and dark sites and sections.
 * Re-sampled as the page scrolls, switches theme, or changes under the rail.
 */
function usePageTheme(y: number, overlayHost: Element | null, enabled: boolean): ColorTheme {
  const [theme, setTheme] = useState<ColorTheme>(() => samplePageTheme(y, overlayHost));
  const yRef = useRef(y);
  yRef.current = y;

  useEffect(() => {
    if (!enabled) return;

    let timer: number | undefined;
    const sample = () => setTheme(samplePageTheme(yRef.current, overlayHost));
    const sampleSoon = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(sample, THEME_SAMPLE_DELAY_MS);
    };

    sample();
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') sample();
    }, THEME_POLL_MS);
    const observer = new MutationObserver(sampleSoon);
    for (const element of [document.documentElement, document.body]) {
      observer.observe(element, { attributes: true });
    }
    const colorScheme = window.matchMedia('(prefers-color-scheme: dark)');
    colorScheme.addEventListener('change', sampleSoon);
    window.addEventListener('scroll', sampleSoon, { passive: true, capture: true });

    return () => {
      window.clearTimeout(timer);
      window.clearInterval(poll);
      observer.disconnect();
      colorScheme.removeEventListener('change', sampleSoon);
      window.removeEventListener('scroll', sampleSoon, { capture: true });
    };
  }, [enabled, overlayHost]);

  // Sample again where the rail was dropped.
  useEffect(() => {
    if (enabled) setTheme(samplePageTheme(y, overlayHost));
  }, [enabled, y, overlayHost]);

  return theme;
}

function samplePageTheme(y: number, overlayHost: Element | null): ColorTheme {
  const x = window.innerWidth - TAB_WIDTH_OPEN / 2;
  // Everything painted at the point, topmost first. Walking up from the topmost element instead would
  // read a transparent overlay's parent rather than what shows through it.
  for (const element of document.elementsFromPoint(x, y)) {
    if (element === overlayHost) continue;
    const theme = themeOfRgba(readRgba(getComputedStyle(element).backgroundColor));
    if (theme) return theme;
  }

  // Nothing painted a background, so the browser's canvas shows: white unless the page opts into dark.
  return getComputedStyle(document.documentElement).colorScheme.includes('dark') ? 'dark' : 'light';
}
