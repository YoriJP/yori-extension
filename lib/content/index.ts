import type { ExtractPageContentResponse } from '@/lib/types';
import { extractFromDocument } from './page-extractor';
import type { ExtractedContent } from './types';
import {
  extractVideoId,
  extractYouTubeContent,
  isYouTubePage,
  seekYouTubeVideo,
} from './youtube-extractor';

export { extractFromDocument };
export { extractYouTubeContent, extractVideoId, isYouTubePage, seekYouTubeVideo };
export { ContentExtractionError } from './types';
export type { ExtractedContent } from './types';

/**
 * Extract content from the current page.
 * Automatically detects if it's a YouTube video or a regular page.
 */
export async function extractCurrentPageContent(): Promise<ExtractedContent> {
  if (isYouTubePage()) {
    const videoId = extractVideoId(window.location.href);
    if (videoId) {
      return extractYouTubeContent(videoId);
    }
  }

  return extractFromDocument(document);
}

/**
 * Check if running in extension popup/options context (not content script)
 */
export function isExtensionContext(): boolean {
  const href = window.location.href;
  return href.startsWith('chrome-extension://') || href.startsWith('moz-extension://');
}

/**
 * Extract content from the active tab via messaging
 * Used when running from popup/options context (not in page)
 */
export async function extractFromActiveTab(): Promise<ExtractedContent> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });

  if (!tab?.id) {
    throw new Error('No active tab found');
  }

  // Check if tab URL is a special page where content scripts don't run
  const url = tab.url || '';
  if (
    url.startsWith('chrome://') ||
    url.startsWith('chrome-extension://') ||
    url.startsWith('moz-extension://') ||
    url.startsWith('about:') ||
    url.startsWith('edge://') ||
    url.startsWith('brave://') ||
    url === ''
  ) {
    throw new Error("Can't summarize this page. Try a regular webpage or YouTube video.");
  }

  try {
    const response = (await browser.tabs.sendMessage(tab.id, {
      type: 'extract-page-content',
    })) as ExtractPageContentResponse;

    if (!response?.success || !response.content) {
      throw new Error(response?.error || 'Failed to extract page content');
    }

    return response.content;
  } catch (error) {
    // Handle case where content script isn't loaded
    if (error instanceof Error && error.message.includes('Receiving end does not exist')) {
      throw new Error("Can't summarize this page. Please refresh and try again.");
    }
    throw error;
  }
}
