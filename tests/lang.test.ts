import { describe, expect, it } from 'bun:test';
import {
  calculateTargetLang,
  detectLanguage,
  isSameLangFamily,
  isSingleWord,
} from '../lib/lang/detect';
import { getLanguageOptions, getPromptLanguage } from '../lib/lang/languages';
import { detectZhLangCode, detectZhVariant } from '../lib/lang/zh-variant';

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

    it('keeps the detected language when the user knows both', () => {
      expect(detectLanguage('漢字', ['zh-Hant', 'ja'])).toBe('zh-Hant');
      expect(detectLanguage('汉字', ['ja', 'zh-Hans'])).toBe('zh-Hans');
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
