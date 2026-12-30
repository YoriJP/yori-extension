import { useI18n, useTranslate } from '@/hooks';
import { describeError } from '@/lib/i18n';
import type { ContextWordResult, LangCode, WordTranslateResult } from '@/lib/types';
import { Search } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { LearningNotes, NotesArea, getNotes } from './Notes';

// Matches the popover's max-h class.
const POPOVER_MAX_HEIGHT = 320;

export function LookupPopover({
  text,
  rect,
  onClose,
  context,
  contextLang,
  explainInLang,
}: {
  text: string;
  rect: DOMRect;
  onClose: () => void;
  context: string;
  contextLang: LangCode;
  explainInLang: LangCode;
}) {
  const t = useI18n();
  const { doTranslate, result, isLoading, error } = useTranslate();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    doTranslate(
      text,
      'translate',
      contextLang,
      explainInLang,
      'educational',
      undefined,
      context,
      contextLang,
      explainInLang,
    );
  }, [text, context, contextLang, explainInLang, doTranslate]);

  useEffect(() => {
    // At the window and before anything else, because the overlay keeps its events from the page, and
    // Escape should dismiss the popover before it closes the card, even when focus is on the page.
    function handleMouseDown(event: MouseEvent) {
      if (containerRef.current && !event.composedPath().includes(containerRef.current)) onClose();
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.isComposing) return;
      // Otherwise the browser would close the whole popup.
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }
    window.addEventListener('mousedown', handleMouseDown, true);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('mousedown', handleMouseDown, true);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [onClose]);

  const answer = result as Partial<ContextWordResult & WordTranslateResult> | null;
  const idiom = answer?.idiom;
  const { examples, insights } = getNotes(answer);
  const otherMeanings = answer?.otherMeanings?.slice(0, 3) ?? [];

  const isValidRect = rect.width > 0 || rect.height > 0 || rect.left > 0 || rect.top > 0;
  // Open below the selection when there isn't room for the full popover above it.
  const placeAbove = !isValidRect || rect.top >= POPOVER_MAX_HEIGHT + 16;
  const safeTop = !isValidRect
    ? window.innerHeight / 3
    : placeAbove
      ? rect.top - 8
      : Math.min(rect.bottom + 8, window.innerHeight - POPOVER_MAX_HEIGHT - 8);
  const safeLeft = isValidRect
    ? Math.min(Math.max(152, rect.left + rect.width / 2), window.innerWidth - 152)
    : window.innerWidth / 2;

  const style: React.CSSProperties = {
    position: 'fixed',
    top: `${Math.max(8, safeTop)}px`,
    left: `${safeLeft}px`,
    transform: placeAbove ? 'translate(-50%, -100%)' : 'translate(-50%, 0)',
    zIndex: 50,
  };

  return (
    <div
      ref={containerRef}
      style={style}
      // Selecting or clicking in here isn't a new selection in the card, which would close this.
      onMouseUp={(e) => e.stopPropagation()}
      // In px: the build rewrites rem in class names, and the class would stop matching.
      className="card-shadow animate-in fade-in custom-scrollbar max-h-[min(320px,calc(100vh-16px))] w-72 overflow-y-auto rounded-2xl bg-surface text-foreground"
    >
      <div className="px-4 pt-3.5 pb-3 select-text">
        {isLoading ? (
          <output className="text-[13px] text-muted-foreground">{t('card.lookingUp')}</output>
        ) : error ? (
          <p role="alert" className="text-[13px] text-destructive">
            {t('card.errorPrefix', { message: describeError(error, t) })}
          </p>
        ) : (
          <>
            <div className="text-[13px] text-muted-foreground">
              <span className="mr-1.5 font-medium text-foreground/90">{text}</span>
              {[answer?.pronunciation, answer?.role].filter(Boolean).join(' · ')}
            </div>
            <div className="mt-0.5 text-[15px] font-medium leading-normal text-pretty">
              {/* Looking up the whole answer has no context to explain, so it comes back translated. */}
              {answer?.meaning ?? answer?.translation}
            </div>
          </>
        )}
      </div>
      {answer &&
        (idiom || otherMeanings.length > 0 || examples.length > 0 || insights.length > 0) && (
          <NotesArea className="space-y-3.5 px-4 pt-3 pb-4 text-[13px]">
            <LearningNotes
              examples={examples.slice(0, 2)}
              insights={[
                ...(idiom ? [{ phrase: idiom.phrase, note: idiom.meaning }] : []),
                ...insights.slice(0, 3),
              ]}
            />
            {otherMeanings.length > 0 && (
              <div>
                <div className="font-medium text-foreground/90">{t('card.otherMeanings')}</div>
                {otherMeanings.map(({ meaning, context }) => (
                  <div key={`${meaning}|${context}`}>
                    <span className="text-foreground/90">{meaning}</span> · {context}
                  </div>
                ))}
              </div>
            )}
          </NotesArea>
        )}
    </div>
  );
}

export function LookupTrigger({ rect, onTrigger }: { rect: DOMRect; onTrigger: () => void }) {
  const t = useI18n();
  const isValidRect = rect.width > 0 || rect.height > 0 || rect.left > 0 || rect.top > 0;
  const safeTop = isValidRect ? Math.max(50, rect.top - 35) : window.innerHeight / 3;
  const safeLeft = isValidRect
    ? Math.min(Math.max(60, rect.left + rect.width / 2), window.innerWidth - 60)
    : window.innerWidth / 2;

  return (
    <div
      style={{
        position: 'fixed',
        top: `${safeTop}px`,
        left: `${safeLeft}px`,
        transform: 'translate(-50%, 0)',
        zIndex: 40,
      }}
      className="animate-in fade-in zoom-in-95 duration-150"
    >
      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onTrigger();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onTrigger();
          }
        }}
        className="card-shadow flex h-7 items-center gap-1.5 rounded-full bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-highlight"
      >
        <Search className="w-3 h-3" />
        {t('card.lookup')}
      </button>
    </div>
  );
}
