import { getSettings, updateSettings, watchSettings } from '@/lib/storage';
import type { Settings } from '@/lib/types';
import { defaultSettings } from '@/lib/types';
import { useCallback, useEffect, useState } from 'react';

interface UseSettingsReturn {
  settings: Settings;
  isLoading: boolean;
  updateSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => Promise<void>;
  updateMultiple: (update: Partial<Settings>) => Promise<void>;
}

export function useSettings(): UseSettingsReturn {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    getSettings().then((s) => {
      setSettings(s);
      setIsLoading(false);
    });

    const unwatch = watchSettings((next) => {
      // Key fields reset when `apiKeys` changes, so keep the same object while the keys are the
      // same. Otherwise a model list update would clear a key that's being typed.
      setSettings((previous) =>
        JSON.stringify(next.apiKeys) === JSON.stringify(previous.apiKeys)
          ? { ...next, apiKeys: previous.apiKeys }
          : next,
      );
    });
    return () => unwatch();
  }, []);

  const updateSetting = useCallback(
    async <K extends keyof Settings>(key: K, value: Settings[K]) => {
      const updated = await updateSettings({ [key]: value });
      setSettings(updated);
    },
    [],
  );

  const updateMultiple = useCallback(async (update: Partial<Settings>) => {
    const updated = await updateSettings(update);
    setSettings(updated);
  }, []);

  return { settings, isLoading, updateSetting, updateMultiple };
}
