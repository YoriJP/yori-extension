import { eld } from 'eld/small';

import type { LangCode } from '../types';
import { detectZhLangCode } from './zh-variant';

// Mapping from ISO 639-1 to LangCode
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

// Common words by language for very short text detection
const commonWords: Record<string, Set<string>> = {
  en: new Set([
    'hello', 'hi', 'hey', 'thank', 'thanks', 'please', 'sorry', 'yes', 'no',
    'goodbye', 'bye', 'good', 'morning', 'evening', 'night', 'how', 'are',
    'you', 'what', 'where', 'when', 'why', 'who', 'which', 'the', 'a', 'an',
    'is', 'it', 'this', 'that', 'my', 'your', 'his', 'her', 'their', 'our',
    'from', 'to', 'in', 'on', 'at', 'by', 'with', 'for', 'of', 'and', 'or',
    'but', 'not', 'be', 'have', 'do', 'say', 'get', 'make', 'go', 'know',
    'take', 'see', 'come', 'think', 'look', 'want', 'give', 'use', 'find',
    'tell', 'ask', 'work', 'seem', 'feel', 'try', 'leave', 'call', 'need',
    'become', 'show', 'play', 'run', 'move', 'live', 'believe', 'hold',
    'bring', 'happen', 'write', 'sit', 'stand', 'lose', 'pay', 'meet',
    'include', 'continue', 'set', 'change', 'lead', 'understand', 'watch',
    'follow', 'stop', 'create', 'speak', 'read', 'allow', 'add', 'spend',
    'grow', 'open', 'walk', 'win', 'offer', 'remember', 'love', 'consider',
    'appear', 'buy', 'wait', 'serve', 'die', 'send', 'expect', 'build',
    'stay', 'fall', 'cut', 'reach', 'kill', 'remain', 'suggest', 'raise',
    'pass', 'sell', 'require', 'report', 'decide', 'pull',
  ]),
  es: new Set([
    'hola', 'gracias', 'por', 'favor', 'lo', 'siento', 'sí', 'no', 'adiós',
    'buenos', 'días', 'buenas', 'tardes', 'buenas', 'noches', 'cómo', 'estás',
    'qué', 'dónde', 'cuándo', 'por', 'qué', 'quién', 'cuál', 'el', 'la', 'un',
    'una', 'es', 'estar', 'ser', 'este', 'esa', 'mi', 'tu', 'su', 'nuestro',
    'de', 'a', 'en', 'con', 'por', 'para', 'y', 'o', 'pero', 'no', 'tener',
    'hacer', 'decir', 'ir', 'saber', 'ver', 'poder', 'dar', 'usar', 'encontrar',
    'pensar', 'querer', 'tomar', 'vivir', 'creer', 'traer', 'escribir', 'sentar',
  ]),
  fr: new Set([
    'bonjour', 'salut', 'merci', 's\'il', 'vous', 'plaît', 'désolé', 'oui',
    'non', 'au', 'revoir', 'bonsoir', 'comment', 'allez', 'vous', 'quoi',
    'où', 'quand', 'pourquoi', 'qui', 'lequel', 'le', 'la', 'un', 'une', 'est',
    'ce', 'cette', 'mon', 'ton', 'son', 'leur', 'notre', 'de', 'à', 'en',
    'avec', 'pour', 'et', 'ou', 'mais', 'avoir', 'faire', 'dire', 'aller',
    'savoir', 'voir', 'pouvoir', 'donner', 'utiliser', 'trouver', 'penser',
  ]),
  de: new Set([
    'guten', 'tag', 'hallo', 'danke', 'bitte', 'entschuldigung', 'ja', 'nein',
    'auf', 'wiedersehen', 'guten', 'morgen', 'guten', 'abend', 'wie', 'geht',
    'was', 'wo', 'wann', 'warum', 'wer', 'welche', 'der', 'die', 'das', 'ein',
    'eine', 'ist', 'diese', 'mein', 'dein', 'sein', 'ihr', 'unser', 'von',
    'zu', 'in', 'mit', 'für', 'und', 'oder', 'aber', 'haben', 'tun', 'sagen',
  ]),
  it: new Set([
    'ciao', 'grazie', 'prego', 'scusi', 'sì', 'no', 'arrivederci', 'buon',
    'giorno', 'buona', 'sera', 'come', 'stai', 'cosa', 'dove', 'quando',
    'perché', 'chi', 'quale', 'il', 'lo', 'la', 'un', 'una', 'è', 'questo',
    'questa', 'mio', 'tuo', 'suo', 'loro', 'nostro', 'di', 'a', 'in', 'con',
    'per', 'e', 'o', 'ma', 'avere', 'fare', 'dire',
  ]),
  ja: new Set([
    'こんにちは', 'こんばんは', 'おはよう', 'ありがとう', 'すみません', 'はい',
    'いいえ', 'さようなら', 'どういたしまして', 'どうぞ', 'これ', 'それ', 'あれ',
    '私', 'あなた', '彼', '彼女', '私たち', 'あなたたち', 'の', 'に', 'を', 'が',
    'と', 'で', 'から', 'まで', 'へ', 'より', 'も', 'として', 'によって', 'は',
    'も', 'こそ', 'さえ', 'すら', 'しか', 'まで', 'ほど', 'くらい', 'ばかり',
    'など', 'なり', 'やら', 'の', 'ん', 'わ', 'か', 'ね', 'よ', 'ぞ', 'ぜ',
  ]),
  ko: new Set([
    '안녕하세요', '안녕', '감사합니다', '고맙습니다', '죄송합니다', '네', '예',
    '아니요', '안녕히', '가세요', '안녕히', '계세요', '주세요', '이것', '그것',
    '저것', '나', '너', '그', '그녀', '우리', '너희', '의', '에', '을', '를',
    '가', '와', '과', '에서', '부터', '까지', '에게', '한테', '께', '께서',
    '에서부터', '으로부터', '로', '으로', '보다', '처럼', '같이', '만큼',
  ]),
  zh: new Set([
    '你好', '您好', '谢谢', '多谢', '请', '对不起', '抱歉', '是', '不', '是的',
    '不是', '再见', '这个', '那个', '什么', '哪里', '什么时候', '为什么', '谁',
    '哪个', '我', '你', '您', '他', '她', '我们', '你们', '他们', '她们', '的',
    '了', '在', '是', '我', '有', '和', '就', '不', '人', '都', '一', '一个',
    '上', '也', '很', '到', '说', '要', '去', '你', '会', '着', '没有', '看',
  ]),
};

