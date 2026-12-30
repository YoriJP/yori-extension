import { storage } from '@wxt-dev/storage';

// Session storage lives in memory: it survives the popup closing, not the browser closing, and
// content scripts can't read it.
const DRAFT_KEY = 'session:popupDraft';

export async function getPopupDraft(): Promise<string> {
  return (await storage.getItem<string>(DRAFT_KEY)) ?? '';
}

export async function savePopupDraft(text: string): Promise<void> {
  await (text ? storage.setItem(DRAFT_KEY, text) : storage.removeItem(DRAFT_KEY));
}
