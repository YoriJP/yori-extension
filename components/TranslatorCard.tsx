import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Copy, Check, X, Settings, Volume2, Square, ArrowRightLeft, Sparkles, Languages, RotateCcw, SendHorizontal, Search, FileText } from 'lucide-react';
import { Button, Textarea } from './ui';
import { useTranslate, useSettings, useTTS, useSummarize } from '@/hooks';
import { getLanguageOptions, detectLanguage, determineTargetLanguage, isRTL } from '@/lib/lang';
import { cn } from '@/lib/utils';
import { InlineSettings } from './InlineSettings';
import type {
  LangCode,
  TranslateMode,
  TranslateResult,
  ContextWordResult,
} from '@/lib/types';

type CardMode = TranslateMode | 'summarize';

interface TranslatorCardProps {
  initialText?: string;
  initialMode?: CardMode;
  autoStartSummarize?: boolean;
  onClose?: () => void;
  showCloseButton?: boolean;
  showSettingsIcon?: boolean;
  onOpenSettings?: () => void;
}

// --- Helper Functions ---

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

// Examples can be string[] (old format) or { sentence, translation }[] (context word format)
type ExampleItem = string | { sentence: string; translation: string };

function getExamples(result: TranslateResult | null): ExampleItem[] | undefined {
  if (!result || !('examples' in result)) return undefined;
  return result.examples as ExampleItem[] | undefined;
}



// --- Components ---

// Skeleton loading placeholder
function SkeletonLines() {
  return (
    <div className="space-y-2.5 w-full max-w-[280px]">
      {[100, 85, 65].map((width, i) => (
        <div
          key={i}
          className="h-3 rounded bg-zinc-700/50 animate-pulse"
          style={{ width: `${width}%` }}
        />
      ))}
    </div>
  );
}

