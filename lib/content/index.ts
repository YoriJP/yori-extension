import { extractFromDocument } from './page-extractor';
import { extractYouTubeContent, extractVideoId, isYouTubePage } from './youtube-extractor';
import type { ExtractedContent } from './types';

export { extractFromDocument };
export { extractYouTubeContent, extractVideoId, isYouTubePage };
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
