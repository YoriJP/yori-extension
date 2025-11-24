import type { LangCode } from '../types';

export function detectLanguage(text: string): LangCode {
  const cleanText = text.trim();
  if (!cleanText) return 'en';

  let cjk = 0;
  let japanese = 0;
  let korean = 0;
  let arabic = 0;
  let cyrillic = 0;
  let thai = 0;
  let hebrew = 0;
  let greek = 0;

  for (const char of cleanText) {
    const code = char.charCodeAt(0);

    if (code >= 0x4e00 && code <= 0x9fff) {
      cjk++;
    } else if ((code >= 0x3040 && code <= 0x309f) || (code >= 0x30a0 && code <= 0x30ff)) {
      japanese++;
    } else if ((code >= 0xac00 && code <= 0xd7af) || (code >= 0x1100 && code <= 0x11ff)) {
      korean++;
    } else if (code >= 0x0600 && code <= 0x06ff) {
      arabic++;
    } else if (code >= 0x0400 && code <= 0x04ff) {
      cyrillic++;
    } else if (code >= 0x0e00 && code <= 0x0e7f) {
      thai++;
    } else if (code >= 0x0590 && code <= 0x05ff) {
      hebrew++;
    } else if (code >= 0x0370 && code <= 0x03ff) {
      greek++;
    }
  }

  const total = cleanText.length;
  const threshold = 0.3;

  if (japanese > 0) return 'ja';
  if (korean / total > threshold) return 'ko';
  if (cjk / total > threshold) return 'zh-Hans';
  if (arabic / total > threshold) return 'ar';
  if (cyrillic / total > threshold) return 'ru';
  if (thai / total > threshold) return 'th';
  if (hebrew / total > threshold) return 'he';
  if (greek / total > threshold) return 'el';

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
