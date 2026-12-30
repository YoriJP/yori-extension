import type { LangCode, Locale } from '../types';

export const languages: Record<LangCode, { name: string; nativeName: string }> = {
  en: { name: 'English', nativeName: 'English' },
  'zh-Hans': { name: 'Chinese (Simplified)', nativeName: '简体中文' },
  'zh-Hant': { name: 'Chinese (Traditional)', nativeName: '繁體中文' },
  ja: { name: 'Japanese', nativeName: '日本語' },
  ko: { name: 'Korean', nativeName: '한국어' },
  fr: { name: 'French', nativeName: 'Français' },
  de: { name: 'German', nativeName: 'Deutsch' },
  es: { name: 'Spanish', nativeName: 'Español' },
  it: { name: 'Italian', nativeName: 'Italiano' },
  pt: { name: 'Portuguese', nativeName: 'Português' },
  ru: { name: 'Russian', nativeName: 'Русский' },
  ar: { name: 'Arabic', nativeName: 'العربية' },
  hi: { name: 'Hindi', nativeName: 'हिन्दी' },
  th: { name: 'Thai', nativeName: 'ไทย' },
  vi: { name: 'Vietnamese', nativeName: 'Tiếng Việt' },
  id: { name: 'Indonesian', nativeName: 'Bahasa Indonesia' },
  ms: { name: 'Malay', nativeName: 'Bahasa Melayu' },
  nl: { name: 'Dutch', nativeName: 'Nederlands' },
  pl: { name: 'Polish', nativeName: 'Polski' },
  tr: { name: 'Turkish', nativeName: 'Türkçe' },
  uk: { name: 'Ukrainian', nativeName: 'Українська' },
  cs: { name: 'Czech', nativeName: 'Čeština' },
  sv: { name: 'Swedish', nativeName: 'Svenska' },
  da: { name: 'Danish', nativeName: 'Dansk' },
  fi: { name: 'Finnish', nativeName: 'Suomi' },
  el: { name: 'Greek', nativeName: 'Ελληνικά' },
  he: { name: 'Hebrew', nativeName: 'עברית' },
  ro: { name: 'Romanian', nativeName: 'Română' },
  hu: { name: 'Hungarian', nativeName: 'Magyar' },
  sk: { name: 'Slovak', nativeName: 'Slovenčina' },
  bg: { name: 'Bulgarian', nativeName: 'Български' },
  hr: { name: 'Croatian', nativeName: 'Hrvatski' },
  sl: { name: 'Slovenian', nativeName: 'Slovenščina' },
  lt: { name: 'Lithuanian', nativeName: 'Lietuvių' },
  lv: { name: 'Latvian', nativeName: 'Latviešu' },
  et: { name: 'Estonian', nativeName: 'Eesti' },
};

/** Names languages in the interface language, followed by the language's own name. */
export function getLanguageOptions(
  locale: Locale = 'en',
): Array<{ value: LangCode; label: string }> {
  const displayNames =
    locale === 'en' ? null : new Intl.DisplayNames([locale], { type: 'language' });
  return Object.entries(languages).map(([code, { name: englishName, nativeName }]) => {
    const name = displayNames?.of(code) ?? englishName;
    return {
      value: code as LangCode,
      label: name === nativeName ? name : `${name} (${nativeName})`,
    };
  });
}

/** The name alone, in the interface language. */
export function getShortLanguageName(code: LangCode, locale: Locale): string {
  if (locale === 'en') return languages[code].name;
  return new Intl.DisplayNames([locale], { type: 'language' }).of(code) ?? languages[code].name;
}

export function getLanguageName(code: LangCode): string {
  return languages[code]?.name || code;
}

export function getPromptLanguage(code: LangCode): string {
  const lang = languages[code];
  if (!lang) return code;
  if (lang.name === lang.nativeName) return lang.name;
  return `${lang.name} (${lang.nativeName})`;
}

const commonLanguages: LangCode[] = [
  'en',
  'zh-Hans',
  'zh-Hant',
  'ja',
  'ko',
  'fr',
  'de',
  'es',
  'pt',
  'ru',
];

/** Every language, with the most used ones first. */
export function getPrioritizedLanguageOptions(locale: Locale) {
  const options = getLanguageOptions(locale);
  return [
    ...options.filter(({ value }) => commonLanguages.includes(value)),
    ...options.filter(({ value }) => !commonLanguages.includes(value)),
  ];
}

export const rtlLanguages: LangCode[] = ['ar', 'he'];

export function isRTL(code: LangCode): boolean {
  return rtlLanguages.includes(code);
}
