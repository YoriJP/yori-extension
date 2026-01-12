/**
 * Extracted content from a page or video
 */
export interface ExtractedContent {
  /** Type of content source */
  type: 'page' | 'youtube';
  /** Title of the content */
  title: string;
  /** Main text content for LLM to summarize */
  content: string;
  /** Source URL */
  url: string;
  /** Site name (e.g., "YouTube", "Medium") */
  siteName?: string;
  /** Author name if available */
  author?: string;
  /** Word count of extracted content */
  wordCount: number;
  /** YouTube-specific: video ID */
  videoId?: string;
  /** YouTube-specific: channel name */
  channelName?: string;
  /** YouTube-specific: video duration */
  duration?: string;
}

/**
 * Content extraction error
 */
export class ContentExtractionError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'NO_CONTENT'
      | 'NO_TRANSCRIPT'
      | 'VIDEO_UNAVAILABLE'
      | 'EXTRACTION_FAILED',
  ) {
    super(message);
    this.name = 'ContentExtractionError';
  }
}
