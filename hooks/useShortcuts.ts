import type { MessageKey } from '@/lib/i18n';
import { useEffect, useState } from 'react';
import { useI18n } from './useI18n';

export interface Shortcut {
  name: string;
  label: string;
  shortcut?: string;
}

const SHORTCUT_ORDER = ['translate-selection', 'polish-selection', 'summarize-page', 'toggle-rail'];

const SHORTCUT_LABELS: Record<string, MessageKey> = {
  'translate-selection': 'command.translateSelection',
  'polish-selection': 'command.polishSelection',
  'summarize-page': 'command.summarizePage',
  'toggle-rail': 'command.toggleRail',
};

function shortcutOrder(name = ''): number {
  const index = SHORTCUT_ORDER.indexOf(name);
  return index === -1 ? SHORTCUT_ORDER.length : index;
}

export function useShortcuts(): Shortcut[] {
  const t = useI18n();
  const [commands, setCommands] = useState<Browser.commands.Command[]>([]);

  useEffect(() => {
    const load = () => {
      browser.commands.getAll().then(setCommands);
    };

    load();
    // Shortcuts are changed on the browser's own page, so pick up changes when the user comes back.
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, []);

  return (
    commands
      // Names starting with "_" are the browser's own, like opening the popup.
      .filter(({ name }) => name && !name.startsWith('_'))
      .sort((a, b) => shortcutOrder(a.name) - shortcutOrder(b.name))
      .map(({ name = '', description, shortcut }) => ({
        name,
        label: name in SHORTCUT_LABELS ? t(SHORTCUT_LABELS[name]) : description || name,
        shortcut: shortcut || undefined,
      }))
  );
}
