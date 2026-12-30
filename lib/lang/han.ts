import type { LangCode } from '../types';
import { detectZhVariant } from './zh-variant';

export type HanLang = Extract<LangCode, 'ja' | 'zh-Hans' | 'zh-Hant'>;

/** Traditional forms modern Japanese replaced, and Chinese function words: JIS encodes them, but they mark Chinese. */
const REPLACED_IN_JAPANESE =
  '亞惡壓圍爲醫壹稻飮隱營榮衞驛圓鹽艷應歐毆櫻奧穩假價畫會囘壞懷繪擴殼覺學嶽樂勸卷歡罐觀關陷顏歸氣龜僞戲犧舊據擧峽挾狹區驅勳徑惠溪經繼莖螢輕鷄藝縣儉劍圈檢權獻險顯驗嚴廣恆鑛號國濟碎齋劑雜參慘棧蠶贊殘絲齒兒辭濕實舍寫釋壽收從澁獸縱肅處敍將燒稱證乘剩壤孃條淨疊穰讓釀囑觸寢愼眞盡圖粹醉隨髓數樞聲靜齊攝竊專戰淺潛纖踐錢禪雙壯搜插爭總聰莊裝騷臟藏屬續墮體對帶滯臺瀧擇澤單擔膽團彈斷癡晝蟲鑄廳聽鎭遞鐵轉點傳黨盜燈當鬪獨讀屆貳惱腦廢拜賣麥發髮拔濱竝變邊辨辯瓣舖寶豐沒飜萬滿默餠彌藥譯豫餘與譽搖樣謠來亂覽龍兩獵壘勵禮靈齡戀爐勞樓祿灣這很們怎';

/** Kanji and hanzi, plus 〆, which Unicode doesn't count as Han. */
export const HAN = /[\p{Script=Han}〆]/gu;

function decodeHan(
  encoding: string,
  firstRow: number,
  lastRow: number,
  firstTrail: number,
): Set<string> {
  const decoder = new TextDecoder(encoding);
  const chars = new Set<string>();
  for (let lead = firstRow; lead <= lastRow; lead++) {
    for (let trail = firstTrail; trail <= 0xfe; trail++) {
      const char = decoder.decode(new Uint8Array([lead, trail]));
      if (/^\p{Script=Han}$/u.test(char)) chars.add(char);
    }
  }
  return chars;
}

let writable: Record<HanLang, Set<string>> | null = null;

/** Each language's national character set, read from the browser's own text decoders. */
function getWritable(): Record<HanLang, Set<string>> {
  if (!writable) {
    const ja = decodeHan('euc-jp', 0xb0, 0xf4, 0xa1);
    for (const char of REPLACED_IN_JAPANESE) ja.delete(char);
    writable = {
      ja,
      'zh-Hant': decodeHan('big5', 0xa4, 0xf9, 0x40),
      // Browsers decode the larger GBK under this name; its extra characters start below 0xa1.
      'zh-Hans': decodeHan('gb2312', 0xb0, 0xf7, 0xa1),
    };
    for (const char of '々〆') {
      writable.ja.add(char);
      writable['zh-Hant'].delete(char);
      writable['zh-Hans'].delete(char);
    }
  }
  return writable;
}

/** The languages that can write the most of `text`'s characters: one when they settle it, more when they don't. */
export function getHanCandidates(text: string): HanLang[] {
  const chars = text.match(HAN) ?? [];
  const sets = getWritable();
  const langs: HanLang[] = ['ja', 'zh-Hant', 'zh-Hans'];
  const foreign = langs.map((lang) => chars.filter((char) => !sets[lang].has(char)).length);
  const fewest = Math.min(...foreign);
  return langs.filter((_, i) => foreign[i] === fewest);
}

/** Picks the Chinese script from the text, then from the page around it, then from the user's languages. */
export function pickZhLangCode(
  text: string,
  surroundingText: string,
  userLangs: LangCode[],
): 'zh-Hans' | 'zh-Hant' {
  for (const source of [text, surroundingText]) {
    const { variant } = detectZhVariant(source);
    if (variant !== 'unknown') return variant === 'simplified' ? 'zh-Hans' : 'zh-Hant';
  }
  return userLangs.includes('zh-Hans') && !userLangs.includes('zh-Hant') ? 'zh-Hans' : 'zh-Hant';
}
