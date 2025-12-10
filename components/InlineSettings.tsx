import { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, Check, Eye, EyeOff, ExternalLink, RefreshCw, AlertCircle, Key, Cpu, Globe } from 'lucide-react';
import { Button, Select, Input } from './ui';
import { useSettings } from '@/hooks';
import { getLanguageOptions, commonLanguages } from '@/lib/lang';
import {
  providerInfo,
  getModelsForProvider,
  getAvailableModels,
  getThinkingConfig,
  refreshModelCache,
} from '@/lib/ai';
import type { LangCode, Provider, ThinkingLevel, ResponseStyle, TranslationFormality } from '@/lib/types';
import { cn } from '@/lib/utils';

interface InlineSettingsProps {
  onBack?: () => void;
  showBackButton?: boolean;
  onStart?: () => void;
}

const providerOptions = [
  { value: 'google', label: 'Google AI' },
  { value: 'openai', label: 'OpenAI' },
];

const responseStyleOptions = [
  { value: 'educational', label: 'Educational' },
  { value: 'simple', label: 'Simple' },
];

const formalityOptions = [
  { value: 'auto', label: 'Match original' },
  { value: 'casual', label: 'Casual' },
  { value: 'neutral', label: 'Neutral' },
  { value: 'formal', label: 'Formal' },
];

