import { type InterfaceLocale, type Locale, detectSystemLanguage } from '../types';
import { en } from './locales/en';
import { ja } from './locales/ja';
import { zhHans } from './locales/zh-Hans';
import { zhHant } from './locales/zh-Hant';
import type { MessageKey, Messages } from './types';

export type { MessageKey } from './types';

export const LOCALE_CHANGED_MESSAGE = 'locale-changed';

const catalogs: Record<Locale, Messages> = { en, 'zh-Hant': zhHant, 'zh-Hans': zhHans, ja };

/** Labels stay in their own language so users can find theirs whatever the current locale. */
export const localeNames: Record<Locale, string> = {
  en: 'English',
  'zh-Hant': '繁體中文',
  'zh-Hans': '简体中文',
  ja: '日本語',
};

export function resolveLocale(setting: InterfaceLocale): Locale {
  if (setting !== 'auto') return setting;
  const browserLanguage = detectSystemLanguage();
  return browserLanguage in catalogs ? (browserLanguage as Locale) : 'en';
}

export type Translate = (key: MessageKey, params?: Record<string, string>) => string;

export function createTranslator(setting: InterfaceLocale): Translate {
  const messages = catalogs[resolveLocale(setting)];
  return (key, params) =>
    messages[key].replace(/\{(\w+)\}/g, (match, name: string) => params?.[name] ?? match);
}

/** An error whose message is one of Yori's own, so the UI can show it in the interface language. */
export class LocalizedError extends Error {
  constructor(readonly messageKey: MessageKey) {
    super(en[messageKey]);
    this.name = 'LocalizedError';
  }
}

export function isMessageKey(value: unknown): value is MessageKey {
  return typeof value === 'string' && value in en;
}

/** Thinking levels come from the model config; fall back to the raw level for any without a label. */
export function getThinkingLabel(level: string, t: Translate): string {
  const key = `thinking.${level}`;
  return isMessageKey(key) ? t(key) : level.charAt(0).toUpperCase() + level.slice(1);
}

export function describeError(err: unknown, t: Translate): string {
  if (err instanceof LocalizedError) return t(err.messageKey);
  return err instanceof Error ? err.message : String(err);
}

const FIXED_IN_SETTINGS: ReadonlySet<MessageKey> = new Set<MessageKey>([
  'error.invalidKey',
  'error.modelNotFound',
  'error.setupIncomplete',
  'error.badResponse',
]);

const RETRY_IS_POINTLESS: ReadonlySet<MessageKey> = new Set<MessageKey>([
  'error.extensionUpdated',
  'error.cannotSummarizePage',
  'error.refreshToSummarize',
]);

/** Which buttons can help the user past an error. */
export function getErrorRecovery(err: unknown): { settings: boolean; retry: boolean } {
  if (!(err instanceof LocalizedError)) return { settings: false, retry: true };
  return {
    settings: FIXED_IN_SETTINGS.has(err.messageKey),
    retry: !RETRY_IS_POINTLESS.has(err.messageKey),
  };
}
