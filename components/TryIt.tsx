import { useI18n, useShortcuts } from '@/hooks';
import { createTranslator, localeNames } from '@/lib/i18n';
import type { InterfaceLocale, Settings } from '@/lib/types';
import { useState } from 'react';
import { YoriCard } from './YoriCard';
import { Button } from './ui';

interface TryItProps {
  settings: Settings;
  onDone: () => void;
}

/** A sentence in the language being learned, or in the interface language when we have none. */
function getSample({ learningLanguage, interfaceLocale }: Settings): string {
  const hasSample = learningLanguage && learningLanguage in localeNames;
  return createTranslator(hasSample ? (learningLanguage as InterfaceLocale) : interfaceLocale)(
    'onboarding.sample',
  );
}

/** The last step of setup: a first translation, in the same card pages show. */
export function TryIt({ settings, onDone }: TryItProps) {
  const t = useI18n();
  const shortcuts = useShortcuts().filter(({ shortcut }) => shortcut);
  const [isOpen, setIsOpen] = useState(false);
  const sample = getSample(settings);

  return (
    <div className="mx-auto w-full max-w-md">
      <h1 className="text-2xl font-semibold tracking-tight">{t('onboarding.tryTitle')}</h1>
      <p className="mt-1.5 text-pretty text-muted-foreground">{t('onboarding.tryDescription')}</p>

      <p className="mt-7 text-lg leading-relaxed">
        <span className="rounded-sm bg-mark box-decoration-clone px-0.5 py-1">{sample}</span>
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={t('common.translate')}
          title={t('common.translate')}
          className="ml-2 inline-block rounded-md align-middle focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-safe:transition-transform motion-safe:hover:scale-110"
        >
          <img src="/icon/96.png" alt="" className="size-6" />
        </button>
      </p>

      {isOpen && (
        <div className="card-shadow animate-rise mt-3 overflow-hidden rounded-[22px]">
          <YoriCard
            layout="page"
            settings={{ ...settings, autoTranslate: true }}
            initialText={sample}
            onOpenSettings={onDone}
          />
        </div>
      )}

      {shortcuts.length > 0 && (
        <dl className="mt-8 divide-y divide-border border-y border-border text-sm">
          {shortcuts.map(({ name, label, shortcut }) => (
            <div key={name} className="flex items-center justify-between py-2.5">
              <dt>{label}</dt>
              <dd>
                <kbd className="font-sans text-muted-foreground">{shortcut}</kbd>
              </dd>
            </div>
          ))}
        </dl>
      )}

      <p className="mt-4 text-[13px] text-pretty text-muted-foreground">
        {t('onboarding.refreshNote')}
      </p>
      <Button variant="action" size="lg" onClick={onDone} className="mt-6 rounded-full text-sm">
        {t('onboarding.done')}
      </Button>
    </div>
  );
}
