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

export type Provider = 'google' | 'openai';

export type TranslateMode = 'translate' | 'polish';

export type ThinkingLevel = 'default' | 'off' | 'low' | 'high';

export interface Settings {
  onboardingComplete: boolean;
  primaryLanguage: LangCode;
  defaultTargetLanguage: LangCode;
  provider: Provider;
  model: string;
  googleApiKey?: string;
  openaiApiKey?: string;
  ttsEnabled: boolean;
  ttsRate: number;
  ttsVolume: number;
  theme: 'light' | 'dark' | 'system';
  fontSize: number;
  autoTranslate: boolean;
  showIconOnSelection: boolean;
  thinkingLevel: ThinkingLevel;
}

export const defaultSettings: Settings = {
  onboardingComplete: false,
  primaryLanguage: 'en',
  defaultTargetLanguage: 'en',
  provider: 'google',
  model: 'gemini-3-pro-preview',
  ttsEnabled: true,
  ttsRate: 1,
  ttsVolume: 100,
  theme: 'system',
  fontSize: 14,
  autoTranslate: false,
  showIconOnSelection: true,
  thinkingLevel: 'default',
};

export interface TranslationResult {
  text: string;
  isWordMode: boolean;
  detectedLanguage?: LangCode;
}

export interface WordModeResult {
  word: string;
  pronunciation?: string;
  partOfSpeech: string;
  definition: string;
  examples: string[];
}

/**
 * Maps browser locale codes to our supported LangCode values.
 * Falls back to 'en' if no match found.
 */
export function detectSystemLanguage(): LangCode {
  const browserLang = (typeof navigator !== 'undefined' ? navigator.language : 'en').toLowerCase();
  
  // Direct matches and common mappings
  const langMap: Record<string, LangCode> = {
    'en': 'en',
    'en-us': 'en',
    'en-gb': 'en',
    'zh': 'zh-Hans',
    'zh-cn': 'zh-Hans',
    'zh-hans': 'zh-Hans',
    'zh-tw': 'zh-Hant',
    'zh-hk': 'zh-Hant',
    'zh-hant': 'zh-Hant',
    'ja': 'ja',
    'ja-jp': 'ja',
    'ko': 'ko',
    'ko-kr': 'ko',
    'fr': 'fr',
    'fr-fr': 'fr',
    'fr-ca': 'fr',
    'de': 'de',
    'de-de': 'de',
    'es': 'es',
    'es-es': 'es',
    'es-mx': 'es',
    'it': 'it',
    'it-it': 'it',
    'pt': 'pt',
    'pt-br': 'pt',
    'pt-pt': 'pt',
    'ru': 'ru',
    'ru-ru': 'ru',
    'ar': 'ar',
    'hi': 'hi',
    'th': 'th',
    'vi': 'vi',
    'id': 'id',
    'ms': 'ms',
    'nl': 'nl',
    'pl': 'pl',
    'tr': 'tr',
    'uk': 'uk',
    'cs': 'cs',
    'sv': 'sv',
    'da': 'da',
    'fi': 'fi',
    'el': 'el',
    'he': 'he',
    'ro': 'ro',
    'hu': 'hu',
    'sk': 'sk',
    'bg': 'bg',
    'hr': 'hr',
    'sl': 'sl',
    'lt': 'lt',
    'lv': 'lv',
    'et': 'et',
  };

  // Try exact match first
  if (langMap[browserLang]) {
    return langMap[browserLang];
  }

  // Try prefix match (e.g., "en-AU" -> "en")
  const prefix = browserLang.split('-')[0];
  if (langMap[prefix]) {
    return langMap[prefix];
  }

  return 'en';
}
