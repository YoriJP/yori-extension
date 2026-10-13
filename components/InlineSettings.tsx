import { useSettings } from '@/hooks';
import {
  checkConnection,
  getAllProviders,
  getModelsForProvider,
  getProviderDisplayInfo,
  getThinkingConfig,
  isModelTextInput,
} from '@/lib/ai';
import { commonLanguages, getLanguageOptions } from '@/lib/lang';
import {
  type RailPrefs,
  changeRailSettings,
  defaultRailPrefs,
  getRailPrefs,
  watchRailPrefs,
} from '@/lib/rail';
import type {
  LangCode,
  ProviderId,
  ResponseStyle,
  Settings,
  ThinkingLevel,
  TranslationFormality,
} from '@/lib/types';
import { cn } from '@/lib/utils';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Key,
  Keyboard,
  Loader2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Input, Select } from './ui';
import { ToggleGroup } from './ui/ToggleGroup';

interface InlineSettingsProps {
  onBack?: () => void;
  showBackButton?: boolean;
  onStart?: () => void;
  /** Rail and shortcut settings use extension-page APIs, so only pages outside the overlay show them. */
  showQuickAccess?: boolean;
}

const responseStyleOptions = [
  { value: 'educational', label: 'Educational' },
  { value: 'simple', label: 'Simple' },
];

const themeOptions: Array<{ value: Settings['theme']; label: string }> = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const formalityOptions = [
  { value: 'auto', label: 'Match original' },
  { value: 'casual', label: 'Casual' },
  { value: 'neutral', label: 'Neutral' },
  { value: 'formal', label: 'Formal' },
];

