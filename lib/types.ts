import bundledModels from './ai/models.json';

export type LangCode =
  | 'en'
  | 'zh-Hans'
  | 'zh-Hant'
  | 'ja'
  | 'ko'
  | 'fr'
  | 'de'
  | 'es'
  | 'it'
  | 'pt'
  | 'ru'
  | 'ar'
  | 'hi'
  | 'th'
  | 'vi'
  | 'id'
  | 'ms'
  | 'nl'
  | 'pl'
  | 'tr'
  | 'uk'
  | 'cs'
  | 'sv'
  | 'da'
  | 'fi'
  | 'el'
  | 'he'
  | 'ro'
  | 'hu'
  | 'sk'
  | 'bg'
  | 'hr'
  | 'sl'
  | 'lt'
  | 'lv'
  | 'et';

export type ProviderId = 'google' | 'openai' | 'openrouter' | string;
export type Provider = ProviderId;

export type TranslateMode = 'translate' | 'polish';

/** What the page around a selection says about its language. Only `sentence` may leave the browser. */
export interface SelectionContext {
  /** Text around the selection, including the selection. */
  surroundingText?: string;
  /** The one sentence holding the selection. */
  sentence?: string;
  /** The page's declared language. Often wrong, so it only counts when nothing else decides. */
  pageLang?: string;
}

export type ThinkingLevel = 'default' | 'off' | 'minimal' | 'low' | 'medium' | 'high';

export interface ProviderConfig {
  name: string;
  keyUrl?: string;
}

export interface ModelThinkingConfig {
  type: 'thinkingBudget' | 'thinkingLevel' | 'reasoningEffort';
  [level: string]: string | number;
}

export interface ModelConfig {
  name: string;
  provider: string;
  thinking?: ModelThinkingConfig;
  providerOptions?: Record<string, unknown>;
  /** USD per million tokens, input plus output. */
  price?: number;
  /** Models that left the catalog, with their last price. A setting saved with one moves here. */
  replaces?: Record<string, number>;
}

export type ResponseStyle = 'educational' | 'simple';

export type TranslationFormality = 'auto' | 'casual' | 'neutral' | 'formal';

// Re-export result types from schemas
export type {
  WordTranslateResult,
  SimpleWordTranslateResult,
  TextTranslateResult,
  SimpleTextTranslateResult,
  PolishResult,
  SimplePolishResult,
  ContextWordResult,
  SimpleContextWordResult,
  TranslateResult,
  Insight,
} from './ai/schemas';

// Alias for backward compatibility
export type { TranslateResult as StructuredResult } from './ai/schemas';

export type Locale = 'en' | 'zh-Hant' | 'zh-Hans' | 'ja';

export type InterfaceLocale = 'auto' | Locale;

export interface Settings {
  nativeLanguage?: LangCode;
  learningLanguage?: LangCode;
  provider: ProviderId;
  model: string;
  baseUrl?: string;
  apiKeys: Record<string, string>;
  ttsEnabled: boolean;
  ttsRate: number;
  ttsVolume: number;
  theme: 'light' | 'dark' | 'system';
  interfaceLocale: InterfaceLocale;
  fontSize: number;
  autoTranslate: boolean;
  showIconOnSelection: boolean;
  thinkingLevel: ThinkingLevel;
  responseStyle: ResponseStyle;
  translationFormality: TranslationFormality;
}

/** Whether there's enough to translate with: both languages and a key for the provider. */
export function isSetUp(settings: Settings): boolean {
  return (
    !!settings.nativeLanguage &&
    !!settings.learningLanguage &&
    !!settings.apiKeys[settings.provider]
  );
}

const [defaultModel = ''] =
  Object.entries(bundledModels as Record<string, ModelConfig>).find(
    ([_, config]) => config.provider === 'google',
  ) ?? [];

export const defaultSettings: Settings = {
  provider: 'google',
  model: defaultModel,
  apiKeys: {},
  ttsEnabled: true,
  ttsRate: 1,
  ttsVolume: 100,
  theme: 'system',
  interfaceLocale: 'auto',
  fontSize: 14,
  autoTranslate: true,
  showIconOnSelection: true,
  thinkingLevel: 'low',
  responseStyle: 'educational',
  translationFormality: 'auto',
};

/**
 * Maps browser locale codes to our supported LangCode values.
 * Falls back to 'en' if no match found.
 */
export function detectSystemLanguage(): LangCode {
  const browserLang = (typeof navigator !== 'undefined' ? navigator.language : 'en').toLowerCase();

  const langMap: Record<string, LangCode> = {
    en: 'en',
    'en-us': 'en',
    'en-gb': 'en',
    zh: 'zh-Hant',
    'zh-cn': 'zh-Hans',
    'zh-hans': 'zh-Hans',
    'zh-tw': 'zh-Hant',
    'zh-hk': 'zh-Hant',
    'zh-hant': 'zh-Hant',
    ja: 'ja',
    'ja-jp': 'ja',
    ko: 'ko',
    'ko-kr': 'ko',
    fr: 'fr',
    'fr-fr': 'fr',
    'fr-ca': 'fr',
    de: 'de',
    'de-de': 'de',
    es: 'es',
    'es-es': 'es',
    'es-mx': 'es',
    it: 'it',
    'it-it': 'it',
    pt: 'pt',
    'pt-br': 'pt',
    'pt-pt': 'pt',
    ru: 'ru',
    'ru-ru': 'ru',
    ar: 'ar',
    hi: 'hi',
    th: 'th',
    vi: 'vi',
    id: 'id',
    ms: 'ms',
    nl: 'nl',
    pl: 'pl',
    tr: 'tr',
    uk: 'uk',
    cs: 'cs',
    sv: 'sv',
    da: 'da',
    fi: 'fi',
    el: 'el',
    he: 'he',
    ro: 'ro',
    hu: 'hu',
    sk: 'sk',
    bg: 'bg',
    hr: 'hr',
    sl: 'sl',
    lt: 'lt',
    lv: 'lv',
    et: 'et',
  };

  if (langMap[browserLang]) {
    return langMap[browserLang];
  }

  const [prefix, ...subtags] = browserLang.split('-');
  // Chinese tags name the script or a region, like zh-Hans-CN or zh-SG, more often than an exact
  // entry. The script decides when both are present, as in zh-Hant-CN.
  if (prefix === 'zh') {
    if (subtags.includes('hans')) return 'zh-Hans';
    if (subtags.includes('hant')) return 'zh-Hant';
    if (subtags.some((tag) => ['cn', 'sg', 'my'].includes(tag))) return 'zh-Hans';
    if (subtags.some((tag) => ['tw', 'hk', 'mo'].includes(tag))) return 'zh-Hant';
  }

  if (langMap[prefix]) {
    return langMap[prefix];
  }

  return 'en';
}

// ============================================
// Extension Message Types
// ============================================

import type { ExtractedContent } from './content/types';

/** Messages sent between popup/background and content script */
export type ExtensionMessage =
  | { type: 'translate-selection'; text?: string; isEditable?: boolean }
  | { type: 'polish-selection'; text?: string; isEditable?: boolean }
  | { type: 'summarize-page' }
  | { type: 'toggle-rail' }
  | { type: 'rail-changed' }
  | { type: 'open-options-page' }
  | { type: 'extract-page-content' }
  | { type: 'seek-youtube'; seconds: number };

/** Response from extract-page-content message */
export interface ExtractPageContentResponse {
  success: boolean;
  content?: ExtractedContent;
  error?: string;
}
