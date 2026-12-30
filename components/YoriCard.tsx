import {
  getAnswerSettings,
  useI18n,
  useLocale,
  useSettings,
  useSummarize,
  useTTS,
  useTranslation,
} from '@/hooks';
import type { SummaryLength } from '@/lib/ai';
import { describeError } from '@/lib/i18n';
import { getShortLanguageName, isRTL } from '@/lib/lang';
import type {
  LangCode,
  PolishResult,
  SelectionContext,
  Settings,
  TranslateMode,
  TranslateResult,
  WordTranslateResult,
} from '@/lib/types';
import { cn } from '@/lib/utils';
import {
  ArrowRight,
  ArrowRightLeft,
  ArrowUp,
  FileText,
  PencilLine,
  Settings2,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChangedText } from './ChangedText';
import { ErrorMessage } from './ErrorMessage';
import { InlineSettings } from './InlineSettings';
import { LookupPopover, LookupTrigger } from './LookupPopover';
import { LearningNotes, NotesArea, getNotes } from './Notes';
import { SummaryView } from './SummaryView';
import { CopyButton, IconButton, LanguageSelect, SkeletonLines, Textarea } from './ui';
import { ToggleGroup } from './ui/ToggleGroup';

type CardMode = TranslateMode | 'summarize';

type Answer = Partial<WordTranslateResult & PolishResult>;

interface YoriCardProps {
  /** On a page, the answer replaces the text it came from. The popup keeps both in view. */
  layout: 'page' | 'popup';
  initialText?: string;
  initialContext?: SelectionContext;
  initialMode?: TranslateMode;
  /** Translate `initialText` right away. Off when it's a restored draft. */
  translateOnOpen?: boolean;
  onTextChange?: (text: string) => void;
  onClose?: () => void;
  /** Without it, settings open inside the card. */
  onOpenSettings?: () => void;
}

// Enter while an IME is composing (Japanese, Chinese, Korean input) confirms the conversion.
function isComposing(e: React.KeyboardEvent): boolean {
  return e.nativeEvent.isComposing || e.keyCode === 229;
}

/** Short answers read as a headline; long ones step down so they still fit. */
function getAnswerSize(text: string, mode: CardMode): string {
  // Chinese, Japanese, and Korean characters take about twice the width of Latin ones.
  const width = text.length + (text.match(/[\u2e80-\ud7ff\uf900-\ufaff]/g)?.length ?? 0);
  if (width > 600) return 'text-[15px] leading-[1.6]';
  if (width > 200 || mode === 'polish') return 'text-[16.5px] leading-[1.6] tracking-[-0.008em]';
  return 'text-[19px] font-medium leading-[1.42] tracking-[-0.014em]';
}

