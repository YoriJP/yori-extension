import { beforeEach, describe, expect, it } from 'bun:test';
import { fakeBrowser } from '@webext-core/fake-browser';

import { themeOfRgba } from '../lib/color';
import {
  GET_RAIL_VIEW_MESSAGE,
  type RailView,
  UPDATE_RAIL_MESSAGE,
  UPDATE_RAIL_SETTINGS_MESSAGE,
  getRailPrefs,
  handleRailMessage,
} from '../lib/rail';

const shortcuts = async () => ({ summarize: '⇧⌘U' });
const fromPage = (url: string) => ({ url });

function getView(url: string) {
  return handleRailMessage(
    { type: GET_RAIL_VIEW_MESSAGE },
    fromPage(url),
    shortcuts,
  ) as Promise<RailView>;
}

function update(url: string, update: unknown) {
  return handleRailMessage({ type: UPDATE_RAIL_MESSAGE, update }, fromPage(url), shortcuts);
}

beforeEach(() => {
  fakeBrowser.reset();
});

describe('quick action rail', () => {
  it('shows on every site by default', async () => {
    expect(await getView('https://example.com/article')).toEqual({
      visible: true,
      top: 0.5,
      shortcuts: { summarize: '⇧⌘U' },
    });
  });

  it('hides only on the site that asked', async () => {
    await update('https://example.com/a', { action: 'hide-here' });

    expect((await getView('https://example.com/b')).visible).toBe(false);
    expect((await getView('https://other.com/')).visible).toBe(true);
  });

  it('brings the rail back on a site even after hiding it everywhere', async () => {
    await update('https://example.com/', { action: 'hide-here' });
    await update('https://other.com/', { action: 'hide-everywhere' });
    expect((await getView('https://example.com/')).visible).toBe(false);

    await update('https://example.com/', { action: 'show-here' });

    expect((await getView('https://example.com/')).visible).toBe(true);
    expect((await getView('https://other.com/')).visible).toBe(true);
  });

  it('remembers where it was dragged, kept on screen', async () => {
    await update('https://example.com/', { action: 'move', top: 0.3 });
    expect((await getView('https://other.com/')).top).toBe(0.3);

    await update('https://example.com/', { action: 'move', top: 4 });
    expect((await getRailPrefs()).top).toBe(0.95);
  });

  it('keeps every change when tabs update at once', async () => {
    await Promise.all([
      update('https://a.com/', { action: 'hide-here' }),
      update('https://b.com/', { action: 'hide-here' }),
      update('https://c.com/', { action: 'move', top: 0.2 }),
    ]);

    expect(await getRailPrefs()).toMatchObject({ hiddenHosts: ['a.com', 'b.com'], top: 0.2 });
  });

  it('rejects senders that are not web pages and malformed updates', async () => {
    await expect(getView('chrome-extension://abc/options.html')).rejects.toThrow();
    await expect(update('https://example.com/', { action: 'delete-everything' })).rejects.toThrow();
    await expect(update('https://example.com/', { action: 'move', top: 'top' })).rejects.toThrow();
  });

  it('ignores other messages', () => {
    expect(handleRailMessage({ type: 'get-settings' }, fromPage('https://a.com/'), shortcuts)).toBe(
      undefined,
    );
  });
});

describe('rail settings', () => {
  const settingsPage = () => ({
    id: fakeBrowser.runtime.id,
    url: fakeBrowser.runtime.getURL('/options.html'),
  });
  const changeSettings = (sender: { id?: string; url?: string }, update: unknown) =>
    handleRailMessage({ type: UPDATE_RAIL_SETTINGS_MESSAGE, update }, sender, shortcuts);

  it('lets Yori settings turn the rail off and show it on a site again', async () => {
    await update('https://example.com/', { action: 'hide-here' });

    await changeSettings(settingsPage(), { action: 'show-on', host: 'example.com' });
    expect((await getView('https://example.com/')).visible).toBe(true);

    await changeSettings(settingsPage(), { action: 'set-enabled', enabled: false });
    expect((await getView('https://example.com/')).visible).toBe(false);
  });

  it('keeps a drag and a settings change made at the same time', async () => {
    await Promise.all([
      update('https://example.com/', { action: 'move', top: 0.2 }),
      changeSettings(settingsPage(), { action: 'set-enabled', enabled: false }),
    ]);

    expect(await getRailPrefs()).toMatchObject({ enabled: false, top: 0.2 });
  });

  it('refuses settings changes from web pages', async () => {
    const webPage = { id: fakeBrowser.runtime.id, url: 'https://example.com/' };
    await expect(changeSettings(webPage, { action: 'show-on', host: 'other.com' })).rejects.toThrow(
      'Not allowed',
    );
    await expect(changeSettings(settingsPage(), { action: 'set-enabled' })).rejects.toThrow();
  });
});

describe('page theme', () => {
  it('reads light and dark backgrounds', () => {
    expect(themeOfRgba([255, 255, 255, 1])).toBe('light');
    expect(themeOfRgba([15, 15, 15, 1])).toBe('dark');
    expect(themeOfRgba([33, 33, 33, 0.9])).toBe('dark');
  });

  it('looks through transparent backgrounds', () => {
    expect(themeOfRgba([0, 0, 0, 0])).toBe(null);
    expect(themeOfRgba([0, 0, 0, 0.1])).toBe(null);
  });
});
