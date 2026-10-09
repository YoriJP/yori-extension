import { storage } from '@wxt-dev/storage';
import { isFromExtensionPage } from './storage';

/**
 * The quick action rail's visibility and position. Kept apart from Settings because content scripts
 * may change it (hide on a site, remember where the rail was dragged), and Settings stay read-only
 * to page contexts.
 */
export interface RailPrefs {
  enabled: boolean;
  hiddenHosts: string[];
  /** Vertical center of the rail as a fraction of the viewport height. */
  top: number;
}

/** What one page needs to render the rail. */
export interface RailView {
  visible: boolean;
  top: number;
  shortcuts: RailShortcuts;
}

export interface RailShortcuts {
  summarize?: string;
  translate?: string;
}

export const defaultRailPrefs: RailPrefs = {
  enabled: true,
  hiddenHosts: [],
  top: 0.5,
};

const RAIL_KEY = 'local:rail';

export const GET_RAIL_VIEW_MESSAGE = 'get-rail-view';
export const UPDATE_RAIL_MESSAGE = 'update-rail';
export const UPDATE_RAIL_SETTINGS_MESSAGE = 'update-rail-settings';
export const RAIL_CHANGED_MESSAGE = 'rail-changed';

export type RailUpdate =
  | { action: 'hide-here' }
  | { action: 'show-here' }
  | { action: 'hide-everywhere' }
  | { action: 'move'; top: number };

/** Changes only Yori's own pages may make, since they name the site instead of being on it. */
export type RailSettingsUpdate =
  | { action: 'set-enabled'; enabled: boolean }
  | { action: 'show-on'; host: string };

const MIN_TOP = 0.05;
const MAX_TOP = 0.95;

/** Keeps the rail's center inside the viewport, the same while dragging as once saved. */
export function clampRailTop(top: number): number {
  if (!Number.isFinite(top)) return defaultRailPrefs.top;
  return Math.min(Math.max(top, MIN_TOP), MAX_TOP);
}

export async function getRailPrefs(): Promise<RailPrefs> {
  const stored = await storage.getItem<Partial<RailPrefs>>(RAIL_KEY);
  return { ...defaultRailPrefs, ...(stored ?? {}) };
}

// Updates are read-modify-write, so they all run in the background, one at a time, to keep tabs and
// the settings page from dropping each other's changes.
let pendingUpdate: Promise<unknown> = Promise.resolve();

function updateRailPrefs(change: (prefs: RailPrefs) => Partial<RailPrefs>): Promise<RailPrefs> {
  const next = pendingUpdate.then(async () => {
    const current = await getRailPrefs();
    const updated = { ...current, ...change(current) };
    await storage.setItem(RAIL_KEY, updated);
    return updated;
  });
  pendingUpdate = next.catch(() => {});
  return next;
}

export function watchRailPrefs(callback: (prefs: RailPrefs) => void): () => void {
  return storage.watch<Partial<RailPrefs>>(RAIL_KEY, (stored) => {
    callback({ ...defaultRailPrefs, ...(stored ?? {}) });
  });
}

export function isRailVisibleOn(prefs: RailPrefs, host: string): boolean {
  return prefs.enabled && !prefs.hiddenHosts.includes(host);
}

export function applyRailUpdate(
  prefs: RailPrefs,
  host: string,
  update: RailUpdate,
): Partial<RailPrefs> {
  const otherHosts = prefs.hiddenHosts.filter((hidden) => hidden !== host);
  switch (update.action) {
    case 'hide-here':
      return { hiddenHosts: [...otherHosts, host] };
    case 'show-here':
      // Showing the rail on a site is how the shortcut brings it back, so it also undoes "hide everywhere".
      return { enabled: true, hiddenHosts: otherHosts };
    case 'hide-everywhere':
      return { enabled: false };
    case 'move':
      return { top: clampRailTop(update.top) };
  }
}

function applyRailSettingsUpdate(prefs: RailPrefs, update: RailSettingsUpdate): Partial<RailPrefs> {
  switch (update.action) {
    case 'set-enabled':
      return { enabled: update.enabled };
    case 'show-on':
      return { hiddenHosts: prefs.hiddenHosts.filter((hidden) => hidden !== update.host) };
  }
}

export function changeRailSettings(update: RailSettingsUpdate): Promise<void> {
  return browser.runtime.sendMessage({ type: UPDATE_RAIL_SETTINGS_MESSAGE, update });
}

function isRailUpdate(value: unknown): value is RailUpdate {
  if (typeof value !== 'object' || value === null) return false;
  const { action, top } = value as { action?: unknown; top?: unknown };
  if (action === 'move') return typeof top === 'number';
  return action === 'hide-here' || action === 'show-here' || action === 'hide-everywhere';
}

function isRailSettingsUpdate(value: unknown): value is RailSettingsUpdate {
  if (typeof value !== 'object' || value === null) return false;
  const { action, enabled, host } = value as {
    action?: unknown;
    enabled?: unknown;
    host?: unknown;
  };
  if (action === 'set-enabled') return typeof enabled === 'boolean';
  return action === 'show-on' && typeof host === 'string';
}

/** The host a message came from. Taken from the sender, so a page can only change the rail on itself. */
function senderHost(sender: { url?: string }): string | null {
  if (!sender.url) return null;
  try {
    const { protocol, hostname } = new URL(sender.url);
    return protocol === 'http:' || protocol === 'https:' ? hostname : null;
  } catch {
    return null;
  }
}

/** Answers rail messages from pages and from Yori's settings in the background. */
export function handleRailMessage(
  message: { type?: unknown; update?: unknown },
  sender: { id?: string; url?: string },
  getShortcuts: () => Promise<RailShortcuts>,
): Promise<unknown> | undefined {
  if (message.type === UPDATE_RAIL_SETTINGS_MESSAGE) {
    if (!isFromExtensionPage(sender)) return Promise.reject(new Error('Not allowed'));
    const { update } = message;
    if (!isRailSettingsUpdate(update)) return Promise.reject(new Error('Invalid rail update'));
    return updateRailPrefs((prefs) => applyRailSettingsUpdate(prefs, update)).then(() => undefined);
  }

  if (message.type !== GET_RAIL_VIEW_MESSAGE && message.type !== UPDATE_RAIL_MESSAGE) return;

  const host = senderHost(sender);
  if (!host) return Promise.reject(new Error('The rail only runs on web pages'));

  if (message.type === GET_RAIL_VIEW_MESSAGE) {
    return Promise.all([getRailPrefs(), getShortcuts()]).then(
      ([prefs, shortcuts]): RailView => ({
        visible: isRailVisibleOn(prefs, host),
        top: prefs.top,
        shortcuts,
      }),
    );
  }

  const { update } = message;
  if (!isRailUpdate(update)) return Promise.reject(new Error('Invalid rail update'));
  return updateRailPrefs((prefs) => applyRailUpdate(prefs, host, update)).then(() => undefined);
}
