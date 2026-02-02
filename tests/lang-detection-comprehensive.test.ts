import { describe, expect, it } from 'bun:test';
import { detectLanguage } from '../lib/lang/detect';

describe('Language Detection - Comprehensive Tests', () => {
  describe('Common English Words (Problematic Cases)', () => {
    it('should detect "hello" as English, not Italian', () => {
      expect(detectLanguage('hello')).toBe('en');
    });

    it('should detect "hi" as English', () => {
      expect(detectLanguage('hi')).toBe('en');
    });

    it('should detect "thank you" as English', () => {
      expect(detectLanguage('thank you')).toBe('en');
    });

    it('should detect "how are you" as English', () => {
      expect(detectLanguage('how are you')).toBe('en');
    });

    it('should detect "good morning" as English', () => {
      expect(detectLanguage('good morning')).toBe('en');
    });

    it('should detect "please" as English', () => {
      expect(detectLanguage('please')).toBe('en');
    });

    it('should detect "sorry" as English', () => {
      expect(detectLanguage('sorry')).toBe('en');
    });

    it('should detect "yes" as English', () => {
      expect(detectLanguage('yes')).toBe('en');
    });

    it('should detect "no" as English', () => {
      expect(detectLanguage('no')).toBe('en');
    });

    it('should detect "goodbye" as English', () => {
      expect(detectLanguage('goodbye')).toBe('en');
    });
  });

  describe('Japanese Text', () => {
    it('should detect Japanese hiragana', () => {
      expect(detectLanguage('こんにちは')).toBe('ja');
    });

    it('should detect Japanese katakana', () => {
      expect(detectLanguage('コンニチハ')).toBe('ja');
    });

    it('should detect Japanese kanji', () => {
      expect(detectLanguage('日本語')).toBe('ja');
    });

    it('should detect mixed Japanese script', () => {
      expect(detectLanguage('こんにちは世界')).toBe('ja');
    });

    it('should detect Japanese sentence', () => {
      expect(detectLanguage('今日はいい天気ですね')).toBe('ja');
    });
  });

  describe('Chinese Text', () => {
    it('should detect simplified Chinese', () => {
      // Use simplified-only characters: "中国" (China)
      const result = detectLanguage('中国');
      expect(result).toBe('zh-Hans');
    });

    it('should detect traditional Chinese', () => {
      // Use traditional-only characters: "中國" (China in traditional)
      const result = detectLanguage('中國');
      expect(result).toBe('zh-Hant');
    });

    it('should detect Chinese characters', () => {
      const result = detectLanguage('汉字');
      expect(result === 'zh-Hans' || result === 'zh-Hant').toBe(true);
    });
  });

  describe('Other Languages', () => {
    it('should detect French "bonjour"', () => {
      expect(detectLanguage('bonjour')).toBe('fr');
    });

    it('should detect Spanish "hola"', () => {
      expect(detectLanguage('hola')).toBe('es');
    });

    it('should detect Italian "ciao"', () => {
      expect(detectLanguage('ciao')).toBe('it');
    });

    it('should detect German "guten tag"', () => {
      expect(detectLanguage('guten tag')).toBe('de');
    });

    it('should detect Korean text', () => {
      expect(detectLanguage('안녕하세요')).toBe('ko');
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty text', () => {
      expect(detectLanguage('')).toBe('en');
    });

    it('should handle whitespace-only text', () => {
      expect(detectLanguage('   ')).toBe('en');
    });

    it('should handle very short single words', () => {
      const result = detectLanguage('a');
      expect(result).toBeTruthy();
    });

    it('should handle numbers', () => {
      const result = detectLanguage('123');
      expect(result).toBeTruthy();
    });

    it('should handle mixed language text', () => {
      // Mixed text should detect one of them
      const result = detectLanguage('hello こんにちは');
      expect(result === 'en' || result === 'ja').toBe(true);
    });

    it('should handle single English word', () => {
      expect(detectLanguage('the')).toBe('en');
    });

    it('should handle single character', () => {
      expect(detectLanguage('a')).toBe('en');
    });

    it('should handle special characters only', () => {
      const result = detectLanguage('!!!');
      expect(result).toBeTruthy();
    });
  });

  describe('English Sentences', () => {
    it('should detect English sentence', () => {
      expect(detectLanguage('This is a test sentence')).toBe('en');
    });

    it('should detect English question', () => {
      expect(detectLanguage('What time is it?')).toBe('en');
    });

    it('should detect longer English text', () => {
      expect(detectLanguage('The quick brown fox jumps over the lazy dog')).toBe('en');
    });
  });

  describe('Ambiguous Cases', () => {
    it('should handle "no" correctly (exists in multiple languages)', () => {
      // "no" exists in English, Spanish, Italian, etc. - default to English
      expect(detectLanguage('no')).toBe('en');
    });

    it('should handle "el" correctly (Spanish "the", but also English)', () => {
      // Should likely detect as English in absence of context
      const result = detectLanguage('el');
      expect(result === 'en' || result === 'es').toBe(true);
    });
  });
});
