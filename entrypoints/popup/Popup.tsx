import { InlineSettings } from '@/components/InlineSettings';
import { YoriCard } from '@/components/YoriCard';
import { useI18n, useLangAttribute, useSettings, useTheme } from '@/hooks';
import { getPopupDraft, savePopupDraft } from '@/lib/popup-draft';
import { getSettings } from '@/lib/storage';
import { type Settings, isSetUp } from '@/lib/types';
import { useCallback, useEffect, useState } from 'react';

interface OpenCard {
  id: number;
  settings: Settings;
  draft: string;
}

export function Popup() {
  const t = useI18n();
  const { settings } = useSettings();
  useTheme(settings.theme);
  useLangAttribute();

  const [card, setCard] = useState<OpenCard | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  // A card keeps the settings it opened with, so changed settings mean a new card with the same draft.
  const openCard = useCallback(async () => {
    const [current, draft] = await Promise.all([getSettings(), getPopupDraft().catch(() => '')]);
    if (!isSetUp(current)) {
      browser.runtime.openOptionsPage();
      window.close();
      return;
    }
    setCard((previous) =>
      previous && JSON.stringify(previous.settings) === JSON.stringify(current)
        ? previous
        : { id: (previous?.id ?? 0) + 1, settings: current, draft },
    );
    setShowSettings(false);
  }, []);

  useEffect(() => {
    openCard();
  }, [openCard]);

  if (!card) {
    return (
      <div className="font-sans w-[480px] h-[200px] bg-background flex items-center justify-center">
        <span className="text-muted-foreground">{t('common.loading')}</span>
      </div>
    );
  }

  return (
    <div className="font-sans w-[480px]">
      {showSettings && <InlineSettings onBack={openCard} onStart={openCard} />}
      <div hidden={showSettings}>
        <YoriCard
          key={card.id}
          settings={card.settings}
          initialText={card.draft}
          translateOnOpen={false}
          onTextChange={savePopupDraft}
          onOpenSettings={() => setShowSettings(true)}
          showCloseButton={false}
        />
      </div>
    </div>
  );
}