// CJK Character ranges
const CJK_RANGES = [
  { start: 0x4e00, end: 0x9fff, name: 'CJK Unified Ideographs' }, // Chinese/Japanese/Korean
  { start: 0x3040, end: 0x309f, name: 'Hiragana' }, // Japanese
  { start: 0x30a0, end: 0x30ff, name: 'Katakana' }, // Japanese
  { start: 0xac00, end: 0xd7af, name: 'Hangul Syllables' }, // Korean
];

function hasCJKChar(text: string): boolean {
  for (const char of text) {
    const code = char.codePointAt(0) || 0;
    for (const range of CJK_RANGES) {
      if (code >= range.start && code <= range.end) {
        return true;
      }
    }
  }
  return false;
}

function detectByCommonWords(text: string): LangCode | null {
  const cleanText = text.toLowerCase().trim();
  
  // Check each language's common words
  for (const [lang, words] of Object.entries(commonWords)) {
    if (words.has(cleanText)) {
      return langCodeMap[lang] || 'en';
    }
    
    // Check if text contains only words from this language
    const tokens = cleanText.split(/\s+/);
    if (tokens.length > 0 && tokens.every(token => words.has(token))) {
      return langCodeMap[lang] || 'en';
    }
  }
  
  return null;
}

export function detectLanguage(text: string): LangCode {
  const cleanText = text.trim();
  if (!cleanText) return 'en';

  // 1. Check for CJK characters first (fast path)
  if (hasCJKChar(cleanText)) {
    // Check for Japanese-specific scripts (Hiragana/Katakana) - these are definitive
    if (/[\u3040-\u309f\u30a0-\u30ff]/.test(cleanText)) {
      return 'ja';
    }
    
    // Check for Korean - definitive
    if (/[\uac00-\ud7af]/.test(cleanText)) {
      return 'ko';
    }
    
    // For Han characters (shared between Chinese and Japanese), use ELD to distinguish
    if (/[\u4e00-\u9fff]/.test(cleanText)) {
      const eldResult = eld.detect(cleanText);
      
      // If ELD is confident it's Japanese, use that
      if (eldResult.language === 'ja' && eldResult.isReliable()) {
        return 'ja';
      }
      
      // Otherwise use Chinese variant detection
      return detectZhLangCode(cleanText);
    }
  }

  // 2. Use ELD for primary detection
  const result = eld.detect(cleanText);
  const detected = result.language;
  const isReliable = result.isReliable();

  // 3. If detection is reliable and we have a mapping, use it
  if (isReliable && detected && langCodeMap[detected]) {
    // Special handling for Chinese
    if (detected === 'zh') {
      return detectZhLangCode(cleanText);
    }
    return langCodeMap[detected];
  }

  // 4. If detection is unreliable or we don't have a mapping, try common words
  if (!isReliable) {
    const commonWordResult = detectByCommonWords(cleanText);
    if (commonWordResult) {
      return commonWordResult;
    }
  }

  // 5. Try to use ELD result even if unreliable (but only if we have a mapping)
  if (detected && langCodeMap[detected]) {
    if (detected === 'zh') {
      return detectZhLangCode(cleanText);
    }
    return langCodeMap[detected];
  }

  // 6. Final fallback: default to English
  return 'en';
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
