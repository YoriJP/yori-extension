import { detect as tinyldDetect } from 'tinyld';

import type { LangCode } from '../types';
import { detectZhLangCode } from './zh-variant';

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

/**
 * Detect the language of `text`. Kanji-only text reads the same in Japanese and Chinese, so for
 * Han text without kana or hangul, `userLangs` breaks the tie when it holds only one of the two.
 */
export function detectLanguage(text: string, userLangs: LangCode[] = []): LangCode {
  const cleanText = text.trim();
  if (!cleanText) return 'en';

  const detected = detectFromText(cleanText);
  const isHanOnly =
    /\p{Script=Han}/u.test(cleanText) &&
    !/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(cleanText);
  if (!isHanOnly || (detected !== 'ja' && !detected.startsWith('zh'))) return detected;

  const knowsJapanese = userLangs.includes('ja');
  const knowsChinese = userLangs.some((lang) => lang.startsWith('zh'));
  if (knowsJapanese && !knowsChinese) return 'ja';
  if (knowsChinese && !knowsJapanese) return detectZhLangCode(cleanText);
  return detected;
}

function detectFromText(cleanText: string): LangCode {
  const detected = tinyldDetect(cleanText);

  if (detected === 'zh') {
    return detectZhLangCode(cleanText);
  }

  if (detected && langCodeMap[detected]) {
    return langCodeMap[detected];
  }

  // Fallback: if text contains CJK characters, treat as Chinese
  if (/[\u4e00-\u9fff]/.test(cleanText)) {
    return detectZhLangCode(cleanText);
  }

  return 'en';
}

export function isSingleWord(text: string): boolean {
  const cleanText = text.trim().replace(/^\p{P}+|\p{P}+$/gu, '');

  if (!cleanText || /\s/.test(cleanText)) return false;
  if (cleanText.length > 30) return false;

  // CJK has no spaces, so only short runs made up entirely of CJK characters count as words.
  const cjkMatch = cleanText.match(/[\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff\uac00-\ud7af]/g);
  if (cjkMatch) {
    return cjkMatch.length === cleanText.length && cleanText.length <= 4;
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
  return LANG_FAMILIES.some((family) => family.includes(a) && family.includes(b));
}

/**
 * Calculate the target language based on source, native, and learning languages.
 */
export function calculateTargetLang(
  sourceLang: LangCode,
  nativeLang: LangCode,
  learningLang: LangCode,
): LangCode {
  if (isSameLangFamily(sourceLang, learningLang)) {
    return nativeLang;
  }
  if (isSameLangFamily(sourceLang, nativeLang)) {
    return learningLang;
  }
  return nativeLang;
}
