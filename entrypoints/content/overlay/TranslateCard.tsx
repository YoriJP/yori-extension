import { YoriCard } from '@/components/YoriCard';
import { getSettings } from '@/lib/storage';
import { type SelectionContext, type Settings, type TranslateMode, isSetUp } from '@/lib/types';
import { useEffect, useState } from 'react';

interface TranslateCardProps {
  initialText: string;
  initialContext?: SelectionContext;
  initialMode: TranslateMode;
  onClose: () => void;
  onOpenSettings: () => void;
}

/**
 * A card keeps the settings it opened with. Changes made elsewhere reach the next card, so they can
 * never resend or discard what's in this one.
 */
export function TranslateCard({ onClose, onOpenSettings, ...props }: TranslateCardProps) {
  const [settings, setSettings] = useState<Settings | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: settings are read once, on opening.
  useEffect(() => {
    let isClosed = false;
    getSettings().then((current) => {
      if (isClosed) return;
      if (isSetUp(current)) {
        setSettings(current);
        return;
      }
      onOpenSettings();
      onClose();
    });
    return () => {
      isClosed = true;
    };
  }, []);

  if (!settings) return null;
  return (
    <YoriCard
      {...props}
      settings={settings}
      onClose={onClose}
      onOpenSettings={onOpenSettings}
      showCloseButton={false}
      showSettingsIcon={false}
    />
  );
}
