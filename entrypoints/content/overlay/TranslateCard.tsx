import { YoriCard } from '@/components/YoriCard';
import { SkeletonLines } from '@/components/ui';
import type { ReplaceSelection } from '@/lib/content/replace-selection';
import { getSettings } from '@/lib/storage';
import { type SelectionContext, type Settings, type TranslateMode, isSetUp } from '@/lib/types';
import { useEffect, useState } from 'react';

interface TranslateCardProps {
  initialText: string;
  initialContext?: SelectionContext;
  initialMode: TranslateMode;
  onTextChange?: (text: string) => void;
  onReplace?: ReplaceSelection;
  onClose: () => void;
  onOpenSettings: () => void;
}

/**
 * A card keeps the settings it opened with. Changes made elsewhere reach the next card, so they can
 * never resend or discard what's in this one.
 */
export function TranslateCard({
  onReplace,
  onClose,
  onOpenSettings,
  ...props
}: TranslateCardProps) {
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

  if (!settings) {
    return (
      <div className="px-6 pt-[22px] pb-[52px]">
        <SkeletonLines />
      </div>
    );
  }
  return (
    <YoriCard
      {...props}
      layout="page"
      settings={settings}
      onReplace={
        onReplace &&
        ((text) => {
          const isReplaced = onReplace(text);
          if (isReplaced) onClose();
          return isReplaced;
        })
      }
      onOpenSettings={onOpenSettings}
    />
  );
}
