import {
  getAnswerSettings,
  useI18n,
  useSettings,
  useSummarize,
  useTTS,
  useTranslate,
  useTranslation,
} from '@/hooks';
import { describeError } from '@/lib/i18n';
import { isRTL } from '@/lib/lang';
import type {
  ContextWordResult,
  LangCode,
  SelectionContext,
  TranslateMode,
  TranslateResult,
} from '@/lib/types';
import { cn } from '@/lib/utils';
import {
  ArrowRightLeft,
  FileDiff,
  FileText,
  Languages,
  RotateCcw,
  Search,
  SendHorizontal,
  Settings,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DiffView } from './DiffView';
import { ErrorMessage } from './ErrorMessage';
import { InlineSettings } from './InlineSettings';
import { SummaryContent } from './SummaryContent';
import { Button, CopyButton, LanguageSelect, SkeletonLines, Textarea } from './ui';
import { ToggleGroup } from './ui/ToggleGroup';

type CardMode = TranslateMode | 'summarize';

// Enter while an IME is composing (Japanese, Chinese, Korean input) confirms the conversion.
function isComposing(e: React.KeyboardEvent): boolean {
  return e.nativeEvent.isComposing || e.keyCode === 229;
}

interface YoriCardProps {
  initialText?: string;
  initialContext?: SelectionContext;
  initialMode?: TranslateMode;
  /** Translate `initialText` right away. Off when it's a restored draft. */
  translateOnOpen?: boolean;
  onTextChange?: (text: string) => void;
  onClose?: () => void;
  showCloseButton?: boolean;
  showSettingsIcon?: boolean;
  onOpenSettings?: () => void;
}

function getMainText(result: TranslateResult | null): string {
  if (!result) return '';
  if ('translation' in result) return result.translation;
  if ('polishedText' in result) return result.polishedText;
  return '';
}

function getInsights(result: TranslateResult | null): string[] | undefined {
  if (!result || !('insights' in result)) return undefined;
  return result.insights as string[] | undefined;
}

function getPronunciation(result: TranslateResult | null): string | undefined {
  if (!result || !('pronunciation' in result)) return undefined;
  return result.pronunciation;
}

function getContextMeaning(result: TranslateResult | null): string | undefined {
  if (!result || !('meaning' in result)) return undefined;
  return (result as ContextWordResult).meaning;
}

function getContextRole(result: TranslateResult | null): string | undefined {
  if (!result || !('role' in result)) return undefined;
  return (result as ContextWordResult).role;
}

function getContextIdiom(
  result: TranslateResult | null,
): { phrase: string; meaning: string } | undefined {
  if (!result || !('idiom' in result)) return undefined;
  return (result as ContextWordResult).idiom;
}

function getContextOtherMeanings(
  result: TranslateResult | null,
): Array<{ meaning: string; context: string }> | undefined {
  if (!result || !('otherMeanings' in result)) return undefined;
  return (result as ContextWordResult).otherMeanings;
}

type Example = { sentence: string; translation: string };

// While streaming, the last example can arrive as an empty object or without its translation yet.
function getExamples(result: TranslateResult | null): Example[] {
  if (!result || !('examples' in result)) return [];
  const examples = (result.examples ?? []) as Partial<Example>[];
  return examples.filter((ex): ex is Example => !!ex?.sentence);
}

// Matches the popover's max-h-80 content area plus padding.
const POPOVER_MAX_HEIGHT = 344;

