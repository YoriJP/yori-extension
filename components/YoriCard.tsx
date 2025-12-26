import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Copy, Check, X, Settings, Volume2, Square, ArrowRightLeft, Sparkles, Languages, RotateCcw, SendHorizontal, Search, FileText, FileDiff } from 'lucide-react';
import { Button, Textarea, LanguageSelect, SkeletonLines } from './ui';
import { DiffView } from './DiffView';
import { InlineSettings } from './InlineSettings';
import { useTranslate, useSettings, useTTS, useSummarize } from '@/hooks';
import { detectLanguage, determineTargetLanguage, isRTL } from '@/lib/lang';
import { cn } from '@/lib/utils';
import type {
  LangCode,
  TranslateMode,
  TranslateResult,
  ContextWordResult,
} from '@/lib/types';

type CardMode = TranslateMode | 'summarize';

interface YoriCardProps {
  initialText?: string;
  initialMode?: CardMode;
  autoStartSummarize?: boolean;
  isFixedMode?: boolean;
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

function getContextIdiom(result: TranslateResult | null): { phrase: string; meaning: string } | undefined {
  if (!result || !('idiom' in result)) return undefined;
  return (result as ContextWordResult).idiom;
}

function getContextOtherMeanings(result: TranslateResult | null): Array<{ meaning: string; context: string }> | undefined {
  if (!result || !('otherMeanings' in result)) return undefined;
  return (result as ContextWordResult).otherMeanings;
}

function getContextExamples(result: TranslateResult | null): Array<{ sentence: string; translation: string }> | undefined {
  if (!result || !('examples' in result)) return undefined;
  const examples = (result as ContextWordResult).examples;
  if (examples && examples.length > 0 && typeof examples[0] === 'object' && 'sentence' in examples[0]) {
    return examples as Array<{ sentence: string; translation: string }>;
  }
  return undefined;
}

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
      explainInLang
    );
  }, [text, context, contextLang, explainInLang, doTranslate]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  const meaning = getContextMeaning(result);
  const pronunciation = getPronunciation(result);
  const role = getContextRole(result);
  const idiom = getContextIdiom(result);
  const otherMeanings = getContextOtherMeanings(result);
  const contextExamples = getContextExamples(result);
  const insights = getInsights(result);
  const mainText = meaning || getMainText(result);

  const isValidRect = rect.width > 0 || rect.height > 0 || rect.left > 0 || rect.top > 0;
  const safeTop = isValidRect ? Math.max(80, rect.top - 8) : window.innerHeight / 3;
  const safeLeft = isValidRect 
    ? Math.min(Math.max(140, rect.left + rect.width / 2), window.innerWidth - 140)
    : window.innerWidth / 2;

  const style: React.CSSProperties = {
    position: 'fixed',
    top: `${safeTop}px`,
    left: `${safeLeft}px`,
    transform: 'translate(-50%, -100%)',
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
            <span className="text-xs text-muted-foreground">Looking up...</span>
          </div>
        ) : error ? (
          <div className="text-xs text-red-400">Error: {error.message}</div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1">
              <div className="font-medium text-foreground text-sm leading-relaxed">{mainText}</div>
              <div className="flex items-center gap-2 flex-wrap">
                {pronunciation && (
                  <span className="text-xs text-muted-foreground font-mono">{pronunciation}</span>
                )}
                {role && (
                  <span className="text-[10px] text-muted-foreground bg-surface px-1.5 py-0.5 rounded">{role}</span>
                )}
              </div>
            </div>
            
            {idiom && (
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-md p-2 space-y-1">
                <div className="text-xs text-amber-300 font-medium">{idiom.phrase}</div>
                <div className="text-xs text-amber-200/80">{idiom.meaning}</div>
              </div>
            )}

            {otherMeanings && otherMeanings.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Other meanings
                </div>
                {otherMeanings.slice(0, 3).map((m, i) => (
                  <div key={i} className="text-xs">
                    <span className="text-foreground/90">{m.meaning}</span>
                    <span className="text-muted-foreground ml-1">— {m.context}</span>
                  </div>
                ))}
              </div>
            )}

            {contextExamples && contextExamples.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-border">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Examples
                </div>
                {contextExamples.slice(0, 2).map((ex, i) => (
                  <div key={i} className="text-xs space-y-0.5">
                    <div className="text-foreground/90">{ex.sentence}</div>
                    <div className="text-muted-foreground">{ex.translation}</div>
                  </div>
                ))}
              </div>
            )}

            {insights && insights.length > 0 && (
              <ul className="space-y-1 pt-2 border-t border-border">
                {insights.slice(0, 3).map((insight, i) => (
                  <li key={i} className="flex gap-2 text-xs text-muted-foreground leading-relaxed">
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

export function YoriCard({
  initialText = '',
  initialMode = 'translate',
  autoStartSummarize = false,
  isFixedMode = false,
  onClose,
  showCloseButton = true,
  showSettingsIcon = true,
  onOpenSettings,
}: YoriCardProps) {
  const { settings, isLoading: settingsLoading } = useSettings();
  const {
    result,
    partialResult,
    isLoading,
    error,
    sourceLang: detectedSourceLang,
    doTranslate,
    abort,
    clear,
  } = useTranslate();

  const hasApiKey = !!settings.apiKeys[settings.provider];
  const needsOnboarding = !settings.nativeLanguage || !settings.learningLanguage || !hasApiKey;

  useEffect(() => {
    if (!settingsLoading && needsOnboarding) {
      browser.runtime.sendMessage({ type: 'open-options-page' });
      onClose?.();
    }
  }, [settingsLoading, needsOnboarding, onClose]);

  const [inputText, setInputText] = useState(initialText);
  const [mode, setMode] = useState<CardMode>(initialMode);
  const [sourceLang, setSourceLang] = useState<LangCode>(
    settings.nativeLanguage ?? 'en'
  );
  const [targetLang, setTargetLang] = useState<LangCode>(
    settings.learningLanguage ?? 'ja'
  );
  const [copied, setCopied] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [speakingTarget, setSpeakingTarget] = useState<'input' | 'output' | null>(null);
  const hasCheckedInitialSettings = useRef(false);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const prevModeRef = useRef(mode);
  const prevSourceLangRef = useRef(sourceLang);
  const prevTargetLangRef = useRef(targetLang);
  const { isSpeaking, speak, stop } = useTTS();

  const {
    result: summaryResult,
    partialResult: summaryPartialResult,
    isLoading: isSummarizing,
    error: summarizeError,
    doSummarize,
    doSummarizeText,
    abort: abortSummarize,
    clear: clearSummarize,
  } = useSummarize();
  
  const [selection, setSelection] = useState<{
    text: string;
    rect: DOMRect;
    source: 'input' | 'output';
    context: string;
    contextLang: LangCode;
  } | null>(null);

  const displayResult = useMemo(() => {
    if (result) return result;
    if (partialResult && Object.keys(partialResult).length > 0) {
      return partialResult as TranslateResult;
    }
    return null;
  }, [result, partialResult]);

  const mainText = getMainText(displayResult);
  const pronunciation = getPronunciation(displayResult);
  const insights = getInsights(displayResult);

  const detectedInputLang = useMemo(() => {
    if (inputText.trim()) {
      return detectLanguage(inputText);
    }
    return sourceLang;
  }, [inputText, sourceLang]);

  useEffect(() => {
    if (settingsLoading || hasCheckedInitialSettings.current) return;
    
    const hasKey = !!settings.apiKeys[settings.provider];
    
    if (!hasKey) {
      setShowSettings(true);
    }
    hasCheckedInitialSettings.current = true;
  }, [settingsLoading, settings.provider, settings.apiKeys]);

  const hasAutoStarted = useRef(false);
  useEffect(() => {
    if (
      autoStartSummarize &&
      initialMode === 'summarize' &&
      !hasAutoStarted.current &&
      !isSummarizing &&
      !summaryResult &&
      !settingsLoading
    ) {
      const hasKey = !!settings.apiKeys[settings.provider];
      
      if (hasKey) {
        hasAutoStarted.current = true;
        doSummarize();
      }
    }
  }, [autoStartSummarize, initialMode, isSummarizing, summaryResult, settingsLoading, settings.provider, settings.apiKeys, doSummarize]);

  const handleSpeak = useCallback(
    (text: string, lang: LangCode, target: 'input' | 'output') => {
      if (isSpeaking && speakingTarget === target) {
        stop();
        setSpeakingTarget(null);
      } else {
        stop();
        setSpeakingTarget(target);
        speak(text, lang);
      }
    },
    [isSpeaking, speakingTarget, speak, stop]
  );

  useEffect(() => {
    if (!isSpeaking) setSpeakingTarget(null);
  }, [isSpeaking]);

  useEffect(() => {
    if (settings.learningLanguage) {
      setTargetLang(settings.learningLanguage);
    }
  }, [settings.learningLanguage]);

  useEffect(() => {
    if (!initialText && settings.nativeLanguage) {
      setSourceLang(settings.nativeLanguage);
    }
  }, [settings.nativeLanguage, initialText]);

  useEffect(() => {
    if (!initialText || settingsLoading) return;

    setInputText(initialText);
    const detected = detectLanguage(initialText);
    setSourceLang(detected);

    const target = determineTargetLanguage(detected, settings.nativeLanguage!, settings.learningLanguage!);
    setTargetLang(target);

    if (settings.autoTranslate) {
      doTranslate(initialText, 'translate', detected, target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialText, settingsLoading, settings.autoTranslate]);

  useEffect(() => {
    if (detectedSourceLang) setSourceLang(detectedSourceLang);
  }, [detectedSourceLang]);

  const handleTranslate = useCallback(() => {
    if (!inputText.trim() || mode === 'summarize') return;
    
    const detectedSource = detectLanguage(inputText);
    setSourceLang(detectedSource);
    
    let finalTarget = targetLang;
    if (detectedSource === finalTarget) {
      finalTarget = determineTargetLanguage(detectedSource, settings.nativeLanguage!, settings.learningLanguage!);
      setTargetLang(finalTarget);
    }
    
    doTranslate(inputText, mode as TranslateMode, detectedSource, finalTarget);
  }, [inputText, mode, targetLang, settings.nativeLanguage, settings.learningLanguage, doTranslate]);

  useEffect(() => {
    const modeChanged = prevModeRef.current !== mode;
    const sourceLangChanged = prevSourceLangRef.current !== sourceLang;
    const targetLangChanged = prevTargetLangRef.current !== targetLang;

    prevModeRef.current = mode;
    prevSourceLangRef.current = sourceLang;
    prevTargetLangRef.current = targetLang;

    if (mode === 'summarize') {
      if (modeChanged) {
        clear();
        clearSummarize();
      }
      return;
    }

    if (modeChanged) {
      clearSummarize();
      setShowDiff(false);
    }

    if (!modeChanged && !sourceLangChanged && !targetLangChanged) return;
    if (!inputText.trim()) return;

    const detectedSource = detectLanguage(inputText);
    const effectiveTarget = mode === 'polish' ? detectedSource : targetLang;

    doTranslate(inputText, mode as TranslateMode, detectedSource, effectiveTarget);
  }, [mode, sourceLang, targetLang, inputText, doTranslate, clear, clearSummarize]);

  const handleSwapLanguages = useCallback(() => {
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
    if (mainText) {
      setInputText(mainText);
      clear();
    }
  }, [sourceLang, targetLang, mainText, clear]);

  const handleCopy = useCallback(async () => {
    if (!mainText) return;
    await navigator.clipboard.writeText(mainText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [mainText]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (!isLoading) {
          handleTranslate();
        }
      }
      if (e.key === 'Escape') {
        onClose?.();
      }
    },
    [handleTranslate, onClose, isLoading]
  );

  const handleSelection = useCallback((e: React.MouseEvent) => {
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
        context: inputText,
        contextLang: sourceLang,
      });
      return;
    }
    
    const rootNode = inputRef.current?.getRootNode();

    type ShadowRootWithSelection = ShadowRoot & { getSelection?: () => Selection | null };
    const shadowRoot = rootNode instanceof ShadowRoot ? (rootNode as ShadowRootWithSelection) : null;
    const selectionObj =
      shadowRoot && typeof shadowRoot.getSelection === 'function'
        ? shadowRoot.getSelection()
        : window.getSelection();

    if (!selectionObj || selectionObj.toString().trim().length < 2) {
      if (selectionObj && selectionObj.isCollapsed) {
        setSelection(null);
      }
      return;
    }

    const text = selectionObj.toString().trim();

    const range = selectionObj.getRangeAt(0);
    const rect = range.getBoundingClientRect();

    setSelection({ 
      text, 
      rect,
      source: isFromOutput ? 'output' : 'input',
      context: isFromOutput ? mainText : inputText,
      contextLang: isFromOutput ? targetLang : sourceLang,
    });
  }, [inputText, mainText, sourceLang, targetLang]);

  const handleOpenSettings = onOpenSettings || (() => setShowSettings(true));
  const hasResult = displayResult && mainText;

  const isSummarizeOnly = isFixedMode && mode === 'summarize';

  const SelectionTrigger = () => {
    if (!selection) return null;

    const rect = selection.rect;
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
                    onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setShowSelectionResult(true);
                    }}
                    className="bg-surface hover:bg-surface/80 text-foreground text-[13px] font-medium px-3 py-1.5 rounded-lg shadow-lg border border-border flex items-center gap-2 transition-colors"
                >
                    <Search className="w-3.5 h-3.5" />
                    Lookup
                </button>
        </div>
    );
  };

  const [showSelectionResult, setShowSelectionResult] = useState(false);
  const [showDiff, setShowDiff] = useState(false);

  useEffect(() => {
      if (!selection) setShowSelectionResult(false);
  }, [selection]);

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
          <h3 className="text-sm font-medium text-foreground mb-1">Setup Required</h3>
          <p className="text-xs text-muted-foreground mb-4">Add your API key to start.</p>
          <Button onClick={onOpenSettings} size="sm" variant="secondary">Settings</Button>
        </div>
      ) : showSettings ? (
        <InlineSettings 
          onBack={() => setShowSettings(false)} 
          showBackButton={true}
          onStart={() => setShowSettings(false)}
        />
      ) : (
        <div className="flex flex-col flex-1 min-h-0 p-5 gap-4 overflow-hidden">
          {selection && !showSelectionResult && <SelectionTrigger />}
          {selection && showSelectionResult && (
              <SelectionPopover 
                  text={selection.text}
                  rect={selection.rect}
                  onClose={() => setSelection(null)}
                  context={selection.context}
                  contextLang={selection.contextLang}
                  explainInLang={settings.nativeLanguage!}
              />
          )}

          <div className="flex items-center justify-between min-h-[40px]">
            {!isSummarizeOnly ? (
              <div className="flex items-center gap-1 bg-surface p-1 rounded-lg">
                {[
                  { id: 'translate', label: 'Translate', icon: Languages },
                  { id: 'polish', label: 'Polish', icon: Sparkles },
                  { id: 'summarize', label: 'Summarize', icon: FileText },
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMode(m.id as CardMode)}
                    className={cn(
                      "flex items-center gap-2 px-3.5 py-2 rounded-md text-[13px] font-medium transition-all",
                      mode === m.id
                        ? "bg-muted text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground hover:bg-surface"
                    )}
                  >
                    <m.icon className={cn("w-4 h-4", mode === m.id ? "text-accent" : "opacity-70")} />
                    {m.label}
                  </button>
                ))}
              </div>
            ) : (
               <div className="flex items-center gap-2.5 px-1">
                 <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
                   <Sparkles className="w-4.5 h-4.5 text-primary" />
                 </div>
                 <span className="font-semibold text-[15px]">Summary</span>
               </div>
            )}

            <div className="flex items-center gap-1">
               {showSettingsIcon && (
                <button 
                  onClick={handleOpenSettings}
                  className="p-2 text-muted-foreground hover:text-foreground rounded-lg hover:bg-surface transition-colors"
                >
                  <Settings className="w-4 h-4" />
                </button>
              )}
              {showCloseButton && onClose && (
                <button 
                  onClick={onClose}
                  className="p-2 text-muted-foreground hover:text-red-400 rounded-lg hover:bg-surface transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {mode !== 'summarize' && (
            <div className="flex items-center gap-2">
                <LanguageSelect value={sourceLang} onChange={setSourceLang} />
                
                <button 
                  onClick={handleSwapLanguages}
                  disabled={mode === 'polish'}
                  className={cn(
                    'p-2 rounded-full transition-colors shrink-0',
                    mode === 'polish'
                      ? 'text-muted-foreground/50 cursor-not-allowed'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                  )}
                  title="Swap Languages"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                </button>

                <LanguageSelect 
                  value={mode === 'polish' ? detectedInputLang : targetLang} 
                  onChange={setTargetLang} 
                  disabled={mode === 'polish'}
                />
            </div>
          )}

          <div className="flex-1 flex flex-col min-h-0 gap-4 overflow-hidden">
              {mode === 'summarize' ? (
                <>
                  {/* Input area for text summarization */}
                  {!isSummarizing && !summaryResult && !summaryPartialResult && !summarizeError && (
                    <div className="flex flex-col gap-4">
                      {/* Text input */}
                      <div className="group relative bg-surface rounded-xl transition-colors pl-4 pt-4 pb-12 pr-2 flex flex-col shadow-sm">
                        <Textarea
                          ref={inputRef}
                          value={inputText}
                          onChange={(e) => setInputText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey && inputText.trim()) {
                              e.preventDefault();
                              doSummarizeText(inputText);
                            }
                            if (e.key === 'Escape') {
                              onClose?.();
                            }
                          }}
                          placeholder="Enter text to summarize..."
                          className="flex-1 w-full resize-none bg-transparent border-none p-0 pr-2 text-[15px] leading-relaxed placeholder:text-muted-foreground focus:ring-0 text-foreground selection:bg-accent/30 overflow-y-auto custom-scrollbar min-h-[80px]"
                          spellCheck={false}
                          autoFocus
                        />
                        
                        <div className="absolute bottom-3 right-3">
                          <button
                            onClick={() => doSummarizeText(inputText)}
                            disabled={!inputText.trim()}
                            className={cn(
                              "p-1.5 rounded-md flex items-center justify-center transition-all",
                              inputText.trim() 
                                ? "bg-primary text-primary-foreground hover:bg-primary/90" 
                                : "bg-muted text-muted-foreground cursor-not-allowed"
                            )}
                            title="Summarize"
                          >
                            <SendHorizontal className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Or divider */}
                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-px bg-border/50" />
                        <span className="text-xs text-muted-foreground">or</span>
                        <div className="flex-1 h-px bg-border/50" />
                      </div>

                      {/* Summarize page button */}
                      <button
                        onClick={doSummarize}
                        className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-border/50 bg-surface hover:bg-muted transition-colors text-sm text-muted-foreground hover:text-foreground"
                      >
                        <FileText className="w-4 h-4" />
                        Summarize this page
                      </button>
                    </div>
                  )}

                  {/* Loading/Result state */}
                  {(isSummarizing || summaryResult || summaryPartialResult || summarizeError) && (
                    <div className="animate-in fade-in slide-in-from-top-2 duration-200 flex flex-col min-h-0 max-h-80">
                      <div className="bg-surface rounded-xl p-4 relative shadow-sm flex-1 min-h-0 flex flex-col overflow-hidden">
                        
                        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-2 space-y-4">
                          {summarizeError ? (
                            <div className="flex flex-col items-center justify-center py-10 gap-2 text-center">
                              <span className="text-sm text-red-400">{summarizeError.message}</span>
                            </div>
                          ) : (summaryResult || summaryPartialResult)?.summary ? (
                            <>
                              <p className="text-[15px] leading-relaxed text-foreground select-text selection:bg-accent/30">
                                {(summaryResult || summaryPartialResult)?.summary}
                              </p>

                              {(summaryResult || summaryPartialResult)?.keyPoints && 
                               (summaryResult || summaryPartialResult)!.keyPoints!.length > 0 && (
                                <ul className="space-y-2 border-t border-border/40 pt-4">
                                  {(summaryResult || summaryPartialResult)!.keyPoints!.map((point, i) => (
                                    <li key={i} className="flex gap-3 text-sm text-foreground/90 leading-relaxed">
                                      <span className="text-accent select-none shrink-0 mt-1.5">•</span>
                                      <span>{point}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </>
                          ) : (
                            <div className="flex flex-col items-center justify-center py-12 gap-4">
                              <div className="flex items-center gap-2 text-sm text-muted-foreground animate-pulse">
                                <Sparkles className="w-4 h-4" />
                                <span>Summarizing...</span>
                              </div>
                              <SkeletonLines />
                            </div>
                          )}
                        </div>

                        {(summaryResult || summaryPartialResult)?.summary && (
                            <div className="flex items-center justify-end gap-1 pt-3 mt-1 border-t border-border/40">
                              <button
                                onClick={async () => {
                                  const text = (summaryResult || summaryPartialResult)?.summary || '';
                                  await navigator.clipboard.writeText(text);
                                  setCopied(true);
                                  setTimeout(() => setCopied(false), 2000);
                                }}
                                className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                                title={copied ? 'Copied' : 'Copy'}
                              >
                                {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                              </button>
                              
                              {!isSummarizing && (
                                <button
                                  onClick={clearSummarize}
                                  className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                                  title="New"
                                >
                                  <RotateCcw className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                        )}
                        
                        {isSummarizing && (
                             <div className="absolute top-3 right-3">
                                <button
                                  onClick={abortSummarize}
                                  className="p-1.5 rounded-md bg-surface border border-border/50 text-muted-foreground hover:text-red-400 hover:border-red-400/30 transition-all shadow-sm"
                                  title="Cancel"
                                >
                                  <Square className="w-3 h-3 fill-current" />
                                </button>
                             </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="group relative h-40 bg-surface rounded-xl transition-colors pl-4 pt-4 pb-12 pr-2 flex flex-col shadow-sm shrink-0">
                    <Textarea
                      ref={inputRef}
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={mode === 'translate' ? "Enter text to translate..." : "Paste text to polish..."}
                      className="flex-1 w-full resize-none bg-transparent border-none p-0 pr-2 text-[15px] leading-relaxed placeholder:text-muted-foreground focus:ring-0 text-foreground selection:bg-accent/30 overflow-y-auto custom-scrollbar"
                      spellCheck={false}
                      autoFocus
                    />
                    
                    <div className="absolute bottom-3 left-4 right-2 flex items-center justify-between">
                      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        {inputText && settings.ttsEnabled && (
                          <button
                            onClick={() => handleSpeak(inputText, sourceLang, 'input')}
                            className={cn("p-1.5 rounded-md hover:bg-muted transition-colors", speakingTarget === 'input' ? "text-accent" : "text-muted-foreground hover:text-foreground")}
                          >
                            {speakingTarget === 'input' ? <Square className="w-3.5 h-3.5 fill-current" /> : <Volume2 className="w-3.5 h-3.5" />}
                          </button>
                        )}
                        {inputText.length > 0 && (
                          <button 
                            onClick={() => { setInputText(''); clear(); }} 
                            className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                            title="Clear"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      
                      <button
                        onClick={isLoading ? abort : handleTranslate}
                        disabled={!isLoading && !inputText.trim()}
                        className={cn(
                          "p-1.5 rounded-md flex items-center justify-center transition-all",
                          isLoading 
                            ? "bg-red-500/20 text-red-400 hover:bg-red-500/30" 
                            : inputText.trim() 
                              ? "bg-primary text-primary-foreground hover:bg-primary/90" 
                              : "bg-muted text-muted-foreground cursor-not-allowed"
                        )}
                        title={isLoading ? "Cancel" : mode === 'polish' ? 'Polish' : 'Translate'}
                      >
                        {isLoading ? (
                          <Square className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <SendHorizontal className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {(hasResult || error) && (
                <div className="animate-in fade-in slide-in-from-top-2 duration-200 min-h-0 max-h-64 flex flex-col">
                  <div className="bg-surface rounded-xl pl-4 py-4 pr-2 relative shadow-sm flex-1 min-h-0 flex flex-col overflow-hidden">
                    
                    <div data-output-area className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-2">
                        {error ? (
                          <div className="flex items-center justify-center py-8">
                             <span className="text-sm text-red-400 text-center">{error.message}</span>
                          </div>
                        ) : (
                          <div className="space-y-6">
                            <div className="space-y-2">
                              <div className={cn(
                                "text-[15px] font-medium leading-relaxed text-foreground whitespace-pre-wrap select-text selection:bg-accent/30",
                                isRTL(targetLang) && "text-right"
                              )} dir={isRTL(targetLang) ? 'rtl' : 'ltr'}>
                                 {mode === 'polish' && showDiff ? (
                                   <DiffView original={inputText} modified={mainText} />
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

                            {insights && insights.length > 0 && (
                              <ul className="space-y-1.5">
                                {insights.map((insight, i) => (
                                  <li key={i} className="flex gap-2 text-sm text-muted-foreground leading-relaxed">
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
                        <div className="flex items-center justify-end gap-1.5 py-2 pr-2 border-t border-border/50 shrink-0">
                          {mainText && settings.ttsEnabled && (
                            <button
                              onClick={() => handleSpeak(mainText, targetLang, 'output')}
                              className={cn("p-1.5 rounded-md hover:bg-muted transition-colors", speakingTarget === 'output' ? "text-accent" : "text-muted-foreground hover:text-foreground")}
                              title="Listen"
                            >
                              {speakingTarget === 'output' ? <Square className="w-3.5 h-3.5 fill-current" /> : <Volume2 className="w-3.5 h-3.5" />}
                            </button>
                          )}
                          {mode === 'polish' && (
                            <button
                              onClick={() => setShowDiff(!showDiff)}
                              className={cn(
                                "p-1.5 rounded-md transition-colors",
                                showDiff 
                                  ? "bg-muted text-foreground" 
                                  : "hover:bg-muted text-muted-foreground hover:text-foreground"
                              )}
                              title={showDiff ? 'Hide changes' : 'Show changes'}
                            >
                              <FileDiff className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={handleCopy}
                            className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                            title={copied ? 'Copied' : 'Copy'}
                          >
                            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                          {!isLoading && (
                            <button
                              onClick={handleTranslate}
                              className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                              title="Retry"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                  </div>
                </div>
              )}
                </>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