export function YoriCard({
  layout,
  initialText = '',
  initialContext,
  initialMode = 'translate',
  translateOnOpen = true,
  onTextChange,
  onClose,
  onOpenSettings,
}: YoriCardProps) {
  const t = useI18n();
  const locale = useLocale();
  const { settings, isLoading: settingsLoading } = useSettings();
  const isPopup = layout === 'popup';
  const hasApiKey = !!settings.apiKeys[settings.provider];
  const needsOnboarding = !settings.nativeLanguage || !settings.learningLanguage || !hasApiKey;
  const isTranslationReady =
    !settingsLoading && !!settings.nativeLanguage && !!settings.learningLanguage;

  // Go to setup instead of opening. Once open, the card stays, because closing it would lose typed text.
  const [hasCheckedSetup, setHasCheckedSetup] = useState(false);
  useEffect(() => {
    if (settingsLoading || hasCheckedSetup) return;
    setHasCheckedSetup(true);
    if (needsOnboarding) {
      browser.runtime.sendMessage({ type: 'open-options-page' });
      onClose?.();
    }
  }, [settingsLoading, hasCheckedSetup, needsOnboarding, onClose]);

  const [mode, setModeState] = useState<CardMode>(initialMode);
  const [isEditing, setIsEditing] = useState(!initialText);
  const [showSettings, setShowSettings] = useState(false);
  const [summaryLength, setSummaryLength] = useState<SummaryLength>('medium');

  const translation = useTranslation({
    initialText,
    initialContext,
    initialMode,
    nativeLang: settings.nativeLanguage ?? 'en',
    learningLang: settings.learningLanguage ?? 'en',
    autoTranslate: settings.autoTranslate,
    isReady: isTranslationReady,
    translateOnOpen,
    settings,
  });
  const { text, sourceLang } = translation;
  const summary = useSummarize();
  const { isSpeaking, error: speechError, speak, stop } = useTTS();

  useEffect(() => {
    onTextChange?.(text);
  }, [text, onTextChange]);

  const answer = (translation.result ?? translation.partialResult) as Answer | null;
  const answerText = answer?.translation ?? answer?.polishedText ?? '';
  const answerLang = mode === 'polish' ? sourceLang : translation.targetLang;
  const { examples, insights } = getNotes(answer);

  // With no answer to show, such as when automatic translation is off, the text waits in the editor.
  const showComposer = isPopup || isEditing || translation.isIdle;
  const showAnswer = isPopup ? !!answer || translation.isLoading || !!translation.error : true;

  const changeMode = (newMode: CardMode) => {
    if (newMode === mode) return;
    setModeState(newMode);
    if (newMode === 'summarize') {
      // Keep a finished translation to come back to, but don't pay for one nobody is waiting on.
      if (translation.isLoading) translation.clearResults();
      return;
    }
    summary.clear();
    translation.setMode(newMode);
    if (settings.autoTranslate && text.trim()) setIsEditing(false);
  };

  const changeLanguage = (change: () => void) => {
    change();
    if (settings.autoTranslate && text.trim()) setIsEditing(false);
  };

  const changeText = (newText: string) => {
    lookup.close();
    translation.setText(newText);
    if (mode === 'summarize') summary.clear();
  };

  // What's being read, or couldn't be, belongs to what was showing.
  // biome-ignore lint/correctness/useExhaustiveDependencies: these are the triggers, not inputs.
  useEffect(
    () => stop,
    [text, mode, sourceLang, translation.targetLang, translation.result, settings.ttsEnabled, stop],
  );

  const isBusy = mode === 'summarize' ? summary.isLoading : translation.isLoading;

  const submit = () => {
    if (!text.trim() || isBusy) return;
    if (mode === 'summarize') {
      summary.doSummarizeText(text, summaryLength);
      return;
    }
    setIsEditing(false);
    // On a page, sending unchanged text goes back to its answer instead of paying for another.
    if (isPopup || !translation.hasResult) translation.translate();
  };

  const summarizeAgain = (length: SummaryLength) =>
    summary.contentType === 'text'
      ? summary.doSummarizeText(text, length)
      : summary.doSummarize(length);

  // Until settings load, it isn't known whether anything will be sent.
  const loadingText =
    !settingsLoading && (mode === 'polish' ? t('common.polishing') : t('common.translating'));
  const openSettings = onOpenSettings ?? (() => setShowSettings(true));

  // Hearing the language you already speak teaches nothing, so Listen reads the other side.
  const isReadingForeign = sourceLang !== settings.nativeLanguage;
  const speech =
    mode === 'translate' && isReadingForeign
      ? { text, lang: sourceLang }
      : { text: answerText, lang: answerLang };

  const cardRef = useRef<HTMLDivElement>(null);
  // The answer has no text field to focus, so keyboard users start from the card itself.
  useEffect(() => {
    if (!isPopup && !settingsLoading && !showComposer)
      cardRef.current?.focus({ preventScroll: true });
  }, [isPopup, settingsLoading, showComposer]);

  const nativeLang = settings.nativeLanguage ?? 'en';
  const lookup = useLookup(cardRef, settings, (element) => {
    if (element instanceof HTMLTextAreaElement) return { context: text, contextLang: sourceLang };
    if (element.closest('[data-answer]')) return { context: answerText, contextLang: answerLang };
    // Notes teach the same language Listen reads, and explain it in the user's own.
    if (element.closest('[data-phrase]')) return { context: speech.text, contextLang: speech.lang };
    return {
      context: element.textContent ?? '',
      contextLang: element.closest('[data-example]') ? speech.lang : nativeLang,
    };
  });

  if (showSettings) {
    return (
      <InlineSettings
        onBack={() => setShowSettings(false)}
        showBackButton={true}
        onStart={() => setShowSettings(false)}
      />
    );
  }

  const languages = mode !== 'summarize' && (
    <div className="flex min-w-0 items-center text-[13px] font-medium text-muted-foreground">
      <LanguageSelect
        label={t('card.translateFrom')}
        value={sourceLang}
        onChange={(lang) => changeLanguage(() => translation.setSourceLang(lang))}
        showChevron={mode === 'polish'}
      />
      {mode === 'translate' && (
        <>
          {isPopup && translation.hasResult ? (
            <IconButton
              icon={ArrowRightLeft}
              label={t('card.swapLanguages')}
              onClick={translation.swapLangs}
              className="size-7 text-muted-foreground"
            />
          ) : (
            <ArrowRight className="size-3.5 shrink-0" strokeWidth={1.75} />
          )}
          <LanguageSelect
            label={t('card.translateTo')}
            value={translation.targetLang}
            onChange={(lang) => changeLanguage(() => translation.setTargetLang(lang))}
            showChevron
          />
        </>
      )}
    </div>
  );

  return (
    <div
      ref={cardRef}
      tabIndex={-1}
      className="flex min-h-0 w-full flex-1 flex-col bg-surface font-sans text-foreground outline-none"
      onMouseUp={lookup.handleSelection}
    >
      {lookup.element}

      {/* Stays mounted, so screen readers hear the start and then the whole answer, not each word. */}
      {mode !== 'summarize' && (
        <output className="sr-only">
          {translation.isLoading ? loadingText : translation.hasResult && answerText}
        </output>
      )}

      {showComposer && (
        <div className="shrink-0 px-6 pt-3 pb-3">
          {/* Above the edge that drags the card. */}
          <div className="relative z-20 -mx-1.5 flex h-8 items-center">
            {languages}
            <IconButton
              icon={Settings2}
              label={t('common.settings')}
              onClick={openSettings}
              className={cn('ml-auto text-muted-foreground', isPopup ? '-mr-0.5' : 'mr-6')}
            />
          </div>
          <Textarea
            value={text}
            onChange={(e) => changeText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !isComposing(e)) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={t(
              mode === 'translate'
                ? 'card.translatePlaceholder'
                : mode === 'polish'
                  ? 'card.polishPlaceholder'
                  : 'card.summarizePlaceholder',
            )}
            minRows={3}
            maxRows={6}
            className="mt-1.5 block leading-[1.6]"
            dir="auto"
            spellCheck={false}
            autoFocus
          />
          <div className="mt-2 flex h-9 items-center">
            <ToggleGroup
              variant="plain"
              className="-ml-2.5"
              options={[
                { value: 'translate', label: t('common.translate') },
                { value: 'polish', label: t('common.polish') },
                ...(isPopup ? [{ value: 'summarize' as const, label: t('common.summarize') }] : []),
              ]}
              value={mode}
              onValueChange={changeMode}
            />
            <div className="ml-auto flex items-center gap-1">
              {isPopup && text && (
                <IconButton
                  icon={X}
                  label={t('card.clear')}
                  onClick={() => {
                    summary.clear();
                    translation.reset();
                  }}
                  className="text-muted-foreground"
                />
              )}
              <IconButton
                icon={isBusy ? Square : ArrowUp}
                label={isBusy ? t('common.cancel') : t(`common.${mode}`)}
                onClick={
                  isBusy
                    ? mode === 'summarize'
                      ? summary.clear
                      : translation.clearResults
                    : submit
                }
                disabled={!isBusy && !text.trim()}
                className="bg-action text-action-foreground hover:bg-action/90 hover:text-action-foreground disabled:bg-surface-highlight disabled:text-foreground"
              />
            </div>
          </div>
        </div>
      )}

      {mode === 'summarize' ? (
        summary.isLoading || summary.result || summary.partialResult || summary.error ? (
          <div className="flex min-h-0 flex-col border-t border-note-border">
            <SummaryView
              summary={summary}
              length={summaryLength}
              onLengthChange={(length) => {
                setSummaryLength(length);
                summarizeAgain(length);
              }}
              onRegenerate={() => summarizeAgain(summaryLength)}
              onOpenSettings={openSettings}
            />
          </div>
        ) : (
          <NotesArea className="p-3">
            <button
              type="button"
              onClick={() => summary.doSummarize(summaryLength)}
              className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 font-medium text-foreground transition-colors hover:bg-tag focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <FileText className="size-4" strokeWidth={1.75} />
              {t('card.summarizeThisPage')}
            </button>
          </NotesArea>
        )
      ) : (
        showAnswer &&
        (isPopup || !showComposer) && (
          <div
            data-output-area
            className={cn('flex min-h-0 flex-col', isPopup && 'border-t border-note-border')}
          >
            {translation.error ? (
              <ErrorMessage
                error={translation.error}
                onRetry={translation.translate}
                onOpenSettings={openSettings}
                onEdit={isPopup ? undefined : () => setIsEditing(true)}
              />
            ) : (
              <>
                <div className="flex min-h-0 shrink-0 flex-col px-6 pt-[22px] pb-3">
                  {answerText ? (
                    <div
                      className={cn(
                        'fade-bottom custom-scrollbar max-h-[var(--answer-max-height,280px)] overflow-y-auto select-text',
                        'pr-[var(--close-button-room,0px)]',
                      )}
                    >
                      {answer?.pronunciation && isReadingForeign && (
                        <p className="mb-0.5 text-sm leading-normal text-muted-foreground">
                          <span data-phrase className="mr-2 font-medium text-foreground/90">
                            {text.trim()}
                          </span>
                          {answer.pronunciation}
                        </p>
                      )}
                      <div
                        data-answer
                        dir={isRTL(answerLang) ? 'rtl' : 'ltr'}
                        className={cn(
                          'whitespace-pre-wrap text-pretty',
                          getAnswerSize(answerText, mode),
                        )}
                      >
                        {mode === 'polish' && translation.hasResult ? (
                          <ChangedText original={text} modified={answerText} />
                        ) : (
                          answerText
                        )}
                      </div>
                      {answer?.pronunciation && !isReadingForeign && (
                        <p className="mt-0.5 text-sm leading-normal text-muted-foreground">
                          {answer.pronunciation}
                        </p>
                      )}
                    </div>
                  ) : (
                    <SkeletonLines />
                  )}

                  <div className="mt-2 flex h-8 items-center">
                    {translation.hasResult ? (
                      <>
                        <div className={cn('flex items-center', mode === 'translate' && '-ml-2')}>
                          <CopyButton getText={() => answerText} labeled={mode === 'polish'} />
                          {settings.ttsEnabled && (
                            <IconButton
                              icon={isSpeaking ? Square : Volume2}
                              label={
                                isSpeaking
                                  ? t('common.stop')
                                  : t('card.listenIn', {
                                      language: getShortLanguageName(speech.lang, locale),
                                    })
                              }
                              onClick={() =>
                                isSpeaking ? stop() : speak(speech.text, speech.lang)
                              }
                              className={cn(mode === 'polish' && 'ml-1.5')}
                            />
                          )}
                          {!isPopup && (
                            <IconButton
                              icon={PencilLine}
                              label={t('card.edit')}
                              onClick={() => setIsEditing(true)}
                            />
                          )}
                        </div>
                        {!isPopup && mode === 'translate' && (
                          <div className="-mr-1.5 ml-auto min-w-0">{languages}</div>
                        )}
                      </>
                    ) : (
                      <span aria-hidden="true" className="text-[13px] text-muted-foreground">
                        {loadingText}
                      </span>
                    )}
                  </div>
                  {speechError && settings.ttsEnabled && (
                    <p role="alert" className="mt-1 text-xs text-destructive">
                      {describeError(speechError, t)}
                    </p>
                  )}
                </div>

                {(examples.length > 0 || insights.length > 0) && (
                  <NotesArea>
                    <LearningNotes examples={examples} insights={insights} />
                  </NotesArea>
                )}
              </>
            )}
          </div>
        )
      )}
    </div>
  );
}

