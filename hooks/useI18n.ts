import {
  LOCALE_CHANGED_MESSAGE,
  type Translate,
  createTranslator,
  resolveLocale,
} from '@/lib/i18n';
import { getSettings, watchSettings } from '@/lib/storage';
import { type InterfaceLocale, type Locale, type Settings, defaultSettings } from '@/lib/types';
import { useLayoutEffect, useMemo, useSyncExternalStore } from 'react';

// One store per context, so a card full of translated buttons reads settings once.
let locale: InterfaceLocale = defaultSettings.interfaceLocale;
let pendingRead: Promise<void> | null = null;
let unwatch: (() => void) | null = null;
const listeners = new Set<() => void>();

function update(settings: Settings) {
  if (settings.interfaceLocale === locale) return;
  locale = settings.interfaceLocale;
  for (const listener of listeners) listener();
}

function refresh() {
  pendingRead ??= getSettings()
    .then(update, () => {})
    .finally(() => {
      pendingRead = null;
    });
}

// Page contexts can't watch settings, so the background announces locale changes to them.
function handleMessage(message: unknown) {
  if ((message as { type?: unknown } | null)?.type === LOCALE_CHANGED_MESSAGE) refresh();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Also re-read whenever new UI mounts, like a card opening, in case an announcement was missed.
  refresh();
  if (!unwatch) {
    const unwatchSettings = watchSettings(update);
    browser.runtime.onMessage.addListener(handleMessage);
    unwatch = () => {
      unwatchSettings();
      browser.runtime.onMessage.removeListener(handleMessage);
    };
  }

  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    unwatch?.();
    unwatch = null;
  };
}

export function useI18n(): Translate {
  const setting = useSyncExternalStore(subscribe, () => locale);
  return useMemo(() => createTranslator(setting), [setting]);
}

export function useLocale(): Locale {
  return resolveLocale(useSyncExternalStore(subscribe, () => locale));
}

/** Marks `target` (the document root by default) with the interface language, so CJK text uses the right glyphs. */
export function useLangAttribute(target?: HTMLElement | null) {
  const lang = useLocale();
  useLayoutEffect(() => {
    (target ?? document.documentElement).lang = lang;
  }, [lang, target]);
}