export function InlineSettings({ onBack, showBackButton = true, onStart }: InlineSettingsProps) {
  const { settings, updateSetting, updateMultiple } = useSettings();
  const [showKey, setShowKey] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [models, setModels] = useState<Array<{ id: string; name: string }>>(
    getAvailableModels(settings.provider)
  );
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);

  const languageOptions = getLanguageOptions().filter((opt) =>
    commonLanguages.includes(opt.value as LangCode)
  );

  useEffect(() => {
    refreshModelCache()
      .then(() => loadModels(settings.provider))
      .catch((err) => console.error('Background model refresh failed:', err));
  }, []);

  useEffect(() => {
    const key = settings.provider === 'google' ? settings.googleApiKey : settings.openaiApiKey;
    setApiKey(key || '');
  }, [settings.provider, settings.googleApiKey, settings.openaiApiKey]);

  const loadModels = async (provider: Provider, forceRefresh = false) => {
    setIsLoadingModels(true);
    setModelError(null);
    try {
      if (forceRefresh) {
        await refreshModelCache();
      }
      const fetchedModels = await getModelsForProvider(provider);
      setModels(fetchedModels);

      if (fetchedModels.length > 0 && !fetchedModels.some((m) => m.id === settings.model)) {
        updateSetting('model', fetchedModels[0].id);
      }
    } catch (err) {
      console.error('Failed to load models:', err);
      setModelError('Failed to load models');
      setModels([]);
    }
    setIsLoadingModels(false);
  };

  const handleProviderChange = async (provider: Provider) => {
    setIsLoadingModels(true);
    setModelError(null);
    
    try {
      const fetchedModels = await getModelsForProvider(provider);
      setModels(fetchedModels);
      
      const newModel = fetchedModels.length > 0 ? fetchedModels[0].id : settings.model;
      
      await updateMultiple({ provider, model: newModel });
    } catch (err) {
      console.error('Failed to load models for provider:', err);
      setModelError('Failed to load models');
      setModels([]);
      await updateSetting('provider', provider);
    }
    
    setIsLoadingModels(false);
  };

  const handleRefreshModels = () => {
    loadModels(settings.provider, true);
  };

  const handleSaveKey = async () => {
    await updateMultiple({
      googleApiKey: settings.provider === 'google' ? apiKey : settings.googleApiKey,
      openaiApiKey: settings.provider === 'openai' ? apiKey : settings.openaiApiKey,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const currentProviderInfo = providerInfo[settings.provider];
  const hasKey = settings.provider === 'google' ? !!settings.googleApiKey : !!settings.openaiApiKey;

  const modelOptions = models.map((m) => ({ value: m.id, label: m.name }));

  const thinkingConfig = useMemo(() => getThinkingConfig(settings.model), [settings.model]);

  const thinkingOptions = useMemo(() => {
    if (!thinkingConfig) return [];

    const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
    return [
      { value: 'default', label: 'Default' },
      ...thinkingConfig.levels.map((level) => ({ value: level, label: capitalize(level) })),
    ];
  }, [thinkingConfig]);

  return (
    <div className="font-sans flex flex-col h-full bg-zinc-900 text-zinc-100">
      <div className="flex items-center gap-3 px-5 py-3 sticky top-0 z-10 bg-zinc-900">
        {showBackButton && onBack && (
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={onBack} 
            className="-ml-2 h-8 w-8 text-zinc-400 hover:text-white hover:bg-zinc-800"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        <h2 className="text-sm font-medium tracking-tight text-white">Settings</h2>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="p-5 space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2 text-[10px] font-medium text-zinc-500 uppercase tracking-wider">
                <Key className="w-3 h-3" />
                <span>Credentials</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                 {hasKey ? (
                   <span className="text-emerald-400 flex items-center gap-1.5">
                     <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_oklch(0.7729_0.1535_163/0.4)]" />
                     Active
                   </span>
                 ) : (
                   <span className="text-zinc-500 flex items-center gap-1.5">
                     <div className="w-1.5 h-1.5 rounded-full bg-zinc-600" />
                     Missing
                   </span>
                 )}
              </div>
            </div>

            <div className="bg-zinc-800 rounded-xl p-4 flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <label className="text-xs font-medium text-zinc-400 ml-1">Provider</label>
                <Select
                  options={providerOptions}
                  value={settings.provider}
                  onChange={(v) => handleProviderChange(v as Provider)}
                  className="bg-zinc-900/50 border-none text-zinc-100 focus:ring-zinc-600"
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between ml-1">
                  <label className="text-xs font-medium text-zinc-400">API Key</label>
                  <a
                    href={currentProviderInfo.keyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-zinc-500 hover:text-zinc-300 flex items-center gap-1 transition-colors"
                  >
                    Get Key <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      type={showKey ? 'text' : 'password'}
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder={currentProviderInfo.keyPlaceholder}
                      className="pr-9 bg-zinc-900/50 border-none text-zinc-100 placeholder:text-zinc-600 focus:ring-zinc-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey(!showKey)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                    >
                      {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <Button
                    onClick={handleSaveKey}
                    disabled={!apiKey.trim()}
                    size="sm"
                    className={cn(
                      "min-w-[60px] font-medium transition-all",
                      saved 
                        ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" 
                        : "bg-white text-black hover:bg-zinc-200 border-none"
                    )}
                  >
                    {saved ? <Check className="w-4 h-4" /> : 'Save'}
                  </Button>
                </div>
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2 text-[10px] font-medium text-zinc-500 uppercase tracking-wider px-1">
              <Cpu className="w-3 h-3" />
              <span>Model Config</span>
            </div>
            
            <div className="bg-zinc-800 rounded-xl p-4 flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between ml-1">
                  <label className="text-xs font-medium text-zinc-400">Model</label>
                  <button
                    onClick={handleRefreshModels}
                    disabled={isLoadingModels}
                    className="text-[10px] text-zinc-500 hover:text-zinc-300 flex items-center gap-1 transition-colors"
                  >
                    <RefreshCw className={cn("w-3 h-3", isLoadingModels && "animate-spin")} />
                    Refresh
                  </button>
                </div>
                
                {modelError ? (
                  <div className="text-xs text-red-400 flex items-center gap-2 bg-red-500/10 p-3 rounded-lg border border-red-500/20">
                    <AlertCircle className="w-4 h-4" />
                    {modelError}
                  </div>
                ) : (
                  <Select
                    options={modelOptions}
                    value={settings.model}
                    onChange={(v) => updateSetting('model', v)}
                    disabled={models.length === 0 || isLoadingModels}
                    className="bg-zinc-900/50 border-none text-zinc-100 focus:ring-zinc-600 focus:bg-zinc-800 transition-colors"
                    placeholder={isLoadingModels ? "Loading models..." : "Select a model"}
                  />
                )}
              </div>

              {thinkingConfig && (
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium text-zinc-400 ml-1">Thinking Level</label>
                  <Select
                    options={thinkingOptions}
                    value={settings.thinkingLevel}
                    onChange={(v) => updateSetting('thinkingLevel', v as ThinkingLevel)}
                    className="bg-zinc-900/50 border-none text-zinc-100 focus:ring-zinc-600"
                  />
                </div>
              )}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2 text-[10px] font-medium text-zinc-500 uppercase tracking-wider px-1">
              <Globe className="w-3 h-3" />
              <span>Preferences</span>
            </div>

            <div className="bg-zinc-800 rounded-xl p-4 flex flex-col gap-6">
              <div className="grid grid-cols-2 gap-1.5">
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium text-zinc-400 ml-1">I Speak</label>
                  <Select
                    options={languageOptions}
                    value={settings.nativeLanguage ?? 'en'}
                    onChange={(v) => updateSetting('nativeLanguage', v as LangCode)}
                    className="bg-zinc-900/50 border-none text-zinc-100 focus:ring-zinc-600"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium text-zinc-400 ml-1">I'm Learning</label>
                  <Select
                    options={languageOptions}
                    value={settings.learningLanguage ?? 'en'}
                    onChange={(v) => updateSetting('learningLanguage', v as LangCode)}
                    className="bg-zinc-900/50 border-none text-zinc-100 focus:ring-zinc-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-zinc-700/50">
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium text-zinc-400 ml-1">Response Style</label>
                  <Select
                    options={responseStyleOptions}
                    value={settings.responseStyle}
                    onChange={(v) => updateSetting('responseStyle', v as ResponseStyle)}
                    className="bg-zinc-900/50 border-none text-zinc-100 focus:ring-zinc-600"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium text-zinc-400 ml-1">Formality</label>
                  <Select
                    options={formalityOptions}
                    value={settings.translationFormality}
                    onChange={(v) => updateSetting('translationFormality', v as TranslationFormality)}
                    className="bg-zinc-900/50 border-none text-zinc-100 focus:ring-zinc-600"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1 pt-2 border-t border-zinc-700/50">
                {[
                  {
                    label: 'Floating Icon',
                    desc: 'Show icon on text selection',
                    key: 'showIconOnSelection' as const,
                  },
                  {
                    label: 'Auto Translate',
                    desc: 'Translate immediately on open',
                    key: 'autoTranslate' as const,
                  },
                  {
                    label: 'Text-to-Speech',
                    desc: 'Enable audio pronunciation',
                    key: 'ttsEnabled' as const,
                  },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="group flex items-center justify-between gap-3 py-3 cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-medium text-zinc-200 group-hover:text-white transition-colors">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-zinc-500">{item.desc}</div>
                    </div>
                    <div className="relative flex items-center">
                      <input
                        type="checkbox"
                        checked={settings[item.key]}
                        onChange={(e) => updateSetting(item.key, e.target.checked)}
                        className="peer sr-only"
                      />
                      <div className="w-9 h-5 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-white peer-checked:after:bg-black peer-checked:after:border-black"></div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </section>
          
          {onStart && (
            <div className="px-1">
              <Button 
                onClick={onStart}
                disabled={!hasKey}
                className="w-full h-11 bg-white hover:bg-zinc-200 text-black border-none font-semibold text-sm rounded-xl shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                Start
              </Button>
            </div>
          )}
          
          <div className="h-4" />
        </div>
      </div>
    </div>
  );
}