// Helper to extract context word result fields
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
  // Check if it's the bilingual format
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
  const { doTranslate, result, isLoading, error, isContextMode } = useTranslate();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Use context-aware translation
    doTranslate(
      text, 
      'translate', 
      contextLang,  // source lang from context
      explainInLang, // target lang = explanation language
      'educational',
      undefined,    // formality
      context,      // context
      contextLang,  // contextLang
      explainInLang // explainInLang
    );
  }, [text, context, contextLang, explainInLang, doTranslate]);

  // Close on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  // Context mode result fields
  const meaning = getContextMeaning(result);
  const pronunciation = getPronunciation(result);
  const role = getContextRole(result);
  const idiom = getContextIdiom(result);
  const otherMeanings = getContextOtherMeanings(result);
  const contextExamples = getContextExamples(result);
  const insights = getInsights(result);
  
  // Fallback to regular translation result if not context mode
  const mainText = meaning || getMainText(result);

  // Calculate safe position (avoid top-left corner bug)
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
      className="w-72 bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200"
    >
      <div className="pl-3 pt-3 pb-3 pr-1.5 max-h-80 overflow-y-auto custom-scrollbar">
        {isLoading ? (
          <div className="flex items-center justify-center py-4 space-x-2">
            <div className="w-4 h-4 border-2 border-zinc-500 border-t-zinc-300 rounded-full animate-spin" />
            <span className="text-xs text-zinc-400">Looking up...</span>
          </div>
        ) : error ? (
          <div className="text-xs text-red-400">Error: {error.message}</div>
        ) : (
          <div className="space-y-3">
            {/* Main meaning */}
            <div className="space-y-1">
              <div className="font-medium text-zinc-100 text-sm leading-relaxed">{mainText}</div>
              <div className="flex items-center gap-2 flex-wrap">
                {pronunciation && (
                  <span className="text-xs text-zinc-500 font-mono">{pronunciation}</span>
                )}
                {role && (
                  <span className="text-[10px] text-zinc-500 bg-zinc-800 px-1.5 py-0.5 rounded">{role}</span>
                )}
              </div>
            </div>
            
            {/* Idiom callout */}
            {idiom && (
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-md p-2 space-y-1">
                <div className="text-xs text-amber-300 font-medium">{idiom.phrase}</div>
                <div className="text-xs text-amber-200/80">{idiom.meaning}</div>
              </div>
            )}

            {/* Other meanings */}
            {otherMeanings && otherMeanings.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">
                  Other meanings
                </div>
                {otherMeanings.slice(0, 3).map((m, i) => (
                  <div key={i} className="text-xs">
                    <span className="text-zinc-300">{m.meaning}</span>
                    <span className="text-zinc-500 ml-1">— {m.context}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Examples */}
            {contextExamples && contextExamples.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-zinc-800">
                <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">
                  Examples
                </div>
                {contextExamples.slice(0, 2).map((ex, i) => (
                  <div key={i} className="text-xs space-y-0.5">
                    <div className="text-zinc-300">{ex.sentence}</div>
                    <div className="text-zinc-500">{ex.translation}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Insights */}
            {insights && insights.length > 0 && (
              <ul className="space-y-1 pt-2 border-t border-zinc-800">
                {insights.slice(0, 3).map((insight, i) => (
                  <li key={i} className="flex gap-2 text-xs text-zinc-400 leading-relaxed">
                    <span className="text-zinc-600 select-none">•</span>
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

export function TranslatorCard({
  initialText = '',
  initialMode = 'translate',
  autoStartSummarize = false,
  onClose,
  showCloseButton = true,
  showSettingsIcon = true,
  onOpenSettings,
}: TranslatorCardProps) {
  const { settings, isLoading: settingsLoading } = useSettings();
  const {
    result,
    partialResult,
    isLoading,
    error,
    sourceLang: detectedSourceLang,
    targetLang: detectedTargetLang,
    doTranslate,
    abort,
    clear,
  } = useTranslate();

  const hasApiKey = settings.provider === 'google' 
    ? !!settings.googleApiKey 
    : !!settings.openaiApiKey;
  const needsOnboarding = !settings.nativeLanguage || !settings.learningLanguage || !hasApiKey;

  // Redirect to options page if setup is incomplete (for content script context)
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
  const languageOptions = getLanguageOptions();
  const { isSpeaking, speak, stop } = useTTS();

  // Summarize hook
  const {
    result: summaryResult,
    partialResult: summaryPartialResult,
    extractedContent,
    stage: summarizeStage,
    isLoading: isSummarizing,
    error: summarizeError,
    doSummarize,
    abort: abortSummarize,
    clear: clearSummarize,
  } = useSummarize();
  
  // Text selection state
  const [selection, setSelection] = useState<{
    text: string;
    rect: DOMRect;
    source: 'input' | 'output';
    context: string;
    contextLang: LangCode;
  } | null>(null);

  // Use partial result while loading, final result when complete
  const displayResult = useMemo(() => {
    if (result) return result;
    if (partialResult && Object.keys(partialResult).length > 0) {
      return partialResult as TranslateResult;
    }
    return null;
  }, [result, partialResult]);

  // Extract data from result
  const mainText = getMainText(displayResult);
  const pronunciation = getPronunciation(displayResult);
  const examples = getExamples(displayResult);
  const insights = getInsights(displayResult);

  useEffect(() => {
    if (settingsLoading || hasCheckedInitialSettings.current) return;
    
    const hasKey = 
      (settings.provider === 'google' && settings.googleApiKey) ||
      (settings.provider === 'openai' && settings.openaiApiKey);
    
    if (!hasKey) {
      setShowSettings(true);
    }
    hasCheckedInitialSettings.current = true;
  }, [settingsLoading, settings.provider, settings.googleApiKey, settings.openaiApiKey]);

  // Auto-start summarize when opened with autoStartSummarize=true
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
      const hasKey =
        (settings.provider === 'google' && settings.googleApiKey) ||
        (settings.provider === 'openai' && settings.openaiApiKey);
      
      if (hasKey) {
        hasAutoStarted.current = true;
        doSummarize();
      }
    }
  }, [autoStartSummarize, initialMode, isSummarizing, summaryResult, settingsLoading, settings.provider, settings.googleApiKey, settings.openaiApiKey, doSummarize]);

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

  // Handle initial text when card opens - intentionally excludes language settings from deps
  // to avoid re-translating when user changes settings mid-session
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
    if (detectedTargetLang) setTargetLang(detectedTargetLang);
  }, [detectedSourceLang, detectedTargetLang]);

  const handleTranslate = useCallback(() => {
    if (!inputText.trim() || mode === 'summarize') return;
    
    const detectedSource = detectLanguage(inputText);
    setSourceLang(detectedSource);
    
    // Use targetLang from state, but recalculate if source equals target
    let finalTarget = targetLang;
    if (detectedSource === finalTarget) {
      finalTarget = determineTargetLanguage(detectedSource, settings.nativeLanguage!, settings.learningLanguage!);
      setTargetLang(finalTarget);
    }
    
    doTranslate(inputText, mode as TranslateMode, detectedSource, finalTarget);
  }, [inputText, mode, targetLang, settings.nativeLanguage, settings.learningLanguage, doTranslate]);

  // Unified effect for mode/language changes
  // Prevents double-triggers by tracking all changes in one place
  useEffect(() => {
    const modeChanged = prevModeRef.current !== mode;
    const sourceLangChanged = prevSourceLangRef.current !== sourceLang;
    const targetLangChanged = prevTargetLangRef.current !== targetLang;

    // Update refs before processing to prevent re-triggers from our own state changes
    prevModeRef.current = mode;
    prevSourceLangRef.current = sourceLang;
    prevTargetLangRef.current = targetLang;

    // Summarize mode: clear state and exit
    if (mode === 'summarize') {
      if (modeChanged) {
        clear();
        clearSummarize();
      }
      return;
    }

    if (modeChanged) {
      clearSummarize();
    }

    // Exit if no relevant changes (inputText changes don't trigger translation here)
    if (!modeChanged && !sourceLangChanged && !targetLangChanged) return;
    if (!inputText.trim()) return;

    // Detect source language fresh from input (not from potentially stale state)
    const detectedSource = detectLanguage(inputText);

    // Polish mode: target must match detected source language
    const effectiveTarget = mode === 'polish' ? detectedSource : targetLang;

    // Sync UI for Polish mode (this triggers a re-render caught by guard below)
    if (mode === 'polish' && targetLang !== detectedSource) {
      setTargetLang(detectedSource);
    }

    // Skip target-only changes in Polish mode (they're UI sync, not user action)
    if (mode === 'polish' && !modeChanged && !sourceLangChanged && targetLangChanged) {
      return;
    }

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

  // Handle Text Selection
  const handleSelection = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    
    // Determine if selection is from input (textarea) or output area
    const isFromTextarea = target.tagName === 'TEXTAREA';
    const isFromOutput = target.closest('[data-output-area]') !== null;
    
    // Handle textarea selection specially (window.getSelection doesn't work for textarea)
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
      
      // Use mouse position for textarea since we can't get text rect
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
    
    // For non-textarea elements, use standard selection API
    const rootNode = inputRef.current?.getRootNode();
    // Cast to any because ShadowRoot.getSelection is not in all TS definitions yet
    const selectionObj = (rootNode instanceof ShadowRoot && (rootNode as any).getSelection)
      ? (rootNode as any).getSelection()
      : window.getSelection();

    if (!selectionObj || selectionObj.toString().trim().length < 2) {
      // Only clear if we're not clicking inside the popover (handled by popover's click outside)
      // Actually, let's clear the translate button if selection is cleared
      if (selectionObj && selectionObj.isCollapsed) {
        setSelection(null);
      }
      return;
    }

    const text = selectionObj.toString().trim();

    const range = selectionObj.getRangeAt(0);
    const rect = range.getBoundingClientRect();

    // Show translate button/popover trigger
    setSelection({ 
      text, 
      rect,
      source: isFromOutput ? 'output' : 'input',
      context: isFromOutput ? mainText : inputText,
      contextLang: isFromOutput ? targetLang : sourceLang,
    });
  }, [inputText, mainText, sourceLang, targetLang]);

  const handleOpenSettings = onOpenSettings || (() => setShowSettings(true));

  const LanguagePill = ({ 
    value, 
    onChange,
    disabled = false,
  }: { 
    value: LangCode, 
    onChange: (v: LangCode) => void,
    disabled?: boolean,
  }) => (
    <div className="relative group min-w-[100px]">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as LangCode)}
        disabled={disabled}
        className={cn(
          "w-full appearance-none text-xs font-medium py-2.5 pl-3 pr-8 rounded-lg transition-colors focus:outline-none focus:ring-1 focus:ring-zinc-600",
          disabled 
            ? "bg-zinc-800/50 text-zinc-500 cursor-not-allowed" 
            : "bg-zinc-800 hover:bg-zinc-700 text-zinc-100 cursor-pointer"
        )}
      >
        {languageOptions.map(opt => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      <div className={cn(
        "pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2",
        disabled ? "text-zinc-600" : "text-zinc-400"
      )}>
         <svg width="10" height="6" viewBox="0 0 10 6" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M2.5 2L5 4.5L7.5 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
         </svg>
      </div>
    </div>
  );

  const hasResult = displayResult && mainText;

  // Floating button for selection
  const SelectionTrigger = () => {
    if (!selection) return null;

    // Calculate safe position (avoid top-left corner bug)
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
                        e.preventDefault(); // Prevent losing selection
                        e.stopPropagation();
                        // Open popover (we need another state for "showing result")
                        setShowSelectionResult(true);
                    }}
                    className="bg-zinc-700 hover:bg-zinc-600 text-white text-xs font-medium px-2 py-1 rounded-md shadow-lg border border-zinc-600 flex items-center gap-1.5 transition-colors"
                >
                    <Search className="w-3 h-3" />
                    Lookup
                </button>
        </div>
    );
  };

  const [showSelectionResult, setShowSelectionResult] = useState(false);

  useEffect(() => {
      if (!selection) setShowSelectionResult(false);
  }, [selection]);

  return (
    <div 
        className="font-sans w-full h-full flex flex-col bg-zinc-900 text-zinc-100 overflow-hidden"
        onMouseUp={handleSelection} // Catch selection anywhere in the card
    >
      {!hasApiKey && onOpenSettings ? (
        <div className="flex flex-col items-center justify-center p-8 text-center min-h-[280px]">
           <div className="w-12 h-12 bg-zinc-800 rounded-xl flex items-center justify-center mb-4">
            <Settings className="h-5 w-5 text-zinc-400" />
          </div>
          <h3 className="text-sm font-medium text-zinc-200 mb-1">Setup Required</h3>
          <p className="text-xs text-zinc-500 mb-4">Add your API key to start.</p>
          <Button onClick={onOpenSettings} size="sm" variant="secondary">Settings</Button>
        </div>
      ) : showSettings ? (
        <InlineSettings 
          onBack={() => setShowSettings(false)} 
          showBackButton={true}
          onStart={() => setShowSettings(false)}
        />
      ) : (
        <>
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

          <div className="flex items-center justify-between px-5 py-3 z-20 bg-zinc-900">
            <div className="flex items-center gap-1 bg-zinc-800 p-1 rounded-lg">
              {[
                { id: 'translate', label: 'Translate', icon: Languages },
                { id: 'polish', label: 'Polish', icon: Sparkles },
                { id: 'summarize', label: 'Summarize', icon: FileText },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id as CardMode)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 rounded-md text-[12px] font-medium transition-all",
                    mode === m.id
                      ? "bg-zinc-700 text-white shadow-sm"
                      : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800"
                  )}
                >
                  <m.icon className={cn("w-3.5 h-3.5", mode === m.id ? "text-blue-400" : "opacity-70")} />
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
               {showSettingsIcon && (
                <button 
                  onClick={handleOpenSettings}
                  className="p-2 text-zinc-500 hover:text-zinc-200 rounded-lg hover:bg-zinc-800 transition-colors"
                >
                  <Settings className="w-4 h-4" />
                </button>
              )}
              {showCloseButton && onClose && (
                <button 
                  onClick={onClose}
                  className="p-2 text-zinc-500 hover:text-red-400 rounded-lg hover:bg-zinc-800 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {mode !== 'summarize' && (
            <div className="px-5 py-3 bg-zinc-900">
              <div className="flex items-center gap-2">
                <LanguagePill value={sourceLang} onChange={setSourceLang} />
                
                <button 
                    onClick={handleSwapLanguages}
                    disabled={mode === 'polish'}
                    className={cn(
                      "p-2 rounded-full transition-colors shrink-0",
                      mode === 'polish'
                        ? "text-zinc-600 cursor-not-allowed"
                        : "text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800"
                    )}
                    title="Swap Languages"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                  </button>

                  <LanguagePill 
                    value={mode === 'polish' ? sourceLang : targetLang} 
                    onChange={setTargetLang} 
                    disabled={mode === 'polish'}
                  />
              </div>
            </div>
          )}

          <div className="flex-1 flex flex-col min-h-0 px-5 pb-5 pt-4 gap-4">
              {/* Summarize Mode UI */}
              {mode === 'summarize' ? (
                <>
                  {/* Initial State - Summarize Button */}
                  {!isSummarizing && !summaryResult && !summaryPartialResult && !summarizeError && (
                    <div className="flex flex-col items-center justify-center py-8 gap-4">
                      <div className="w-12 h-12 bg-zinc-800 rounded-xl flex items-center justify-center">
                        <FileText className="h-5 w-5 text-zinc-400" />
                      </div>
                      <div className="text-center">
                        <h3 className="text-sm font-medium text-zinc-200 mb-1">Summarize This Page</h3>
                        <p className="text-xs text-zinc-500 mb-4">Extract and summarize the content of the current page</p>
                      </div>
                      <Button onClick={doSummarize} size="sm" variant="secondary">
                        <FileText className="w-4 h-4 mr-2" />
                        Summarize
                      </Button>
                    </div>
                  )}

                  {/* Summary Content (shows during streaming and after completion) */}
                  {(isSummarizing || summaryResult || summaryPartialResult || summarizeError) && (
                    <div className="animate-in fade-in slide-in-from-top-2 duration-200 flex-1 min-h-0 flex flex-col">
                      <div className="bg-zinc-800 rounded-xl pl-4 pt-4 pr-2 relative shadow-sm flex-1 min-h-0 flex flex-col overflow-hidden">
                        {/* Source info header */}
                        {extractedContent && (
                          <div className="flex items-center gap-2 mb-3 pb-3 border-b border-zinc-700/50">
                            <div className="flex-1 min-w-0">
                              <p className="text-xs text-zinc-500 truncate">
                                {extractedContent.type === 'youtube' ? 'YouTube' : extractedContent.siteName || 'Web Page'}
                              </p>
                              <p className="text-sm text-zinc-300 font-medium truncate">
                                {extractedContent.title}
                              </p>
                            </div>
                            <span className="text-[10px] text-zinc-600 shrink-0">
                              {extractedContent.wordCount.toLocaleString()} words
                            </span>
                          </div>
                        )}
                        
                        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-2">
                          {/* Error state */}
                          {summarizeError ? (
                            <div className="flex flex-col items-center justify-center py-10 gap-2 text-center">
                              <span className="text-sm text-red-400">{summarizeError.message}</span>
                            </div>
                          ) : (summaryResult || summaryPartialResult)?.summary ? (
                            /* Summary content */
                            <div className="space-y-4 pb-2">
                              <p className="text-[15px] leading-relaxed text-zinc-100 select-text selection:bg-accent/30">
                                {(summaryResult || summaryPartialResult)?.summary}
                              </p>

                              {/* Key Points */}
                              {(summaryResult || summaryPartialResult)?.keyPoints && 
                               (summaryResult || summaryPartialResult)!.keyPoints!.length > 0 && (
                                <div className="space-y-2 pt-2 border-t border-zinc-700/50">
                                  <p className="text-xs text-zinc-500 font-medium uppercase tracking-wider">Key Points</p>
                                  <ul className="space-y-1.5">
                                    {(summaryResult || summaryPartialResult)!.keyPoints!.map((point, i) => (
                                      <li key={i} className="flex gap-2.5 text-sm text-zinc-300 leading-relaxed">
                                        <span className="text-accent select-none shrink-0">•</span>
                                        <span>{point}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          ) : (
                            /* Loading state - Extracting or Summarizing */
                            <div className="flex flex-col items-center justify-center py-10 gap-4">
                              <span className="text-sm text-zinc-400">
                                {summarizeStage === 'extracting' ? 'Extracting content' : 'Summarizing'}
                              </span>
                              <SkeletonLines />
                            </div>
                          )}
                        </div>

                        {/* Action buttons footer */}
                        <div className="flex items-center justify-end gap-1.5 py-2 pr-2 border-t border-zinc-700/50 shrink-0">
                          {(summaryResult || summaryPartialResult)?.summary && (
                            <button
                              onClick={async () => {
                                const text = (summaryResult || summaryPartialResult)?.summary || '';
                                await navigator.clipboard.writeText(text);
                                setCopied(true);
                                setTimeout(() => setCopied(false), 2000);
                              }}
                              className="p-1.5 rounded-md hover:bg-zinc-700 transition-colors text-zinc-500 hover:text-zinc-300"
                              title={copied ? 'Copied' : 'Copy'}
                            >
                              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          )}
                          {!isSummarizing && (summaryResult || summaryPartialResult || summarizeError) && (
                            <button
                              onClick={doSummarize}
                              className="p-1.5 rounded-md hover:bg-zinc-700 transition-colors text-zinc-500 hover:text-zinc-300"
                              title="Retry"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {isSummarizing && (
                            <button
                              onClick={abortSummarize}
                              className="p-1.5 rounded-md bg-red-500/20 text-red-400 hover:bg-red-500/30 transition-colors"
                              title="Cancel"
                            >
                              <Square className="w-3.5 h-3.5 fill-current" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  {/* Translate/Polish Input */}
                  <div className="group relative h-[140px] bg-zinc-800 rounded-xl transition-colors pl-4 pt-4 pb-12 pr-2 flex flex-col shadow-sm shrink-0">
                    <Textarea
                      ref={inputRef}
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={mode === 'translate' ? "Enter text to translate..." : "Paste text to polish..."}
                      className="flex-1 w-full resize-none bg-transparent border-none p-0 pr-2 text-[15px] leading-relaxed placeholder:text-zinc-500 focus:ring-0 text-white selection:bg-blue-500/30 overflow-y-auto custom-scrollbar"
                      spellCheck={false}
                      autoFocus
                    />
                    
                    <div className="absolute bottom-3 left-4 right-2 flex items-center justify-between">
                      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        {inputText && settings.ttsEnabled && (
                          <button
                            onClick={() => handleSpeak(inputText, sourceLang, 'input')}
                            className={cn("p-1.5 rounded-md hover:bg-zinc-700 transition-colors", speakingTarget === 'input' ? "text-blue-400" : "text-zinc-500 hover:text-zinc-300")}
                          >
                            {speakingTarget === 'input' ? <Square className="w-3.5 h-3.5 fill-current" /> : <Volume2 className="w-3.5 h-3.5" />}
                          </button>
                        )}
                        {inputText.length > 0 && (
                          <button 
                            onClick={() => { setInputText(''); clear(); }} 
                            className="p-1.5 rounded-md hover:bg-zinc-700 transition-colors text-zinc-500 hover:text-zinc-300"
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
                              ? "bg-white text-black hover:bg-zinc-200" 
                              : "bg-zinc-700 text-zinc-500 cursor-not-allowed"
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
                <div className="animate-in fade-in slide-in-from-top-2 duration-200 flex-1 min-h-0 flex flex-col">
                  <div className="bg-zinc-800 rounded-xl pl-4 pt-4 pr-2 relative shadow-sm flex-1 min-h-0 flex flex-col overflow-hidden">
                    
                    <div data-output-area className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-2">
                        {error ? (
                          <div className="flex items-center justify-center py-8">
                             <span className="text-sm text-red-400 text-center">{error.message}</span>
                          </div>
                        ) : (
                          <div className="space-y-6">
                            {/* Main translation/polished text */}
                            <div className="space-y-2">
                              <div className={cn(
                                "text-[15px] font-medium leading-relaxed text-zinc-100 whitespace-pre-wrap select-text selection:bg-blue-500/30",
                                isRTL(targetLang) && "text-right"
                              )} dir={isRTL(targetLang) ? 'rtl' : 'ltr'}>
                                 {mainText}
                              </div>
                              {pronunciation && (
                                <div className="text-xs text-zinc-500 font-mono tracking-wide">
                                  {pronunciation}
                                </div>
                              )}
                            </div>

                            {/* Insights */}
                            {insights && insights.length > 0 && (
                              <ul className="space-y-1.5">
                                {insights.map((insight, i) => (
                                  <li key={i} className="flex gap-2 text-sm text-zinc-400 leading-relaxed">
                                    <span className="text-zinc-600 select-none">•</span>
                                    <span>{insight}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                         )}
                      </div>

                      {/* Action buttons */}
                      {hasResult && (
                        <div className="flex items-center justify-end gap-1.5 py-2 pr-2 border-t border-zinc-700/50 shrink-0">
                           {mainText && settings.ttsEnabled && (
                             <button
                              onClick={() => handleSpeak(mainText, targetLang, 'output')}
                              className={cn("p-1.5 rounded-md hover:bg-zinc-700 transition-colors", speakingTarget === 'output' ? "text-blue-400" : "text-zinc-500 hover:text-zinc-300")}
                              title="Listen"
                            >
                              {speakingTarget === 'output' ? <Square className="w-3.5 h-3.5 fill-current" /> : <Volume2 className="w-3.5 h-3.5" />}
                            </button>
                          )}
                          <button
                            onClick={handleCopy}
                            className="p-1.5 rounded-md hover:bg-zinc-700 transition-colors text-zinc-500 hover:text-zinc-300"
                            title={copied ? 'Copied' : 'Copy'}
                          >
                            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                          {!isLoading && (
                            <button
                              onClick={handleTranslate}
                              className="p-1.5 rounded-md hover:bg-zinc-700 transition-colors text-zinc-500 hover:text-zinc-300"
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
        </>
      )}
    </div>
  );
}
