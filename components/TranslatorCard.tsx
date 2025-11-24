import { useState, useEffect, useCallback, useRef } from 'react';
import { Copy, Check, X, Settings, Volume2, Square, ArrowRightLeft, Sparkles, Languages } from 'lucide-react';
import { Button, Textarea } from './ui';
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
  const hasCheckedInitialSettings = useRef(false);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const languageOptions = getLanguageOptions();
  const { isSpeaking, speak, stop } = useTTS();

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

  useEffect(() => {
    if (!initialText && settings.primaryLanguage) {
      setSourceLang(settings.primaryLanguage);
    }
  }, [settings.primaryLanguage, initialText]);

  useEffect(() => {
    if (!initialText || settingsLoading) return;

    setInputText(initialText);
    const detected = detectLanguage(initialText);
    setSourceLang(detected);

    let target = settings.defaultTargetLanguage || 'en';
    if (detected === target) {
      target = settings.primaryLanguage === detected
        ? (detected === 'en' ? 'ja' : 'en')
        : settings.primaryLanguage;
    }
    setTargetLang(target);

    if (settings.autoTranslate) {
      doTranslate(initialText, 'translate', detected, target);
    }
  }, [initialText, settingsLoading, settings.autoTranslate]);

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

  const LanguagePill = ({ 
    value, 
    onChange 
  }: { 
    value: LangCode, 
    onChange: (v: LangCode) => void 
  }) => (
    <div className="relative group min-w-[100px]">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as LangCode)}
        className="w-full appearance-none bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-medium py-2.5 pl-3 pr-8 rounded-lg transition-colors cursor-pointer focus:outline-none focus:ring-1 focus:ring-zinc-600"
      >
        {languageOptions.map(opt => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      <div className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400">
         <svg width="10" height="6" viewBox="0 0 10 6" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M2.5 2L5 4.5L7.5 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
         </svg>
      </div>
    </div>
  );

  return (
    <div className="font-sans w-full h-full flex flex-col bg-zinc-900 text-zinc-100 overflow-hidden">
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
          <div className="flex items-center justify-between px-5 py-3 z-20 bg-zinc-900">
            <div className="flex items-center gap-1 bg-zinc-800 p-1 rounded-lg">
              {[
                { id: 'translate', label: 'Translate', icon: Languages },
                { id: 'polish', label: 'Polish', icon: Sparkles },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id as TranslateMode)}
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

          <div className="px-5 py-3 bg-zinc-900">
             <div className="flex items-center gap-2">
               <LanguagePill value={sourceLang} onChange={setSourceLang} />
               
               <button 
                  onClick={handleSwapLanguages}
                  className="p-2 rounded-full text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition-colors shrink-0"
                  title="Swap Languages"
                >
                   <ArrowRightLeft className="w-3.5 h-3.5" />
                </button>

                <LanguagePill value={targetLang} onChange={setTargetLang} />
              </div>
          </div>

          <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-700 scrollbar-track-transparent">
            <div className="px-5 pb-5 space-y-4 pt-4">
              <div className="group relative min-h-[140px] bg-zinc-800 rounded-xl transition-colors p-4 flex flex-col shadow-sm">
                 <Textarea
                  ref={inputRef}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={mode === 'translate' ? "Enter text to translate..." : "Paste text to polish..."}
                  className="flex-1 w-full resize-none bg-transparent border-none p-0 text-[15px] leading-relaxed placeholder:text-zinc-500 focus:ring-0 text-white selection:bg-blue-500/30 scrollbar-none"
                  spellCheck={false}
                  autoFocus
                />
                
                <div className="flex items-center justify-end gap-2 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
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
                        className="px-2 py-1 text-[10px] font-medium text-zinc-500 hover:text-zinc-300 hover:bg-zinc-700 rounded transition-colors"
                      >
                        Clear
                      </button>
                    )}
                </div>
              </div>

              <Button 
                onClick={handleTranslate}
                disabled={isLoading || !inputText.trim()}
                className="w-full h-11 bg-white hover:bg-zinc-200 text-black border-none font-semibold text-sm rounded-xl shadow-lg shadow-white/5 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-zinc-300 border-t-black rounded-full animate-spin" />
                    Processing...
                  </span>
                ) : (
                  <span>
                     {mode === 'polish' ? 'Polish' : 'Translate'}
                  </span>
                )}
              </Button>

              {(result || error) && (
                <div className="animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="bg-zinc-800 rounded-xl p-4 relative overflow-hidden shadow-sm max-h-[300px] flex flex-col">
                    
                    <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-700 scrollbar-track-transparent">
                        {error ? (
                          <div className="text-red-400 text-sm flex items-center gap-2 py-2">
                             <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                             {error.message}
                          </div>
                        ) : (
                          <div className={cn(
                            "text-[15px] leading-relaxed text-zinc-100 whitespace-pre-wrap",
                            isRTL(targetLang) && "text-right"
                          )} dir={isRTL(targetLang) ? 'rtl' : 'ltr'}>
                             {result}
                          </div>
                         )}
                      </div>

                      <div className="flex items-center justify-end gap-2 mt-3 pt-3 border-t border-zinc-700/50 shrink-0">
                         {settings.ttsEnabled && (
                           <button
                            onClick={() => handleSpeak(result, targetLang, 'output')}
                            className={cn("p-1.5 rounded-md hover:bg-zinc-700 transition-colors", speakingTarget === 'output' ? "text-blue-400" : "text-zinc-500 hover:text-zinc-300")}
                            title="Listen"
                          >
                            {speakingTarget === 'output' ? <Square className="w-3.5 h-3.5 fill-current" /> : <Volume2 className="w-3.5 h-3.5" />}
                          </button>
                        )}
                        <button
                          onClick={handleCopy}
                          className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-zinc-500 hover:text-zinc-200 hover:bg-zinc-700 rounded-md transition-colors"
                        >
                          {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          {copied ? 'Copied' : 'Copy'}
                        </button>
                     </div>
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
