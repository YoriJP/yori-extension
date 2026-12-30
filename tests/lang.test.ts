import { describe, expect, it } from 'bun:test';
import { getSentenceAround } from '../lib/content/selection-context';
import {
  calculateTargetLang,
  detectLanguage,
  detectSource,
  isSameLangFamily,
  isSingleWord,
  toLangCode,
} from '../lib/lang/detect';
import { getLanguageOptions, getPromptLanguage } from '../lib/lang/languages';
import { detectZhLangCode, detectZhVariant } from '../lib/lang/zh-variant';
import type { LangCode } from '../lib/types';

describe('detectLanguage', () => {
  it('detects English text', () => {
    expect(detectLanguage('Hello world')).toBe('en');
  });

  it('detects Japanese text', () => {
    expect(detectLanguage('こんにちは')).toBe('ja');
  });

  it('distinguishes Chinese variants', () => {
    expect(detectLanguage('汉字')).toBe('zh-Hans');
    expect(detectLanguage('漢字')).toBe('zh-Hant');
  });

  describe('kanji-only text', () => {
    const kanjiWords = ['魅力', '勉強', '電車'];

    it('reads as Japanese for a Japanese learner or speaker without Chinese', () => {
      for (const word of kanjiWords) {
        expect(detectLanguage(word, ['en', 'ja'])).toBe('ja');
        expect(detectLanguage(word, ['ja', 'en'])).toBe('ja');
      }
    });

    it('reads as Chinese for a Chinese speaker or learner without Japanese', () => {
      expect(detectLanguage('漢字', ['zh-Hant', 'en'])).toBe('zh-Hant');
      expect(detectLanguage('汉字', ['zh-Hans', 'en'])).toBe('zh-Hans');
      expect(detectLanguage('電車', ['zh-Hant', 'en'])).toBe('zh-Hant');
      expect(detectLanguage('电车', ['en', 'zh-Hans'])).toBe('zh-Hans');
    });

    it('reads as the language being learned when the user knows both', () => {
      expect(detectLanguage('大丈夫', ['zh-Hant', 'ja'])).toBe('ja');
      expect(detectLanguage('大丈夫', ['ja', 'zh-Hant'])).toBe('zh-Hant');
    });

    it('goes by characters only one language uses, whoever is reading', () => {
      for (const userLangs of [
        ['zh-Hant', 'ja'],
        ['en', 'ja'],
        ['en', 'fr'],
      ] as LangCode[][]) {
        expect(detectLanguage('汉字', userLangs)).toBe('zh-Hans');
        expect(detectLanguage('我們', userLangs)).toBe('zh-Hant');
        expect(detectLanguage('图书馆', userLangs)).toBe('zh-Hans');
      }
      expect(detectLanguage('気分', ['zh-Hant', 'en'])).toBe('ja');
      expect(detectLanguage('映画', ['zh-Hant', 'en'])).toBe('ja');
    });

    it('reads Chinese sentences as Chinese for a Japanese learner', () => {
      expect(detectLanguage('我们今天去学校学习中文。', ['en', 'ja'])).toBe('zh-Hans');
      expect(detectLanguage('這個週末我們要去看電影嗎？', ['en', 'ja'])).toBe('zh-Hant');
    });

    it('stays Chinese for users without Japanese', () => {
      expect(detectLanguage('漢字', ['en', 'fr'])).toBe('zh-Hant');
    });
  });

  it('keeps text with kana or hangul in its own language', () => {
    expect(detectLanguage('何気ない', ['zh-Hant', 'en'])).toBe('ja');
    expect(detectLanguage('안녕하세요', ['en', 'ja'])).toBe('ko');
  });
});