/** One letter is a slip of the mouse, but one Chinese or Japanese character can be a word. */
function canLookUp(text: string): boolean {
  return text.length > 1 || /\p{Script=Han}/u.test(text);
}

interface LookupContext {
  context: string;
  contextLang: LangCode;
}

interface LookupSelection extends LookupContext {
  text: string;
  rect: DOMRect;
}

/** Lets the user look up words they select inside the card. */
function useLookup(
  cardRef: React.RefObject<HTMLDivElement | null>,
  settings: Settings,
  getContext: (element: Element) => LookupContext,
) {
  const [selection, setSelection] = useState<LookupSelection | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  // Close a lookup made with other settings while rendering, before it can send its text again.
  const answerSettings = getAnswerSettings(settings);
  const [lookupSettings, setLookupSettings] = useState(answerSettings);
  if (lookupSettings !== answerSettings) {
    setLookupSettings(answerSettings);
    setSelection(null);
    setIsOpen(false);
  }

  const select = (next: LookupSelection | null) => {
    setSelection(next);
    if (!next) setIsOpen(false);
  };

  const close = useCallback(() => {
    setSelection(null);
    setIsOpen(false);
  }, []);

  const handleSelection = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;

    if (target instanceof HTMLTextAreaElement) {
      const text = target.value.substring(target.selectionStart, target.selectionEnd).trim();
      const rect = new DOMRect(e.clientX, e.clientY, 0, 0);
      select(!canLookUp(text) ? null : { text, rect, ...getContext(target) });
      return;
    }

    type RootWithSelection = Node & { getSelection?: () => Selection | null };
    const root = cardRef.current?.getRootNode() as RootWithSelection | undefined;
    const selected = root?.getSelection ? root.getSelection() : window.getSelection();
    const text = selected?.toString().trim() ?? '';
    if (!selected || !canLookUp(text)) {
      if (selected?.isCollapsed) select(null);
      return;
    }
    if (!target.closest('[data-output-area]')) return;
    const range = selected.getRangeAt(0);
    const { startContainer } = range;
    const element =
      startContainer instanceof Element ? startContainer : startContainer.parentElement;
    if (element) select({ text, rect: range.getBoundingClientRect(), ...getContext(element) });
  };

  const element =
    selection &&
    (isOpen ? (
      <LookupPopover
        text={selection.text}
        rect={selection.rect}
        onClose={close}
        context={selection.context}
        contextLang={selection.contextLang}
        explainInLang={settings.nativeLanguage ?? 'en'}
      />
    ) : (
      <LookupTrigger rect={selection.rect} onTrigger={() => setIsOpen(true)} />
    ));

  return { handleSelection, element, close };
}
