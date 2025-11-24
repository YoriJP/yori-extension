import { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowRightLeft, Copy, Check, X, Settings, Volume2, Square, Sparkles, Languages } from 'lucide-react';
import { Button, Select, Textarea } from './ui';
import { useTranslate, useSettings, useTTS } from '@/hooks';
import { getLanguageOptions, detectLanguage, isRTL } from '@/lib/lang';
import { cn } from '@/lib/utils';
import { InlineSettings } from './InlineSettings';
import type { LangCode, TranslateMode } from '@/lib/types';

interface TranslatorCardProps {
  initialText?: string;
  onClose?: () => void;
  showCloseButton?: boolean;
  showSettingsIcon?: boolean;
  onOpenSettings?: () => void;
}

export function TranslatorCard({
  initialText = '',
  onClose,
  showCloseButton = true,
  showSettingsIcon = true,
  onOpenSettings,
}: TranslatorCardProps) {
  const { settings, isLoading: settingsLoading } = useSettings();
  const {
    result,
    isLoading,
    error,
    sourceLang: detectedSourceLang,
    targetLang: detectedTargetLang,
    doTranslate,
    clear,
  } = useTranslate();

  const [inputText, setInputText] = useState(initialText);
  const [mode, setMode] = useState<TranslateMode>('translate');
  const [sourceLang, setSourceLang] = useState<LangCode>(
    settings.primaryLanguage || 'en'
  );
  const [targetLang, setTargetLang] = useState<LangCode>(
    settings.defaultTargetLanguage || 'zh-Hans'
  );
  const [copied, setCopied] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [speakingTarget, setSpeakingTarget] = useState<'input' | 'output' | null>(null);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const languageOptions = getLanguageOptions();
  const { isSpeaking, speak, stop } = useTTS();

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
    if (settings.defaultTargetLanguage) {
      setTargetLang(settings.defaultTargetLanguage);
    }
  }, [settings.defaultTargetLanguage]);

  // Sync source language with user's primary language when no text is provided
  useEffect(() => {
    if (!initialText && settings.primaryLanguage) {
      setSourceLang(settings.primaryLanguage);
    }
  }, [settings.primaryLanguage, initialText]);

  // Auto-translate when initialText is provided (e.g., from content script selection)
  // Wait for settings to load so we use the correct target language
  useEffect(() => {
    if (!initialText || settingsLoading) return;

    setInputText(initialText);
    const detected = detectLanguage(initialText);
    setSourceLang(detected);

    let target = settings.defaultTargetLanguage || 'en';
    if (detected === target) {
      // Swap to a sensible fallback based on user's primary language
      target = settings.primaryLanguage === detected
        ? (detected === 'en' ? 'ja' : 'en')
        : settings.primaryLanguage;
    }
    setTargetLang(target);

    doTranslate(initialText, 'translate', detected, target);
  }, [initialText, settingsLoading]);

  useEffect(() => {
    if (detectedSourceLang) setSourceLang(detectedSourceLang);
    if (detectedTargetLang) setTargetLang(detectedTargetLang);
  }, [detectedSourceLang, detectedTargetLang]);

  const handleTranslate = useCallback(() => {
    if (!inputText.trim()) return;
    doTranslate(inputText, mode, sourceLang, targetLang);
  }, [inputText, mode, sourceLang, targetLang, doTranslate]);

  const handleSwapLanguages = useCallback(() => {
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
    if (result) {
      setInputText(result);
      clear();
    }
  }, [sourceLang, targetLang, result, clear]);

  const handleCopy = useCallback(async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [result]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleTranslate();
      }
      if (e.key === 'Escape') {
        onClose?.();
      }
    },
    [handleTranslate, onClose]
  );

  const hasApiKey =
    (settings.provider === 'google' && settings.googleApiKey) ||
    (settings.provider === 'openai' && settings.openaiApiKey);

  const handleOpenSettings = onOpenSettings || (() => setShowSettings(true));
  const useExternalSettings = !!onOpenSettings;

  return (
    <div className="font-sans w-full max-w-lg bg-white dark:bg-zinc-900 flex flex-col h-full">
      {!hasApiKey && useExternalSettings ? (
        <div className="flex flex-col items-center justify-center p-8 text-center min-h-[280px] bg-white dark:bg-zinc-900">
          <div className="w-14 h-14 bg-zinc-100 dark:bg-zinc-800 rounded-lg flex items-center justify-center mb-5">
            <Settings className="h-7 w-7 text-zinc-400" />
          </div>
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 mb-2">
            Setup Required
          </h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-5 max-w-[220px]">
            Configure your API key to start translating.
          </p>
          <Button onClick={onOpenSettings}>Open Settings</Button>
        </div>
      ) : showSettings || !hasApiKey ? (
        <InlineSettings onBack={() => setShowSettings(false)} showBackButton={!!hasApiKey} />
      ) : (
        <>
          {/* Header */}
          <div className="bg-zinc-50 dark:bg-zinc-900 p-3 border-b border-zinc-200 dark:border-zinc-800 space-y-3 sticky top-0 z-10">
            <div className="flex items-center gap-2">
              {/* Language Controls */}
              <div className="flex-1 flex items-center gap-2">
                <Select
                  aria-label="Source language"
                  className="flex-1 min-w-0 h-9"
                  options={languageOptions}
                  value={sourceLang}
                  onChange={(v) => setSourceLang(v as LangCode)}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleSwapLanguages}
                  className="h-9 w-9 shrink-0 rounded-lg text-zinc-500 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400"
                  title="Swap languages"
                  aria-label="Swap languages"
                >
                  <ArrowRightLeft className="h-4 w-4" />
                </Button>
                <Select
                  aria-label="Target language"
                  className="flex-1 min-w-0 h-9"
                  options={languageOptions}
                  value={targetLang}
                  onChange={(v) => setTargetLang(v as LangCode)}
                  disabled={mode === 'polish'}
                />
              </div>

              {/* Right Actions */}
              <div className="flex items-center gap-1">
                {showSettingsIcon && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleOpenSettings}
                    className="h-9 w-9 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                    aria-label="Open settings"
                  >
                    <Settings className="h-4 w-4" />
                  </Button>
                )}
                {showCloseButton && onClose && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onClose}
                    className="h-9 w-9 rounded-lg text-zinc-500 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400"
                    aria-label="Close"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>

            {/* Mode Selector */}
            <div className="flex p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
              {[
                { id: 'translate', label: 'Translate', icon: Languages },
                { id: 'polish', label: 'Polish', icon: Sparkles },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id as TranslateMode)}
                  aria-pressed={mode === m.id}
                  className={cn(
                    'flex-1 flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                    mode === m.id
                      ? 'bg-white dark:bg-zinc-700 shadow-sm text-zinc-900 dark:text-zinc-100'
                      : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  )}
                >
                  <m.icon className={cn("w-4 h-4", mode === m.id ? "text-indigo-500" : "opacity-50")} />
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Content Area */}
          <div className="flex-1 flex flex-col relative overflow-y-auto">
            <div className="p-4 space-y-4">
              {/* Input Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Input
                  </span>
                  <div className="flex items-center gap-2">
                    {inputText.trim() && settings.ttsEnabled && (
                      <button
                        onClick={() => handleSpeak(inputText, sourceLang, 'input')}
                        className="text-zinc-400 hover:text-indigo-500 transition-colors"
                        title="Listen"
                      >
                        {speakingTarget === 'input' ? (
                          <Square className="h-3.5 w-3.5 fill-current" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                    <span className="text-[10px] text-zinc-400 tabular-nums">
                      {inputText.length > 0 && `${inputText.length}`}
                    </span>
                  </div>
                </div>
                
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-sm focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500/50 transition-all">
                  <Textarea
                    ref={inputRef}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={
                      mode === 'translate' ? 'Enter text to translate...' : 'Paste text to improve...'
                    }
                    className={cn(
                      'w-full min-h-[100px] text-base leading-relaxed resize-none bg-transparent p-3 focus:ring-0 focus:border-transparent',
                      isRTL(sourceLang) && 'text-right'
                    )}
                    dir={isRTL(sourceLang) ? 'rtl' : 'ltr'}
                    autoFocus
                  />
                  <div className="flex justify-end px-2 py-2 border-t border-zinc-50 dark:border-zinc-800">
                    <Button
                      onClick={handleTranslate}
                      disabled={isLoading || !inputText.trim()}
                      isLoading={isLoading}
                      size="sm"
                      className="min-w-[80px]"
                    >
                      {mode === 'translate' ? 'Translate' : 'Polish'}
                    </Button>
                  </div>
                </div>
              </div>

              {/* Result Section */}
              {(result || isLoading || error) && (
                <div className="space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Result
                    </span>
                    <div className="flex items-center gap-2">
                      {result && settings.ttsEnabled && (
                        <button
                          onClick={() => handleSpeak(result, targetLang, 'output')}
                          className="text-zinc-400 hover:text-indigo-500 transition-colors"
                          title="Listen"
                        >
                          {speakingTarget === 'output' ? (
                            <Square className="h-3.5 w-3.5 fill-current" />
                          ) : (
                            <Volume2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                      <button
                        onClick={handleCopy}
                        disabled={!result}
                        className="text-zinc-400 hover:text-indigo-500 transition-colors"
                        title="Copy"
                      >
                        {copied ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div
                    className={cn(
                      'min-h-[80px] text-base leading-relaxed whitespace-pre-wrap rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 p-4 shadow-sm',
                      error ? 'text-red-500' : 'text-zinc-800 dark:text-zinc-200',
                      isRTL(targetLang) && 'text-right'
                    )}
                    dir={isRTL(targetLang) ? 'rtl' : 'ltr'}
                  >
                    {error ? (
                      <span className="flex items-center gap-2 text-sm">
                        <X className="w-4 h-4" />
                        {error.message}
                      </span>
                    ) : result ? (
                      result
                    ) : (
                      <span className={cn('text-sm text-zinc-400 flex items-center gap-2', isLoading && 'animate-pulse')}>
                        {mode === 'polish' ? (
                          <Sparkles className="w-4 h-4" />
                        ) : (
                          <Languages className="w-4 h-4" />
                        )}
                        {mode === 'polish' ? 'Polishing...' : 'Translating...'}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