function SelectionPopover({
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
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onClose();
      }
    }
    // Capture at the window so Escape dismisses the popover before anything closes the card, even when
    // focus is on the page.
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [onClose]);

  const meaning = getContextMeaning(result);
  const pronunciation = getPronunciation(result);
  const role = getContextRole(result);
  const idiom = getContextIdiom(result);
  const otherMeanings = getContextOtherMeanings(result);
  const examples = getExamples(result);
  const insights = getInsights(result);
  const mainText = meaning || getMainText(result);

  const isValidRect = rect.width > 0 || rect.height > 0 || rect.left > 0 || rect.top > 0;
  // Open below the selection when there isn't room for the full popover above it.
  const placeAbove = !isValidRect || rect.top >= POPOVER_MAX_HEIGHT + 16;
  const safeTop = !isValidRect
    ? window.innerHeight / 3
    : placeAbove
      ? rect.top - 8
      : Math.min(rect.bottom + 8, window.innerHeight - POPOVER_MAX_HEIGHT - 8);
  const safeLeft = isValidRect
    ? Math.min(Math.max(140, rect.left + rect.width / 2), window.innerWidth - 140)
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
      className="w-72 bg-background border border-border rounded-lg shadow-xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200"
    >
      <div className="pl-3 pt-3 pb-3 pr-1.5 max-h-80 overflow-y-auto custom-scrollbar">
        {isLoading ? (
          <div className="flex items-center justify-center py-4 space-x-2">
            <div className="w-4 h-4 border-2 border-muted-foreground border-t-foreground rounded-full animate-spin" />
            <span className="text-xs text-muted-foreground">{t('card.lookingUp')}</span>
          </div>
        ) : error ? (
          <div className="text-xs text-destructive">
            {t('card.errorPrefix', { message: describeError(error, t) })}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1">
              <div className="font-medium text-foreground text-sm leading-relaxed">{mainText}</div>
              <div className="flex items-center gap-2 flex-wrap">
                {pronunciation && (
                  <span className="text-xs text-muted-foreground font-mono">{pronunciation}</span>
                )}
                {role && (
                  <span className="text-[10px] text-muted-foreground bg-surface px-1.5 py-0.5 rounded">
                    {role}
                  </span>
                )}
              </div>
            </div>

            {idiom && (
              <div className="bg-warning/10 border border-warning/20 rounded-md p-2 space-y-1">
                <div className="text-xs text-warning font-medium">{idiom.phrase}</div>
                <div className="text-xs text-warning/80">{idiom.meaning}</div>
              </div>
            )}

            {otherMeanings && otherMeanings.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                  {t('card.otherMeanings')}
                </div>
                {otherMeanings.slice(0, 3).map((m) => (
                  <div key={m.meaning} className="text-xs">
                    <span className="text-foreground/90">{m.meaning}</span>
                    <span className="text-muted-foreground ml-1">— {m.context}</span>
                  </div>
                ))}
              </div>
            )}

            {examples.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-border">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                  {t('card.examples')}
                </div>
                {examples.slice(0, 2).map((ex) => (
                  <div key={ex.sentence} className="text-xs space-y-0.5">
                    <div className="text-foreground/90">{ex.sentence}</div>
                    <div className="text-muted-foreground">{ex.translation}</div>
                  </div>
                ))}
              </div>
            )}

            {insights && insights.length > 0 && (
              <ul className="space-y-1 pt-2 border-t border-border">
                {insights.slice(0, 3).map((insight) => (
                  <li
                    key={insight}
                    className="flex gap-2 text-xs text-muted-foreground leading-relaxed"
                  >
                    <span className="text-muted-foreground/60 select-none">•</span>
                    <span>{insight}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function SelectionTrigger({ rect, onTrigger }: { rect: DOMRect; onTrigger: () => void }) {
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
        className="bg-surface hover:bg-surface/80 text-foreground text-xs font-medium px-2 py-1 rounded-md shadow-lg border border-border flex items-center gap-1.5 transition-colors"
      >
        <Search className="w-3 h-3" />
        {t('card.lookup')}
      </button>
    </div>
  );
}

export function YoriCard({
  initialText = '',
  initialContext,
  initialMode = 'translate',
  translateOnOpen = true,
  onTextChange,
  onClose,
  showCloseButton = true,
  showSettingsIcon = true,
  onOpenSettings,
}: YoriCardProps) {
  const t = useI18n();
  const { settings, isLoading: settingsLoading } = useSettings();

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

  const {
    result: summaryResult,
    partialResult: summaryPartialResult,
    isLoading: isSummarizing,
    error: summarizeError,
    phase: summarizePhase,
    contentType: summaryContentType,
    doSummarize,
    doSummarizeText,
    abort: abortSummarize,
    clear: clearSummarize,
  } = useSummarize();

  const [showSettings, setShowSettings] = useState(false);
  const [speakingTarget, setSpeakingTarget] = useState<'input' | 'output' | null>(null);
  const [lastSpeechTarget, setLastSpeechTarget] = useState<'input' | 'output' | null>(null);
  const [showSelectionResult, setShowSelectionResult] = useState(false);
  const [showDiff, setShowDiff] = useState(false);
  const [selection, setSelection] = useState<{
    text: string;
    rect: DOMRect;
    source: 'input' | 'output';
    context: string;
    contextLang: LangCode;
  } | null>(null);

  const [summarizeText, setSummarizeText] = useState('');

  const typedText = mode === 'summarize' ? summarizeText : translation.text;
  useEffect(() => {
    onTextChange?.(typedText);
  }, [typedText, onTextChange]);

  const hasCheckedInitialSettings = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const summaryMarkdownRef = useRef<HTMLDivElement>(null);
  const { isSpeaking, error: speechError, speak, stop } = useTTS();

  const displayResult = useMemo(() => {
    if (translation.result) return translation.result;
    if (translation.partialResult && Object.keys(translation.partialResult).length > 0) {
      return translation.partialResult as TranslateResult;
    }
    return null;
  }, [translation.result, translation.partialResult]);

  const mainText = getMainText(displayResult);
  const pronunciation = getPronunciation(displayResult);
  const examples = getExamples(displayResult);
  const insights = getInsights(displayResult);
  const hasResult = displayResult && mainText;

  const setMode = useCallback(
    (newMode: CardMode) => {
      const prevMode = mode;
      setModeState(newMode);

      if (newMode === 'summarize') {
        setSummarizeText(translation.text);
        // Keep a finished translation to come back to, but don't pay for one nobody is waiting on.
        if (translation.isLoading) translation.clearResults();
        setShowDiff(false);
      } else if (prevMode === 'summarize') {
        translation.setText(summarizeText);
        translation.setMode(newMode);
        clearSummarize();
      } else {
        translation.setMode(newMode);
        setShowDiff(false);
      }
    },
    [mode, translation, clearSummarize, summarizeText],
  );

  useEffect(() => {
    if (settingsLoading || hasCheckedInitialSettings.current) return;

    const hasKey = !!settings.apiKeys[settings.provider];

    if (!hasKey) {
      setShowSettings(true);
    }
    hasCheckedInitialSettings.current = true;
  }, [settingsLoading, settings.provider, settings.apiKeys]);

  const handleSpeak = useCallback(
    (text: string, lang: LangCode, target: 'input' | 'output') => {
      if (isSpeaking && speakingTarget === target) {
        stop();
        setSpeakingTarget(null);
      } else {
        stop();
        setSpeakingTarget(target);
        setLastSpeechTarget(target);
        speak(text, lang);
      }
    },
    [isSpeaking, speakingTarget, speak, stop],
  );

  useEffect(() => {
    if (!isSpeaking) setSpeakingTarget(null);
  }, [isSpeaking]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey && !isComposing(e)) {
        e.preventDefault();
        if (!translation.isLoading) {
          translation.translate();
        }
      }
    },
    [translation],
  );

  const handleSwapLanguages = useCallback(() => {
    translation.swapLangs();
  }, [translation]);

  const handleClear = useCallback(() => {
    translation.setText('');
    translation.reset();
  }, [translation]);

  const handleSelection = useCallback(
    (e: React.MouseEvent) => {
      const target = e.target as HTMLElement;

      const isFromTextarea = target.tagName === 'TEXTAREA';
      const isFromOutput = target.closest('[data-output-area]') !== null;

      if (isFromTextarea) {
        const textarea = target as HTMLTextAreaElement;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;

        if (start === end) {
          setSelection(null);
          return;
        }

        const text = textarea.value.substring(start, end).trim();
        if (text.length < 2) {
          setSelection(null);
          return;
        }

        const rect = new DOMRect(e.clientX, e.clientY, 0, 0);
        setSelection({
          text,
          rect,
          source: 'input',
          context: translation.text,
          contextLang: translation.sourceLang,
        });
        return;
      }

      const rootNode = inputRef.current?.getRootNode();

      type ShadowRootWithSelection = ShadowRoot & { getSelection?: () => Selection | null };
      const shadowRoot =
        rootNode instanceof ShadowRoot ? (rootNode as ShadowRootWithSelection) : null;
      const selectionObj =
        shadowRoot && typeof shadowRoot.getSelection === 'function'
          ? shadowRoot.getSelection()
          : window.getSelection();

      if (!selectionObj || selectionObj.toString().trim().length < 2) {
        if (selectionObj?.isCollapsed) {
          setSelection(null);
        }
        return;
      }

      const selectedText = selectionObj.toString().trim();
      const range = selectionObj.getRangeAt(0);
      const rect = range.getBoundingClientRect();

      const displayTargetLang = mode === 'polish' ? translation.sourceLang : translation.targetLang;

      setSelection({
        text: selectedText,
        rect,
        source: isFromOutput ? 'output' : 'input',
        context: isFromOutput ? mainText : translation.text,
        contextLang: isFromOutput ? displayTargetLang : translation.sourceLang,
      });
    },
    [translation.text, translation.sourceLang, translation.targetLang, mainText, mode],
  );

  useEffect(() => {
    if (!selection) setShowSelectionResult(false);
  }, [selection]);

  // Close a lookup made with other settings while rendering, before it can send its text again.
  const answerSettings = getAnswerSettings(settings);
  const [lookupSettings, setLookupSettings] = useState(answerSettings);
  if (lookupSettings !== answerSettings) {
    setLookupSettings(answerSettings);
    setSelection(null);
    setShowSelectionResult(false);
  }

  const handleOpenSettings = onOpenSettings || (() => setShowSettings(true));
  const displayTargetLang = mode === 'polish' ? translation.sourceLang : translation.targetLang;

  return (
    <div
      className="font-sans w-full flex-1 min-h-0 flex flex-col bg-background text-foreground overflow-hidden"
      onMouseUp={handleSelection}
    >
      {!hasApiKey && onOpenSettings ? (
        <div className="flex flex-col items-center justify-center p-8 text-center min-h-[280px]">
          <div className="w-12 h-12 bg-surface rounded-xl flex items-center justify-center mb-4">
            <Settings className="h-5 w-5 text-muted-foreground" />
          </div>
          <h3 className="text-sm font-medium text-foreground mb-1">{t('card.setupRequired')}</h3>
          <p className="text-xs text-muted-foreground mb-4">{t('card.setupDescription')}</p>
          <Button onClick={onOpenSettings} size="sm" variant="secondary">
            {t('common.settings')}
          </Button>
        </div>
      ) : showSettings ? (
        <InlineSettings
          onBack={() => setShowSettings(false)}
          showBackButton={true}
          onStart={() => setShowSettings(false)}
        />
      ) : (
        <div className="flex flex-col flex-1 min-h-0 p-4 gap-4 overflow-hidden">
          {selection && !showSelectionResult && (
            <SelectionTrigger
              rect={selection.rect}
              onTrigger={() => setShowSelectionResult(true)}
            />
          )}
          {selection && showSelectionResult && (
            <SelectionPopover
              text={selection.text}
              rect={selection.rect}
              onClose={() => setSelection(null)}
              context={selection.context}
              contextLang={selection.contextLang}
              explainInLang={settings.nativeLanguage ?? 'en'}
            />
          )}

          <div className="flex items-center justify-between shrink-0">
            <ToggleGroup
              options={[
                { value: 'translate', label: t('common.translate'), icon: Languages },
                { value: 'polish', label: t('common.polish'), icon: Sparkles },
                { value: 'summarize', label: t('common.summarize'), icon: FileText },
              ]}
              value={mode}
              onValueChange={(v) => setMode(v as CardMode)}
            />

            <div className="flex items-center gap-1">
              {showSettingsIcon && (
                <button
                  type="button"
                  onClick={handleOpenSettings}
                  aria-label={t('common.settings')}
                  title={t('common.settings')}
                  className="p-2 text-muted-foreground hover:text-foreground rounded-lg hover:bg-surface transition-colors"
                >
                  <Settings className="w-4 h-4" />
                </button>
              )}
              {showCloseButton && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t('common.close')}
                  title={t('common.close')}
                  className="p-2 text-muted-foreground hover:text-destructive rounded-lg hover:bg-surface transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {mode !== 'summarize' && (
            <div className="flex items-center gap-2 shrink-0">
              <LanguageSelect value={translation.sourceLang} onChange={translation.setSourceLang} />

              <button
                type="button"
                onClick={handleSwapLanguages}
                disabled={mode === 'polish' || !translation.hasResult}
                className={cn(
                  'p-2 rounded-full transition-colors shrink-0',
                  mode === 'polish' || !translation.hasResult
                    ? 'text-muted-foreground/50 cursor-not-allowed'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted',
                )}
                title={t('card.swapLanguages')}
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
              </button>

              <LanguageSelect
                value={displayTargetLang}
                onChange={translation.setTargetLang}
                disabled={mode === 'polish'}
              />
            </div>
          )}

          {mode === 'summarize' ? (
            <>
              {!isSummarizing && !summaryResult && !summaryPartialResult && !summarizeError && (
                <div className="flex flex-col gap-4">
                  <div className="bg-surface rounded-xl px-4 pt-4 pb-2.5 shadow-sm flex flex-col">
                    <Textarea
                      ref={inputRef}
                      value={summarizeText}
                      onChange={(e) => setSummarizeText(e.target.value)}
                      onKeyDown={(e) => {
                        if (
                          e.key === 'Enter' &&
                          !e.shiftKey &&
                          !isComposing(e) &&
                          summarizeText.trim()
                        ) {
                          e.preventDefault();
                          doSummarizeText(summarizeText);
                        }
                      }}
                      placeholder={t('card.summarizePlaceholder')}
                      minRows={3}
                      maxRows={5}
                      spellCheck={false}
                      autoFocus
                    />
                    <div className="pt-2.5 flex justify-end">
                      <button
                        type="button"
                        onClick={() => doSummarizeText(summarizeText)}
                        disabled={!summarizeText.trim()}
                        className={cn(
                          'p-1.5 rounded-md flex items-center justify-center transition-all',
                          summarizeText.trim()
                            ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                            : 'bg-muted text-muted-foreground cursor-not-allowed',
                        )}
                        title={t('common.summarize')}
                      >
                        <SendHorizontal className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-px bg-border/50" />
                    <span className="text-xs text-muted-foreground">{t('common.or')}</span>
                    <div className="flex-1 h-px bg-border/50" />
                  </div>

                  <button
                    type="button"
                    onClick={() => doSummarize()}
                    className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-border/50 bg-surface hover:bg-muted transition-colors text-sm text-muted-foreground hover:text-foreground"
                  >
                    <FileText className="w-4 h-4" />
                    {t('card.summarizeThisPage')}
                  </button>
                </div>
              )}

              {(isSummarizing || summaryResult || summaryPartialResult || summarizeError) && (
                <div className="bg-surface rounded-xl px-4 pt-4 pb-2.5 shadow-sm max-h-[320px] flex flex-col relative animate-in fade-in duration-200">
                  <div className="overflow-y-auto custom-scrollbar flex-1 min-h-0">
                    {summarizeError ? (
                      <ErrorMessage
                        error={summarizeError}
                        onRetry={() =>
                          summaryContentType === 'text'
                            ? doSummarizeText(summarizeText)
                            : doSummarize()
                        }
                        onOpenSettings={handleOpenSettings}
                      />
                    ) : (summaryResult || summaryPartialResult)?.content ? (
                      <SummaryContent
                        ref={summaryMarkdownRef}
                        content={(summaryResult || summaryPartialResult)?.content || ''}
                        enableTimestampLinks={summaryContentType === 'youtube'}
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center py-12 gap-4">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground animate-pulse">
                          <Sparkles className="w-4 h-4" />
                          <span>
                            {summarizePhase === 'extracting'
                              ? t('common.readingContent')
                              : t('common.summarizing')}
                          </span>
                        </div>
                        <SkeletonLines />
                      </div>
                    )}
                  </div>

                  {((summaryResult || summaryPartialResult)?.content || summarizeError) && (
                    <div className="flex items-center justify-end gap-1 pt-2.5">
                      {!isSummarizing && (
                        <button
                          type="button"
                          onClick={clearSummarize}
                          className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                          title={t('card.newSummary')}
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      )}
                      {(summaryResult || summaryPartialResult)?.content && (
                        <CopyButton
                          getText={() => (summaryResult || summaryPartialResult)?.content || ''}
                          getHtml={() => summaryMarkdownRef.current?.innerHTML || ''}
                        />
                      )}
                    </div>
                  )}

                  {isSummarizing && (
                    <div className="absolute top-3 right-3">
                      <button
                        type="button"
                        onClick={abortSummarize}
                        className="p-1.5 rounded-md bg-surface border border-border/50 text-muted-foreground hover:text-destructive hover:border-destructive/30 transition-all shadow-sm"
                        title={t('common.cancel')}
                      >
                        <Square className="w-3 h-3 fill-current" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="h-40 bg-surface rounded-xl px-4 pt-4 pb-2.5 shadow-sm flex flex-col shrink-0">
                <Textarea
                  ref={inputRef}
                  value={translation.text}
                  onChange={(e) => translation.setText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    mode === 'translate'
                      ? t('card.translatePlaceholder')
                      : t('card.polishPlaceholder')
                  }
                  autoResize={false}
                  className="flex-1 min-h-0"
                  spellCheck={false}
                  autoFocus
                />

                <div className="pt-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {translation.text && settings.ttsEnabled && (
                      <button
                        type="button"
                        onClick={() =>
                          handleSpeak(translation.text, translation.sourceLang, 'input')
                        }
                        title={speakingTarget === 'input' ? t('common.stop') : t('common.listen')}
                        className={cn(
                          'p-1.5 rounded-md hover:bg-muted transition-colors',
                          speakingTarget === 'input'
                            ? 'text-accent'
                            : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {speakingTarget === 'input' ? (
                          <Square className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                    {speechError && settings.ttsEnabled && lastSpeechTarget === 'input' && (
                      <span className="text-xs text-destructive">
                        {describeError(speechError, t)}
                      </span>
                    )}
                    {translation.text.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClear}
                        className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                        title={t('card.clear')}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={
                      translation.isLoading ? translation.abort : () => translation.translate()
                    }
                    disabled={!translation.isLoading && !translation.text.trim()}
                    className={cn(
                      'p-1.5 rounded-md flex items-center justify-center transition-all',
                      translation.isLoading
                        ? 'bg-destructive/20 text-destructive hover:bg-destructive/30'
                        : translation.text.trim()
                          ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                          : 'bg-muted text-muted-foreground cursor-not-allowed',
                    )}
                    title={
                      translation.isLoading
                        ? t('common.cancel')
                        : mode === 'polish'
                          ? t('common.polish')
                          : t('common.translate')
                    }
                  >
                    {translation.isLoading ? (
                      <Square className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <SendHorizontal className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {(hasResult || translation.error) && (
                <div className="bg-surface rounded-xl px-4 pt-4 pb-2.5 shadow-sm max-h-[220px] flex flex-col animate-in fade-in duration-200">
                  <div data-output-area className="overflow-y-auto custom-scrollbar flex-1 min-h-0">
                    {translation.error ? (
                      <ErrorMessage
                        error={translation.error}
                        onRetry={() => translation.translate()}
                        onOpenSettings={handleOpenSettings}
                      />
                    ) : (
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <div
                            className={cn(
                              'text-base leading-relaxed text-foreground whitespace-pre-wrap select-text',
                              isRTL(displayTargetLang) && 'text-right',
                            )}
                            dir={isRTL(displayTargetLang) ? 'rtl' : 'ltr'}
                          >
                            {mode === 'polish' && showDiff ? (
                              <DiffView original={translation.text} modified={mainText} />
                            ) : (
                              mainText
                            )}
                          </div>
                          {pronunciation && (
                            <div className="text-xs text-muted-foreground font-mono tracking-wide">
                              {pronunciation}
                            </div>
                          )}
                        </div>

                        {examples.length > 0 && (
                          <div className="space-y-2">
                            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                              {t('card.examples')}
                            </div>
                            {examples.map((ex) => (
                              <div key={ex.sentence} className="text-sm space-y-0.5 select-text">
                                <div className="text-foreground/90">{ex.sentence}</div>
                                <div className="text-muted-foreground">{ex.translation}</div>
                              </div>
                            ))}
                          </div>
                        )}

                        {insights && insights.length > 0 && (
                          <ul className="space-y-1.5">
                            {insights.map((insight) => (
                              <li
                                key={insight}
                                className="flex gap-2 text-sm text-muted-foreground leading-relaxed"
                              >
                                <span className="text-muted-foreground/60 select-none">•</span>
                                <span>{insight}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>

                  {hasResult && (
                    <div className="flex items-center justify-end gap-1.5 pt-2.5">
                      {speechError && settings.ttsEnabled && lastSpeechTarget === 'output' && (
                        <span className="mr-auto text-xs text-destructive">
                          {describeError(speechError, t)}
                        </span>
                      )}
                      {!translation.isLoading && (
                        <button
                          type="button"
                          onClick={() => translation.translate()}
                          className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                          title={t('common.retry')}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {mainText && settings.ttsEnabled && (
                        <button
                          type="button"
                          onClick={() => handleSpeak(mainText, displayTargetLang, 'output')}
                          className={cn(
                            'p-1.5 rounded-md hover:bg-muted transition-colors',
                            speakingTarget === 'output'
                              ? 'text-accent'
                              : 'text-muted-foreground hover:text-foreground',
                          )}
                          title={
                            speakingTarget === 'output' ? t('common.stop') : t('common.listen')
                          }
                        >
                          {speakingTarget === 'output' ? (
                            <Square className="w-3.5 h-3.5 fill-current" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                      {mode === 'polish' && (
                        <button
                          type="button"
                          onClick={() => setShowDiff(!showDiff)}
                          className={cn(
                            'p-1.5 rounded-md transition-colors',
                            showDiff
                              ? 'bg-muted text-foreground'
                              : 'hover:bg-muted text-muted-foreground hover:text-foreground',
                          )}
                          title={showDiff ? t('card.hideChanges') : t('card.showChanges')}
                        >
                          <FileDiff className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <CopyButton getText={() => mainText} />
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
