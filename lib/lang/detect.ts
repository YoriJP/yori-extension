import { detectAll } from 'tinyld';

import type { LangCode, SelectionContext } from '../types';
import { HAN, getHanCandidates, pickZhLangCode } from './han';
import { languages } from './languages';
import { detectZhVariant } from './zh-variant';

export interface Detection {
  lang: LangCode;
  /** The text doesn't settle its own language, so `lang` leans on hints. */
  isAmbiguous: boolean;
}

type Script = 'kana' | 'han' | 'other' | 'none' | keyof typeof ALPHABETS;

/** Languages that share a script, where spelling has to tell them apart. */
const ALPHABETS = {
  Latin: [
    ...['en', 'fr', 'de', 'es', 'it', 'pt', 'vi', 'id', 'ms', 'nl', 'pl', 'tr', 'cs', 'sv'],
    ...['da', 'fi', 'ro', 'hu', 'sk', 'hr', 'sl', 'lt', 'lv', 'et'],
  ] as LangCode[],
  Cyrillic: ['ru', 'uk', 'bg'] as LangCode[],
};

const SINGLE_LANGUAGE_SCRIPTS: Array<[RegExp, LangCode]> = [
  [/\p{Script=Hangul}/gu, 'ko'],
  [/\p{Script=Arabic}/gu, 'ar'],
  [/\p{Script=Devanagari}/gu, 'hi'],
  [/\p{Script=Thai}/gu, 'th'],
  [/\p{Script=Greek}/gu, 'el'],
  [/\p{Script=Hebrew}/gu, 'he'],
];

/** Kanji or hanzi runs this long without kana are Chinese; Japanese sentences need kana. */
const LONG_HAN_TEXT = 12;
/** Text this long identifies itself better than the page around it does. */
const LONG_WORD_COUNT = 6;
/** Shorter surroundings, like menus and captions, say too little to count. */
const MIN_CONTEXT_WORDS = 4;
const MIN_CONTEXT_HAN = 8;

const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0;
const countHan = (text: string) => count(text, HAN);
const countWords = (text: string) => count(text, /[\p{L}\p{M}]+/gu);

/** Links and addresses are spelled the same in every language. */
function stripLinks(text: string): string {
  return text.replace(/\b(?:https?:\/\/|www\.)\S+|[\w.%+-]+@\S+\.\S+/gi, ' ').trim();
}