describe('detectLanguage on short Latin text', () => {
  it('reads common English words as English', () => {
    for (const word of ['hello', 'menu', 'table', 'computer']) {
      expect(detectLanguage(word, ['zh-Hant', 'en'])).toBe('en');
      expect(detectLanguage(word, ['en', 'ja'])).toBe('en');
    }
  });

  it('still tells other languages apart in a sentence', () => {
    const userLangs: LangCode[] = ['zh-Hant', 'en'];
    expect(detectLanguage('Je ne sais pas où se trouve la gare.', userLangs)).toBe('fr');
    expect(detectLanguage('Ich habe gestern ein neues Buch gekauft.', userLangs)).toBe('de');
  });

  it('ignores links', () => {
    expect(detectLanguage('https://github.com', ['en', 'ja'])).toBe('en');
    expect(detectLanguage('予約はこちら https://example.com/en/booking/table', ['en', 'ja'])).toBe(
      'ja',
    );
  });
});

describe('detectSource with the page around the selection', () => {
  const japanesePage = { surroundingText: '彼は毎日図書館で勉強をしているそうです。' };
  const chinesePage = { surroundingText: '他說這件事情有點勉強，所以我們決定下次再討論。' };

  it('reads kanji-only words in the language of the page', () => {
    expect(detectSource('勉強', ['zh-Hant', 'en'], japanesePage).lang).toBe('ja');
    expect(detectSource('勉強', ['en', 'ja'], chinesePage).lang).toBe('zh-Hant');
  });

  it('lets the text overrule the page', () => {
    expect(detectSource('気持ち', ['zh-Hant', 'en'], chinesePage)).toEqual({
      lang: 'ja',
      isAmbiguous: false,
    });
    expect(detectSource('我們', ['en', 'ja'], japanesePage)).toEqual({
      lang: 'zh-Hant',
      isAmbiguous: false,
    });
  });

  it('trusts visible text over the declared language', () => {
    const context = { ...chinesePage, pageLang: 'ja' };
    expect(detectSource('勉強', ['en', 'ja'], context).lang).toBe('zh-Hant');
    expect(detectSource('勉強', ['zh-Hant', 'en'], { pageLang: 'ja' }).lang).toBe('ja');
  });

  it('knows Japanese-only kanji, whichever Chinese the user reads', () => {
    for (const userLangs of [
      ['zh-Hans', 'en'],
      ['zh-Hant', 'en'],
      ['en', 'ja'],
    ] as LangCode[][]) {
      for (const word of ['駅前', '薬局', '継続', '込', '〆切']) {
        expect(detectSource(word, userLangs)).toEqual({ lang: 'ja', isAmbiguous: false });
      }
    }
  });

  it('never settles a stray word on a language the user would not expect', () => {
    for (const word of ['cat', 'run', 'tea', 'see', 'merci', 'danke', 'hola', 'gracias']) {
      const { lang, isAmbiguous } = detectSource(word, ['en', 'ja']);
      expect(lang === 'en' || isAmbiguous).toBe(true);
    }
    expect(detectSource('cat', ['en', 'ja']).lang).toBe('en');
    expect(detectSource('merci', ['en', 'ja']).isAmbiguous).toBe(true);
  });

  it('reports a guess as ambiguous, and clear text as not', () => {
    expect(detectSource('勉強', ['en', 'ja'], chinesePage).isAmbiguous).toBe(true);
    expect(detectSource('bonjour', ['zh-Hant', 'en']).isAmbiguous).toBe(true);
    expect(detectSource('何気ない', ['zh-Hant', 'en']).isAmbiguous).toBe(false);
    expect(
      detectSource('I will be late for the meeting tomorrow', ['zh-Hant', 'en']).isAmbiguous,
    ).toBe(false);
  });
});

