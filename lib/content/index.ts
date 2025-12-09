export { extractFromDocument } from './page-extractor';
export {
  extractYouTubeContent,
  extractVideoId,
  isYouTubePage,
} from './youtube-extractor';
export { ContentExtractionError } from './types';
export type { ExtractedContent } from './types';

import { extractFromDocument } from './page-extractor';
import { extractYouTubeContent, extractVideoId, isYouTubePage } from './youtube-extractor';
import type { ExtractedContent } from './types';

/**
 * Extract content from the current page
 * Automatically detects if it's a YouTube video or regular page
 */
export async function extractCurrentPageContent(): Promise<ExtractedContent> {
  // Check if we're on YouTube
  if (isYouTubePage()) {
    const videoId = extractVideoId(window.location.href);
    if (videoId) {
      // Innertube API returns the default transcript from engagement panel
      return extractYouTubeContent(videoId);
    }
  }

  // Fall back to regular page extraction
  return extractFromDocument(document);
}