function getScript(text: string): Script {
  const han = countHan(text);
  const kana = count(text, /[\p{Script=Hiragana}\p{Script=Katakana}]/gu);
  const latin = count(text, /\p{Script=Latin}[\p{Script=Latin}\p{M}'’-]*/gu);
  const cjk = han + kana;

  // One CJK character carries about as much as a Latin word.
  if (cjk > latin || (cjk > 0 && latin === 1)) {
    // Chinese pages quote the odd kana, like の in brand names.
    const isJapanese = han > LONG_HAN_TEXT ? kana / cjk > 0.08 : kana > 0;
    return isJapanese ? 'kana' : 'han';
  }
  if (latin > 0) return 'Latin';
  if (/\p{Script=Cyrillic}/u.test(text)) return 'Cyrillic';
  return /\p{L}/u.test(text) ? 'other' : 'none';
}

/** Reads a language tag like `en-US` or `zh_TW`. Bare `zh` means the script the user knows. */
export function toLangCode(tag = '', userLangs: LangCode[] = []): LangCode | null {
  const [base, ...subtags] = tag.trim().toLowerCase().split(/[-_]/);
  if (base === 'zh') {
    if (subtags.includes('hant')) return 'zh-Hant';
    if (subtags.includes('hans')) return 'zh-Hans';
    if (subtags.some((subtag) => ['tw', 'hk', 'mo'].includes(subtag))) return 'zh-Hant';
    if (subtags.some((subtag) => ['cn', 'sg', 'my'].includes(subtag))) return 'zh-Hans';
    return pickZhLangCode('', '', userLangs);
  }
  return base in languages ? (base as LangCode) : null;
}

/**
 * Detect the language of `text`. Short text often fits several languages, so the page around it
 * and then the user's own languages, `[native, learning]`, break ties.
 */
export function detectSource(
  text: string,
  userLangs: LangCode[] = [],
  context: SelectionContext = {},
): Detection {
  const cleanText = stripLinks(text);

  for (const [pattern, lang] of SINGLE_LANGUAGE_SCRIPTS) {
    const letters = count(cleanText, pattern);
    if (letters > 0 && letters * 2 >= count(cleanText, /\p{L}/gu)) {
      return { lang, isAmbiguous: false };
    }
  }

  const script = getScript(cleanText);
  switch (script) {
    case 'kana':
      return { lang: 'ja', isAmbiguous: false };
    case 'han':
      return detectHan(cleanText, userLangs, context);
    case 'Latin':
    case 'Cyrillic':
      return detectAlphabetic(cleanText, script, userLangs, context);
    default:
      return { lang: 'en', isAmbiguous: false };
  }
}

export function detectLanguage(
  text: string,
  userLangs?: LangCode[],
  context?: SelectionContext,
): LangCode {
  return detectSource(text, userLangs, context).lang;
}

function detectHan(text: string, userLangs: LangCode[], context: SelectionContext): Detection {
  const candidates = getHanCandidates(text);
  const surroundingText = context.surroundingText ?? '';
  const zhCandidates = candidates.filter((lang) => lang !== 'ja');
  const chinese =
    zhCandidates.length === 1 ? zhCandidates[0] : pickZhLangCode(text, surroundingText, userLangs);

  if (!candidates.includes('ja')) return { lang: chinese, isAmbiguous: false };
  if (zhCandidates.length === 0) return { lang: 'ja', isAmbiguous: false };
  if (countHan(text) >= LONG_HAN_TEXT) return { lang: chinese, isAmbiguous: false };
  // Japan and China share some simplified forms (映画, 会社). Where Traditional Chinese is
  // expected, they point to Japanese.
  if (chinese === 'zh-Hans' && expectsTraditional(userLangs, context)) {
    return { lang: 'ja', isAmbiguous: true };
  }

  return {
    lang: isLikelyJapanese(text, userLangs, context) ? 'ja' : chinese,
    isAmbiguous: true,
  };
}

function expectsTraditional(
  userLangs: LangCode[],
  { surroundingText = '', pageLang }: SelectionContext,
): boolean {
  const { variant } = detectZhVariant(surroundingText);
  if (variant !== 'unknown') return variant === 'traditional';
  const declared = toLangCode(pageLang, userLangs);
  if (declared?.startsWith('zh')) return declared === 'zh-Hant';
  return userLangs.includes('zh-Hant') && !userLangs.includes('zh-Hans');
}

function isLikelyJapanese(
  text: string,
  userLangs: LangCode[],
  { surroundingText = '', pageLang }: SelectionContext,
): boolean {
  const rest = surroundingText.replace(text, ' ');
  const restScript = getScript(rest);
  if (restScript === 'kana') return true;
  if (restScript === 'han' && countHan(rest) >= MIN_CONTEXT_HAN) return false;

  const declared = toLangCode(pageLang);
  if (declared === 'ja') return true;
  if (declared?.startsWith('zh')) return false;

  const knowsJapanese = userLangs.includes('ja');
  const knowsChinese = userLangs.some((lang) => lang.startsWith('zh'));
  // People mostly look up words in the language they're learning.
  return knowsJapanese && (!knowsChinese || userLangs[1] === 'ja');
}

function scoreAlphabetic(text: string, script: keyof typeof ALPHABETS): Map<LangCode, number> {
  const scores = new Map<LangCode, number>();
  for (const { lang, accuracy } of detectAll(text)) {
    if (ALPHABETS[script].includes(lang as LangCode)) scores.set(lang as LangCode, accuracy);
  }
  return scores;
}

function getTopLang(scores: Map<LangCode, number>): LangCode | undefined {
  return [...scores].sort((a, b) => b[1] - a[1])[0]?.[0];
}

function detectAlphabetic(
  text: string,
  script: keyof typeof ALPHABETS,
  userLangs: LangCode[],
  { surroundingText = '', pageLang }: SelectionContext,
): Detection {
  const isLong = countWords(text) >= LONG_WORD_COUNT;
  const usesContext =
    !isLong &&
    countWords(surroundingText) >= MIN_CONTEXT_WORDS &&
    getScript(surroundingText) === script;

  const textScores = scoreAlphabetic(text, script);
  const evidence = usesContext ? surroundingText : text;
  const scores = usesContext ? scoreAlphabetic(evidence, script) : new Map(textScores);

  // Spelling says little about a few words and nearly everything about a sentence.
  const doubt = Math.min(1, (2 / countWords(evidence)) ** 2);
  const favor = (lang: LangCode, strength: number) => {
    if (!ALPHABETS[script].includes(lang)) return;
    scores.set(lang, Math.max(scores.get(lang) ?? 0, 0.05) * (1 + (strength - 1) * doubt));
  };

  // English turns up everywhere, so it counts as known to every user.
  for (const lang of new Set<LangCode>([...userLangs, 'en'])) favor(lang, usesContext ? 3 : 7);
  const declared = toLangCode(pageLang);
  if (declared && !usesContext) favor(declared, 2);

  const lang = getTopLang(scores) ?? ALPHABETS[script][0];
  // A word or two can match a language by chance, so only trust one the user would expect.
  const isUnexpected = countWords(text) <= 2 && lang !== 'en' && !userLangs.includes(lang);
  return { lang, isAmbiguous: isUnexpected || getTopLang(textScores) !== lang };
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