export function InlineSettings({
  onBack,
  showBackButton = true,
  onStart,
  showQuickAccess = false,
}: InlineSettingsProps) {
  const { settings, updateSetting, updateMultiple } = useSettings();
  const [showKey, setShowKey] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [checkingKey, setCheckingKey] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [customModel, setCustomModel] = useState('');

  const languageOptions = getLanguageOptions().filter((opt) =>
    commonLanguages.includes(opt.value as LangCode),
  );

  const providerOptions = Object.entries(getAllProviders()).map(([id, config]) => ({
    value: id,
    label: config.name,
  }));

  const models = getModelsForProvider(settings.provider);
  const useTextInput = isModelTextInput(settings.provider);

  const providerDisplayInfo = getProviderDisplayInfo(settings.provider);

  useEffect(() => {
    setApiKey(settings.apiKeys[settings.provider] || '');
    setKeyError(null);
  }, [settings.provider, settings.apiKeys]);

  useEffect(() => {
    if (useTextInput) {
      setCustomModel(settings.model);
    }
  }, [useTextInput, settings.model]);

  const handleProviderChange = async (provider: ProviderId) => {
    const providerModels = getModelsForProvider(provider);
    const firstModel = providerModels.length > 0 ? providerModels[0] : null;

    await updateMultiple({
      provider,
      model: firstModel?.id ?? settings.model,
    });
  };

  const handleSaveKey = async () => {
    const key = apiKey.trim();
    setCheckingKey(true);
    setKeyError(null);
    try {
      await checkConnection({
        provider: settings.provider,
        // The custom model field saves asynchronously, so check what the user sees.
        model: useTextInput ? customModel : settings.model,
        apiKey: key,
        baseUrl: settings.baseUrl,
      });
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : String(err));
      return;
    } finally {
      setCheckingKey(false);
    }

    await updateSetting('apiKeys', {
      ...settings.apiKeys,
      [settings.provider]: key,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleModelChange = (modelId: string) => {
    updateSetting('model', modelId);
  };

  const handleCustomModelChange = (value: string) => {
    setCustomModel(value);
    updateSetting('model', value);
  };

  const hasKey = !!settings.apiKeys[settings.provider];
  const modelOptions = models.map((m) => ({ value: m.id, label: m.name }));

  const thinkingConfig = getThinkingConfig(settings.model);

  const thinkingOptions = thinkingConfig
    ? [
        { value: 'default', label: 'Default' },
        ...Object.keys(thinkingConfig)
          .filter((k) => k !== 'type')
          .map((level) => ({
            value: level,
            label: level.charAt(0).toUpperCase() + level.slice(1),
          })),
      ]
    : [];

  return (
    <div className="font-sans flex flex-col h-full bg-background text-foreground">
      <div className="flex items-center gap-3 px-5 py-3 sticky top-0 z-10 bg-background">
        {showBackButton && onBack && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onBack}
            aria-label="Back"
            className="-ml-2 h-8 w-8"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        <h2 className="text-sm font-medium tracking-tight">Settings</h2>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="p-5 space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                <Key className="w-3 h-3" />
                <span>Credentials</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                {hasKey ? (
                  <span className="text-success flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-success shadow-[0_0_6px_var(--color-success)]" />
                    Active
                  </span>
                ) : (
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-muted" />
                    Missing
                  </span>
                )}
              </div>
            </div>

            <div className="bg-surface rounded-xl p-4 flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="settings-provider"
                  className="text-xs font-medium text-muted-foreground ml-1"
                >
                  Provider
                </label>
                <Select
                  id="settings-provider"
                  options={providerOptions}
                  value={settings.provider}
                  onChange={(v) => handleProviderChange(v as ProviderId)}
                  className="bg-background/50"
                />
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between ml-1">
                  <span className="text-xs font-medium text-muted-foreground">API Key</span>
                  {providerDisplayInfo.keyUrl && (
                    <a
                      href={providerDisplayInfo.keyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
                    >
                      Get Key <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                </div>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      type={showKey ? 'text' : 'password'}
                      value={apiKey}
                      onChange={(e) => {
                        setApiKey(e.target.value);
                        setKeyError(null);
                      }}
                      placeholder="Enter API key"
                      className="pr-9 bg-background/50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey(!showKey)}
                      aria-label={showKey ? 'Hide API key' : 'Show API key'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <Button
                    onClick={handleSaveKey}
                    disabled={!apiKey.trim() || checkingKey}
                    size="sm"
                    className={cn(
                      'min-w-[60px]',
                      saved && 'bg-success/10 text-success border border-success/20',
                    )}
                  >
                    {checkingKey ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : saved ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      'Save'
                    )}
                  </Button>
                </div>
                {keyError && <p className="text-xs text-destructive ml-1">{keyError}</p>}
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-1">
              <Cpu className="w-3 h-3" />
              <span>Model Config</span>
            </div>

            <div className="bg-surface rounded-xl p-4 flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="settings-model"
                  className="text-xs font-medium text-muted-foreground ml-1"
                >
                  Model
                </label>

                {useTextInput ? (
                  <Input
                    type="text"
                    value={customModel}
                    onChange={(e) => handleCustomModelChange(e.target.value)}
                    placeholder="Enter model name (e.g., openai/gpt-4)"
                    className="bg-background/50"
                  />
                ) : modelOptions.length === 0 ? (
                  <div className="text-xs text-destructive flex items-center gap-2 bg-destructive/10 p-3 rounded-lg border border-destructive/20">
                    <AlertCircle className="w-4 h-4" />
                    No models available for this provider
                  </div>
                ) : (
                  <Select
                    id="settings-model"
                    options={modelOptions}
                    value={settings.model}
                    onChange={handleModelChange}
                    className="bg-background/50"
                    placeholder="Select a model"
                  />
                )}
              </div>

              {thinkingConfig && (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="settings-thinking"
                    className="text-xs font-medium text-muted-foreground ml-1"
                  >
                    Thinking Level
                  </label>
                  <Select
                    id="settings-thinking"
                    options={thinkingOptions}
                    value={settings.thinkingLevel}
                    onChange={(v) => updateSetting('thinkingLevel', v as ThinkingLevel)}
                    className="bg-background/50"
                  />
                </div>
              )}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-1">
              <Globe className="w-3 h-3" />
              <span>Preferences</span>
            </div>

            <div className="bg-surface rounded-xl p-4 flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-1.5">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="settings-native-lang"
                    className="text-xs font-medium text-muted-foreground ml-1"
                  >
                    I Speak
                  </label>
                  <Select
                    id="settings-native-lang"
                    options={languageOptions}
                    value={settings.nativeLanguage ?? 'en'}
                    onChange={(v) => updateSetting('nativeLanguage', v as LangCode)}
                    className="bg-background/50"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="settings-learning-lang"
                    className="text-xs font-medium text-muted-foreground ml-1"
                  >
                    I'm Learning
                  </label>
                  <Select
                    id="settings-learning-lang"
                    options={languageOptions}
                    value={settings.learningLanguage ?? 'en'}
                    onChange={(v) => updateSetting('learningLanguage', v as LangCode)}
                    className="bg-background/50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-border/50">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="settings-response-style"
                    className="text-xs font-medium text-muted-foreground ml-1"
                  >
                    Response Style
                  </label>
                  <Select
                    id="settings-response-style"
                    options={responseStyleOptions}
                    value={settings.responseStyle}
                    onChange={(v) => updateSetting('responseStyle', v as ResponseStyle)}
                    className="bg-background/50"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="settings-formality"
                    className="text-xs font-medium text-muted-foreground ml-1"
                  >
                    Formality
                  </label>
                  <Select
                    id="settings-formality"
                    options={formalityOptions}
                    value={settings.translationFormality}
                    onChange={(v) =>
                      updateSetting('translationFormality', v as TranslationFormality)
                    }
                    className="bg-background/50"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-border/50">
                <span className="text-xs font-medium text-muted-foreground ml-1">Appearance</span>
                <ToggleGroup
                  options={themeOptions}
                  value={settings.theme}
                  onValueChange={(v) => updateSetting('theme', v)}
                  size="sm"
                  className="bg-background/50"
                />
              </div>

              <div className="flex flex-col gap-1 pt-2 border-t border-border/50">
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
                  <ToggleRow
                    key={item.key}
                    label={item.label}
                    desc={item.desc}
                    checked={settings[item.key]}
                    onChange={(checked) => updateSetting(item.key, checked)}
                  />
                ))}
              </div>
            </div>
          </section>

          {showQuickAccess && <QuickAccessSettings />}

          {onStart && (
            <div className="px-1">
              <Button
                onClick={onStart}
                disabled={!hasKey}
                className="w-full h-11 font-semibold text-sm rounded-xl shadow-lg"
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

interface ToggleRowProps {
  label: string;
  desc: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleRow({ label, desc, checked, onChange }: ToggleRowProps) {
  return (
    <label className="group flex items-center justify-between gap-3 py-3 cursor-pointer">
      <div>
        <div className="text-sm font-medium text-foreground/90 group-hover:text-foreground transition-colors">
          {label}
        </div>
        <div className="text-[11px] text-muted-foreground">{desc}</div>
      </div>
      <div className="relative flex items-center">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <div className="w-9 h-5 bg-surface-highlight rounded-full peer peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-foreground after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary peer-checked:after:bg-primary-foreground" />
      </div>
    </label>
  );
}

interface Shortcut {
  name: string;
  description: string;
  shortcut?: string;
}

function useRailPrefs(): RailPrefs {
  const [prefs, setPrefs] = useState<RailPrefs>(defaultRailPrefs);

  useEffect(() => {
    getRailPrefs().then(setPrefs);
    return watchRailPrefs(setPrefs);
  }, []);

  return prefs;
}

const SHORTCUT_ORDER = ['translate-selection', 'polish-selection', 'summarize-page', 'toggle-rail'];

function shortcutOrder(name = ''): number {
  const index = SHORTCUT_ORDER.indexOf(name);
  return index === -1 ? SHORTCUT_ORDER.length : index;
}

function useShortcuts(): Shortcut[] {
  const [shortcuts, setShortcuts] = useState<Shortcut[]>([]);

  useEffect(() => {
    const load = () => {
      browser.commands.getAll().then((commands) => {
        setShortcuts(
          commands
            // Names starting with "_" are the browser's own, like opening the popup.
            .filter((command) => command.name && !command.name.startsWith('_'))
            .sort((a, b) => shortcutOrder(a.name) - shortcutOrder(b.name))
            .map((command) => ({
              name: command.name ?? '',
              description: command.description ?? command.name ?? '',
              shortcut: command.shortcut || undefined,
            })),
        );
      });
    };

    load();
    // Shortcuts are changed on the browser's own page, so pick up changes when the user comes back.
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, []);

  return shortcuts;
}

function openShortcutSettings() {
  const commands = browser.commands as typeof browser.commands & {
    openShortcutSettings?: () => Promise<void>;
  };
  if (commands.openShortcutSettings) {
    commands.openShortcutSettings();
  } else {
    browser.tabs.create({ url: 'chrome://extensions/shortcuts' });
  }
}

function QuickAccessSettings() {
  const prefs = useRailPrefs();
  const shortcuts = useShortcuts();

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-1">
        <Keyboard className="w-3 h-3" />
        <span>Quick Access</span>
      </div>

      <div className="bg-surface rounded-xl px-4 pb-4 pt-1 flex flex-col">
        <ToggleRow
          label="Quick Action Rail"
          desc="Show Yori on the right edge of web pages"
          checked={prefs.enabled}
          onChange={(enabled) => changeRailSettings({ action: 'set-enabled', enabled })}
        />

        {prefs.enabled && prefs.hiddenHosts.length > 0 && (
          <div className="flex flex-col gap-2 pb-3">
            <div className="text-[11px] text-muted-foreground">Hidden on these sites</div>
            <div className="flex flex-wrap gap-1.5">
              {prefs.hiddenHosts.map((host) => (
                <button
                  key={host}
                  type="button"
                  onClick={() => changeRailSettings({ action: 'show-on', host })}
                  className="group/chip inline-flex items-center gap-1 rounded-md bg-background/50 py-1 pl-2 pr-1.5 text-xs text-foreground/90 transition-colors hover:bg-surface-highlight focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  aria-label={`Show the rail on ${host}`}
                  title="Show the rail on this site again"
                >
                  {host}
                  <X className="w-3 h-3 text-muted-foreground group-hover/chip:text-foreground" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-0.5 pt-3 border-t border-border/50">
          <span className="text-[11px] text-muted-foreground pb-1">Keyboard shortcuts</span>
          {shortcuts.map((shortcut) => (
            <button
              key={shortcut.name}
              type="button"
              onClick={openShortcutSettings}
              title="Change in your browser's shortcut settings"
              className="-mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-surface-highlight focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <span className="text-sm text-foreground/90">{shortcut.description}</span>
              {shortcut.shortcut ? (
                <kbd className="shrink-0 rounded-md bg-background/50 px-1.5 py-0.5 font-sans text-xs text-foreground/90">
                  {shortcut.shortcut}
                </kbd>
              ) : (
                <span className="shrink-0 text-xs text-muted-foreground">Not set</span>
              )}
            </button>
          ))}
          <p className="pt-1 text-[11px] text-muted-foreground">
            Click a shortcut to change it on your browser's shortcuts page.
          </p>
        </div>
      </div>
    </section>
  );
}
