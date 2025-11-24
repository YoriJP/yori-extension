import { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, Check, Eye, EyeOff, ExternalLink, RefreshCw, AlertCircle, Key, Cpu, Globe } from 'lucide-react';
import { Button, Select, Input } from './ui';
import { useSettings } from '@/hooks';
import { getLanguageOptions, commonLanguages } from '@/lib/lang';
import {
  providerInfo,
  getModelsForProvider,
  getAvailableModels,
  defaultModels,
  getThinkingConfig,
  refreshModelCache,
} from '@/lib/ai';
import type { LangCode, Provider, ThinkingLevel } from '@/lib/types';
import { cn } from '@/lib/utils';

interface InlineSettingsProps {
  onBack?: () => void;
  showBackButton?: boolean;
}

const providerOptions = [
  { value: 'google', label: 'Google AI' },
  { value: 'openai', label: 'OpenAI' },
];

export function InlineSettings({ onBack, showBackButton = true }: InlineSettingsProps) {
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

  // Initial background refresh on mount
  useEffect(() => {
    refreshModelCache()
      .then(() => loadModels(settings.provider))
      .catch((err) => console.error('Background model refresh failed:', err));
  }, []);

  useEffect(() => {
    loadModels(settings.provider);
  }, [settings.provider]);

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
    updateSetting('provider', provider);
    // loadModels will be triggered by useEffect [settings.provider]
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
    <div className="font-sans flex flex-col h-full bg-background bg-noise text-zinc-900 dark:text-zinc-100">
      {/* Header */}
      <div className="glass flex items-center gap-3 px-4 py-4 border-b border-border/50 sticky top-0 z-10">
        {showBackButton && onBack && (
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={onBack} 
            className="-ml-2 h-8 w-8 text-zinc-500 hover:text-primary dark:hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        <h2 className="text-sm font-medium tracking-tight-pro">Settings</h2>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="p-4 space-y-8">
          {/* AI Section */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-[10px] font-medium text-zinc-400 uppercase tracking-widest">
              <Cpu className="w-3 h-3" />
              <span>Model Configuration</span>
            </div>
            
            <div className="grid gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500 ml-1">Provider</label>
                <Select
                  options={providerOptions}
                  value={settings.provider}
                  onChange={(v) => handleProviderChange(v as Provider)}
                  className="bg-surface/50"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between ml-1">
                  <label className="text-xs font-medium text-zinc-500">Model</label>
                  <button
                    onClick={handleRefreshModels}
                    disabled={isLoadingModels}
                    className="text-[10px] text-zinc-400 hover:text-primary flex items-center gap-1 transition-colors"
                  >
                    <RefreshCw className={cn("w-3 h-3", isLoadingModels && "animate-spin")} />
                    Refresh
                  </button>
                </div>
                
                {modelError ? (
                  <div className="text-xs text-red-500 flex items-center gap-2 bg-red-50 dark:bg-red-900/10 p-2 rounded-lg border border-red-100 dark:border-red-900/20">
                    <AlertCircle className="w-4 h-4" />
                    {modelError}
                  </div>
                ) : (
                  <Select
                    options={modelOptions}
                    value={settings.model}
                    onChange={(v) => updateSetting('model', v)}
                    disabled={models.length === 0 || isLoadingModels}
                    className="bg-surface/50"
                    placeholder={isLoadingModels ? "Loading models..." : "Select a model"}
                  />
                )}
              </div>

              {thinkingConfig && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 ml-1">Thinking Level</label>
                  <Select
                    options={thinkingOptions}
                    value={settings.thinkingLevel}
                    onChange={(v) => updateSetting('thinkingLevel', v as ThinkingLevel)}
                    className="bg-surface/50"
                  />
                </div>
              )}
            </div>
          </section>

          <div className="h-px bg-border/50" />

          {/* API Key Section */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-[10px] font-medium text-zinc-400 uppercase tracking-widest">
              <Key className="w-3 h-3" />
              <span>Credentials</span>
            </div>

            <div className="space-y-3 p-4 rounded-xl bg-surface/50 border border-border/50 shadow-sm">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">API Key</label>
                <a
                  href={currentProviderInfo.keyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-zinc-500 hover:text-primary flex items-center gap-1 transition-colors"
                >
                  Get Key <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={currentProviderInfo.keyPlaceholder}
                    className="pr-9 bg-surface"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                  >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <Button
                  onClick={handleSaveKey}
                  disabled={!apiKey.trim()}
                  size="sm"
                  variant={saved ? 'outline' : 'primary'}
                  className={cn('min-w-[60px]', saved && 'text-emerald-600 border-emerald-200 bg-emerald-50')}
                >
                  {saved ? <Check className="w-4 h-4" /> : 'Save'}
                </Button>
              </div>
              
              <div className="flex items-center gap-2 text-[10px] text-zinc-400">
                {hasKey ? (
                  <>
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.4)]" />
                    Key is configured
                  </>
                ) : (
                  <>
                    <div className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                    Key missing
                  </>
                )}
              </div>
            </div>
          </section>

          <div className="h-px bg-border/50" />

          {/* Preferences Section */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-[10px] font-medium text-zinc-400 uppercase tracking-widest">
              <Globe className="w-3 h-3" />
              <span>Language & Behavior</span>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500 ml-1">Native Language</label>
                <Select
                  options={languageOptions}
                  value={settings.primaryLanguage}
                  onChange={(v) => updateSetting('primaryLanguage', v as LangCode)}
                  className="bg-surface/50"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500 ml-1">Target Language</label>
                <Select
                  options={languageOptions}
                  value={settings.defaultTargetLanguage}
                  onChange={(v) => updateSetting('defaultTargetLanguage', v as LangCode)}
                  className="bg-surface/50"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2">
              {[
                {
                  label: 'Show icon on selection',
                  desc: 'Display floating icon when selecting text',
                  key: 'showIconOnSelection' as const,
                },
                {
                  label: 'Auto translate',
                  desc: 'Start translation automatically when opening',
                  key: 'autoTranslate' as const,
                },
                {
                  label: 'Text-to-Speech',
                  desc: 'Enable audio pronunciation features',
                  key: 'ttsEnabled' as const,
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-transparent bg-surface/50 px-4 py-3 cursor-pointer transition-all hover:border-border/80 hover:shadow-sm"
                >
                  <div>
                    <div className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                      {item.label}
                    </div>
                    <div className="text-xs text-zinc-400 mt-0.5">{item.desc}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={settings[item.key]}
                      onChange={(e) => updateSetting(item.key, e.target.checked)}
                      className="peer sr-only"
                    />
                    <div className="relative inline-flex h-5 w-9 items-center rounded-full bg-zinc-200 dark:bg-zinc-700 transition-colors peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-white dark:peer-focus-visible:ring-offset-zinc-900">
                      <span
                        className={cn(
                          'inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform',
                          settings[item.key] ? 'translate-x-[18px]' : 'translate-x-0.5'
                        )}
                      />
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

