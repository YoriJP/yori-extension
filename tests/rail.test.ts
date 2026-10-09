import { beforeEach, describe, expect, it } from 'bun:test';
import { fakeBrowser } from '@webext-core/fake-browser';

import { themeOfBackground } from '../lib/color';
import {
  GET_RAIL_VIEW_MESSAGE,
  type RailView,
  UPDATE_RAIL_MESSAGE,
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

describe('page theme', () => {
  it('reads light and dark backgrounds', () => {
    expect(themeOfBackground('rgb(255, 255, 255)')).toBe('light');
    expect(themeOfBackground('rgb(15, 15, 15)')).toBe('dark');
    expect(themeOfBackground('rgb(33 33 33 / 0.9)')).toBe('dark');
  });

  it('looks through transparent backgrounds', () => {
    expect(themeOfBackground('rgba(0, 0, 0, 0)')).toBe(null);
    expect(themeOfBackground('rgba(0, 0, 0, 0.1)')).toBe(null);
    expect(themeOfBackground('transparent')).toBe(null);
  });
});