describe('getSentenceAround', () => {
  const around = (text: string, selected: string) => {
    const start = text.indexOf(selected);
    return getSentenceAround(text, start, start + selected.length);
  };

  it('returns only the sentence holding the selection', () => {
    expect(around('我的電話是秘密。日文的勉強是學習。明天見。', '勉強')).toBe('日文的勉強是學習。');
    expect(around('First one. The second\none here. Third.', 'second')).toBe(
      'The second one here.',
    );
  });

  it('leaves out the sentence before a selection that starts with a space', () => {
    const text = 'My password is secret123. 勉強 is Japanese. Bye.';
    expect(around(text, ' 勉強')).toBe('勉強 is Japanese.');
  });

  it('returns nothing for a caret', () => {
    expect(getSentenceAround('One. My secret. Three.', 8, 8)).toBe('');
  });

  it('returns nothing when the selection is the whole sentence', () => {
    expect(around('今天天氣很好。', '今天天氣很好。')).toBe('');
  });

  it('caps text without sentence breaks', () => {
    const text = `${'a '.repeat(1000)}勉強${' b'.repeat(1000)}`;
    expect(around(text, '勉強').length).toBeLessThanOrEqual(300);
    expect(around(text, '勉強')).toContain('勉強');
  });
});

describe('toLangCode', () => {
  it('reads tags as pages and AI models write them', () => {
    expect(toLangCode('en-US')).toBe('en');
    expect(toLangCode('zh_TW')).toBe('zh-Hant');
    expect(toLangCode('zh-CN')).toBe('zh-Hans');
    expect(toLangCode('zh-Hant-CN')).toBe('zh-Hant');
    expect(toLangCode('zh', ['zh-Hans', 'ja'])).toBe('zh-Hans');
    expect(toLangCode('Japanese')).toBeNull();
  });
});

describe('isSingleWord', () => {
  it('treats short single tokens as words', () => {
    expect(isSingleWord('hello')).toBe(true);
  });

  it('rejects whitespace-delimited phrases', () => {
    expect(isSingleWord('two words')).toBe(false);
  });

  it('rejects overly long tokens', () => {
    const longWord = 'a'.repeat(31);
    expect(isSingleWord(longWord)).toBe(false);
  });

  it('limits CJK word length', () => {
    expect(isSingleWord('日本語')).toBe(true);
    expect(isSingleWord('你好世界啊')).toBe(false);
  });

  it('ignores surrounding punctuation', () => {
    expect(isSingleWord('hello!')).toBe(true);
    expect(isSingleWord('「猫」')).toBe(true);
  });

  it('rejects CJK sentences containing punctuation or digits', () => {
    expect(isSingleWord('今日は良い天気ですね。')).toBe(false);
    expect(isSingleWord('你好，世界！')).toBe(false);
    expect(isSingleWord('東京2025')).toBe(false);
  });
});

describe('Chinese variant helpers', () => {
  it('detects simplified vs traditional variants', () => {
    expect(detectZhVariant('汉字').variant).toBe('simplified');
    expect(detectZhVariant('漢字').variant).toBe('traditional');
  });

  it('maps variants to lang codes', () => {
    expect(detectZhLangCode('汉字')).toBe('zh-Hans');
    expect(detectZhLangCode('漢字')).toBe('zh-Hant');
  });
});

describe('target language calculation', () => {
  it('prefers native when source matches learning language family', () => {
    expect(calculateTargetLang('ja', 'en', 'ja')).toBe('en');
  });

  it('prefers learning when source matches native language family', () => {
    expect(calculateTargetLang('en', 'en', 'ja')).toBe('ja');
  });

  it('defaults to native when source is unrelated', () => {
    expect(calculateTargetLang('fr', 'en', 'ja')).toBe('en');
  });

  it('treats Chinese variants as same family', () => {
    expect(isSameLangFamily('zh-Hans', 'zh-Hant')).toBe(true);
  });
});

describe('language labels', () => {
  it('includes English option', () => {
    const options = getLanguageOptions();
    expect(options.some((opt) => opt.value === 'en')).toBe(true);
  });

  it('formats prompt language for variants', () => {
    const label = getPromptLanguage('zh-Hans');
    expect(label).toContain('Chinese');
    expect(label).toContain('简体中文');
  });
});
