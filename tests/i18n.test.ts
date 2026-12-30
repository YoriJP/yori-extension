import { describe, expect, it } from 'bun:test';
import { APICallError } from 'ai';
import { describeAiError } from '../lib/ai/errors';
import {
  LocalizedError,
  createTranslator,
  describeError,
  getErrorRecovery,
  getThinkingLabel,
  resolveLocale,
} from '../lib/i18n';
import { en } from '../lib/i18n/locales/en';
import { ja } from '../lib/i18n/locales/ja';
import { zhHans } from '../lib/i18n/locales/zh-Hans';
import { zhHant } from '../lib/i18n/locales/zh-Hant';
import { getLanguageOptions } from '../lib/lang';

const placeholders = (message: string) => (message.match(/\{\w+\}/g) ?? []).sort();

describe('locales', () => {
  it.each([
    ['ja', ja],
    ['zh-Hans', zhHans],
    ['zh-Hant', zhHant],
  ])('%s fills every message with the same placeholders as English', (_, messages) => {
    for (const [key, english] of Object.entries(en)) {
      const message = messages[key as keyof typeof en];
      expect(message.trim()).not.toBe('');
      expect(placeholders(message)).toEqual(placeholders(english));
    }
  });
});

describe('resolveLocale', () => {
  const withBrowserLanguage = (language: string) =>
    Object.defineProperty(globalThis.navigator, 'language', {
      value: language,
      configurable: true,
    });

  it.each([
    ['zh-TW', 'zh-Hant'],
    ['zh-Hant-HK', 'zh-Hant'],
    ['zh-MO', 'zh-Hant'],
    ['zh-CN', 'zh-Hans'],
    ['zh-SG', 'zh-Hans'],
    ['zh-Hans-CN', 'zh-Hans'],
    ['zh-Hant-CN', 'zh-Hant'],
    ['zh-Hans-TW', 'zh-Hans'],
    ['ja-JP', 'ja'],
    ['fr-FR', 'en'],
  ])('follows the browser language %s as %s', (language, locale) => {
    withBrowserLanguage(language);
    expect(resolveLocale('auto')).toBe(locale as ReturnType<typeof resolveLocale>);
  });

  it('keeps an explicit choice', () => {
    withBrowserLanguage('zh-TW');
    expect(resolveLocale('ja')).toBe('ja');
  });
});

describe('createTranslator', () => {
  it('translates and fills placeholders', () => {
    expect(createTranslator('ja')('rail.hideOn', { host: 'example.com' })).toBe(
      'example.com で隠す',
    );
    expect(createTranslator('en')('common.copy')).toBe('Copy');
  });

  it('labels known thinking levels and keeps unknown ones readable', () => {
    const t = createTranslator('zh-Hant');
    expect(getThinkingLabel('high', t)).toBe('高');
    expect(getThinkingLabel('xhigh', t)).toBe('Xhigh');
  });
});

describe('errors', () => {
  it("keeps the key of Yori's own messages so the page can translate them", () => {
    const rejected = new APICallError({
      message: 'Unauthorized',
      url: 'https://example.com',
      requestBodyValues: {},
      statusCode: 401,
    });
    expect(describeAiError(rejected).messageKey).toBe('error.invalidKey');
    expect(describeAiError(new LocalizedError('error.setupIncomplete')).messageKey).toBe(
      'error.setupIncomplete',
    );
    expect(describeAiError(new Error('Prompt too long')).messageKey).toBeUndefined();
  });

  it('shows localized errors in the interface language and others as they are', () => {
    const t = createTranslator('zh-Hans');
    expect(describeError(new LocalizedError('error.offline'), t)).toBe(zhHans['error.offline']);
    expect(describeError(new Error('Prompt too long'), t)).toBe('Prompt too long');
  });
});

describe('getLanguageOptions', () => {
  const labelOf = (locale: Parameters<typeof getLanguageOptions>[0], code: string) =>
    getLanguageOptions(locale).find((option) => option.value === code)?.label;

  it('names languages in the interface language', () => {
    expect(labelOf('en', 'ja')).toBe('Japanese (日本語)');
    expect(labelOf('zh-Hant', 'ja')).toBe('日文 (日本語)');
    expect(labelOf('zh-Hant', 'zh-Hant')).toBe('繁體中文');
  });
});

describe('getErrorRecovery', () => {
  it.each([
    ['error.invalidKey', { settings: true, retry: true }],
    ['error.rateLimited', { settings: false, retry: true }],
    ['error.extensionUpdated', { settings: false, retry: false }],
  ] as const)('offers what can fix %s', (key, recovery) => {
    expect(getErrorRecovery(new LocalizedError(key))).toEqual(recovery);
  });
});
