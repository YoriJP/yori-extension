import { detect as tinyldDetect } from 'tinyld';
import TradOrSimp from 'traditional-or-simplified';
import type { LangCode } from '../types';

const langCodeMap: Record<string, LangCode> = {
  en: 'en',
  zh: 'zh-Hant',
  ja: 'ja',
  ko: 'ko',
  fr: 'fr',
  de: 'de',
  es: 'es',
  it: 'it',
  pt: 'pt',
  ru: 'ru',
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

function detectChineseVariant(text: string): 'zh-Hans' | 'zh-Hant' {
  const result = TradOrSimp.detect(text);
  if (result?.detectedCharacters === 'traditional') {
    return 'zh-Hant';
  }
  return 'zh-Hans';
}

export function detectLanguage(text: string): LangCode {
  const cleanText = text.trim();
  if (!cleanText) return 'en';

  const detected = tinyldDetect(cleanText);

  if (detected === 'zh') {
    return detectChineseVariant(cleanText);
  }

  return langCodeMap[detected] || 'en';
}

export function isSingleWord(text: string): boolean {
  const cleanText = text.trim();

  if (/\s/.test(cleanText)) return false;
  if (cleanText.length > 30) return false;

  const cjkMatch = cleanText.match(/[\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff\uac00-\ud7af]/g);
  if (cjkMatch && cjkMatch.length === cleanText.length) {
    return cleanText.length <= 4;
  }

  return true;
}

/**
 * Language families where variants should be treated as equivalent
 * for translation targeting purposes.
 */
const LANG_FAMILIES: LangCode[][] = [
  ['zh-Hans', 'zh-Hant'], // Chinese variants
];

/**
 * Check if two language codes belong to the same language family.
 * e.g., zh-Hans and zh-Hant are both Chinese.
 */
export function isSameLangFamily(a: LangCode, b: LangCode): boolean {
  if (a === b) return true;
  return LANG_FAMILIES.some(
    (family) => family.includes(a) && family.includes(b)
  );
}

/**
 * Calculate the target language based on source, native, and learning languages.
 */
export function calculateTargetLang(
  sourceLang: LangCode,
  nativeLang: LangCode,
  learningLang: LangCode
): LangCode {
  if (isSameLangFamily(sourceLang, learningLang)) {
    return nativeLang;
  }
  if (isSameLangFamily(sourceLang, nativeLang)) {
    return learningLang;
  }
  return nativeLang;
}
