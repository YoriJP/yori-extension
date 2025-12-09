import type { ExtractedContent } from './types';
import { ContentExtractionError } from './types';

/**
 * YouTube Transcript Extractor
 *
 * Uses YouTube's Innertube API to fetch transcripts without requiring PoToken.
 * The approach:
 * 1. Fetch fresh HTML from YouTube to get ytInitialData
 * 2. Extract transcript params and client context from ytInitialData
 * 3. POST to /youtubei/v1/get_transcript with the extracted data
 * 4. Parse the response to get transcript segments
 */

// =============================================================================
// Types
// =============================================================================

interface TranscriptSegment {
  text: string;
  startMs: number;
}

interface ClientContext {
  hl: string;
  visitorData: string;
  clientName: string;
  clientVersion: string;
}

// YouTube's ytInitialData structure (partial, only what we need)
interface YtInitialData {
  engagementPanels?: EngagementPanel[];
  videoDetails?: { title?: string };
  playerOverlays?: {
    playerOverlayRenderer?: {
      videoDetails?: {
        playerOverlayVideoDetailsRenderer?: {
          title?: { simpleText?: string };
        };
      };
    };
  };
  topbar?: {
    desktopTopbarRenderer?: {
      searchbox?: {
        fusionSearchboxRenderer?: {
          config?: {
            webSearchboxConfig?: { requestLanguage?: string };
          };
        };
      };
    };
  };
  responseContext?: {
    serviceTrackingParams?: Array<{
      params?: Array<{ key?: string; value?: string }>;
    }>;
    webResponseContextExtensionData?: {
      ytConfigData?: { visitorData?: string };
    };
  };
}

interface EngagementPanel {
  engagementPanelSectionListRenderer?: {
    content?: {
      continuationItemRenderer?: {
        continuationEndpoint?: {
          getTranscriptEndpoint?: { params?: string };
        };
      };
    };
  };
}

interface InnertubeResponse {
  actions?: Array<{
    updateEngagementPanelAction?: {
      content?: {
        transcriptRenderer?: {
          content?: {
            transcriptSearchPanelRenderer?: {
              body?: {
                transcriptSegmentListRenderer?: {
                  initialSegments?: TranscriptCue[];
                };
              };
            };
          };
        };
      };
    };
  }>;
}

interface TranscriptCue {
  transcriptSegmentRenderer?: {
    snippet?: { runs?: Array<{ text: string }> };
    startMs?: string;
  };
}

// =============================================================================
// URL Utilities
// =============================================================================

/**
 * Extract video ID from various YouTube URL formats
 */
export function extractVideoId(url: string): string | null {
  const patterns = [
    /[?&]v=([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }

  return null;
}

/**
 * Check if current page is a YouTube video page
 */
export function isYouTubePage(): boolean {
  return (
    window.location.hostname.includes('youtube.com') &&
    (window.location.pathname === '/watch' ||
      window.location.pathname.startsWith('/shorts/'))
  );
}

// =============================================================================
// HTML Parsing
// =============================================================================

/**
 * Extract JSON data from HTML using multiple regex patterns
 * Handles different formats YouTube uses to embed data
 */
function extractJsonFromHtml(html: string, key: string): YtInitialData | null {
  const regexes = [
    new RegExp(`window\\["${key}"\\]\\s*=\\s*({[\\s\\S]+?})\\s*;`),
    new RegExp(`var ${key}\\s*=\\s*({[\\s\\S]+?})\\s*;`),
    new RegExp(`${key}\\s*=\\s*({[\\s\\S]+?})\\s*;`),
  ];

  for (const regex of regexes) {
    const match = html.match(regex);
    if (match?.[1]) {
      try {
        return JSON.parse(match[1]);
      } catch {
        // Try next pattern
      }
    }
  }

  return null;
}

// =============================================================================
// Data Extraction from ytInitialData
// =============================================================================

/**
 * Fetch fresh YouTube page and extract ytInitialData
 */
async function fetchYtInitialData(videoId: string): Promise<YtInitialData> {
  const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
  console.log('[Yori] Fetching fresh page for:', videoId);

  const response = await fetch(videoUrl);
  if (!response.ok) {
    throw new ContentExtractionError(
      'Failed to fetch YouTube page.',
      'NO_TRANSCRIPT'
    );
  }

  const html = await response.text();
  const ytData = extractJsonFromHtml(html, 'ytInitialData');

  if (!ytData) {
    throw new ContentExtractionError(
      'Could not extract video data from YouTube page.',
      'NO_TRANSCRIPT'
    );
  }

  return ytData;
}

/**
 * Extract transcript params from engagement panels
 */
function extractTranscriptParams(ytData: YtInitialData): string | null {
  const panels = ytData.engagementPanels || [];

  for (const panel of panels) {
    const params = panel.engagementPanelSectionListRenderer?.content
      ?.continuationItemRenderer?.continuationEndpoint
      ?.getTranscriptEndpoint?.params;

    if (params) {
      console.log('[Yori] Found transcript params');
      return params;
    }
  }

  console.log('[Yori] No transcript params found');
  return null;
}

/**
 * Extract client context required for Innertube API calls
 */
function extractClientContext(ytData: YtInitialData): ClientContext {
  const hl =
    ytData.topbar?.desktopTopbarRenderer?.searchbox?.fusionSearchboxRenderer
      ?.config?.webSearchboxConfig?.requestLanguage || 'en';

  const visitorData =
    ytData.responseContext?.webResponseContextExtensionData?.ytConfigData
      ?.visitorData || '';

  // Extract client name/version from serviceTrackingParams
  const trackingParams =
    ytData.responseContext?.serviceTrackingParams?.[0]?.params || [];

  let clientName = 'WEB';
  let clientVersion = '2.20251205.01.00';

  for (const param of trackingParams) {
    if (param.key === 'c' && param.value) clientName = param.value;
    if (param.key === 'cver' && param.value) clientVersion = param.value;
  }

  return { hl, visitorData, clientName, clientVersion };
}

/**
 * Extract video title from ytInitialData
 */
function extractTitle(ytData: YtInitialData): string {
  return (
    ytData.videoDetails?.title ||
    ytData.playerOverlays?.playerOverlayRenderer?.videoDetails
      ?.playerOverlayVideoDetailsRenderer?.title?.simpleText ||
    'Untitled Video'
  );
}

// =============================================================================
// Innertube API
// =============================================================================

/**
 * Fetch transcript using YouTube's Innertube API
 */
async function fetchTranscript(
  params: string,
  context: ClientContext
): Promise<TranscriptSegment[]> {
  console.log('[Yori] Fetching transcript via Innertube API');

  const response = await fetch(
    'https://www.youtube.com/youtubei/v1/get_transcript?prettyPrint=false',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        context: {
          client: {
            hl: context.hl,
            visitorData: context.visitorData,
            clientName: context.clientName,
            clientVersion: context.clientVersion,
          },
          request: { useSsl: true },
        },
        params,
      }),
    }
  );

  if (!response.ok) {
    console.log('[Yori] Innertube API failed:', response.status);
    throw new ContentExtractionError(
      'Failed to fetch transcript from YouTube.',
      'NO_TRANSCRIPT'
    );
  }

  const data: InnertubeResponse = await response.json();
  return parseTranscriptResponse(data);
}

/**
 * Parse Innertube API response to extract transcript segments
 */
function parseTranscriptResponse(data: InnertubeResponse): TranscriptSegment[] {
  const initialSegments =
    data.actions?.[0]?.updateEngagementPanelAction?.content?.transcriptRenderer
      ?.content?.transcriptSearchPanelRenderer?.body?.transcriptSegmentListRenderer
      ?.initialSegments;

  if (!initialSegments) {
    console.log('[Yori] No transcript segments in response');
    return [];
  }

  const segments: TranscriptSegment[] = [];

  for (const cue of initialSegments) {
    const renderer = cue.transcriptSegmentRenderer;
    if (!renderer) continue;

    const text = renderer.snippet?.runs?.map((r) => r.text).join(' ') || '';
    const startMs = parseInt(renderer.startMs || '0', 10);

    if (text.trim()) {
      segments.push({ text: text.trim(), startMs });
    }
  }

  console.log('[Yori] Parsed segments:', segments.length);
  return segments;
}

// =============================================================================
// Utilities
// =============================================================================

/**
 * Format milliseconds to MM:SS timestamp
 */
function formatTimestamp(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * Get channel name from DOM (fallback, since ytInitialData doesn't always have it)
 */
function getChannelName(): string | undefined {
  const selectors = [
    '#channel-name a',
    'ytd-channel-name a',
    '#owner-name a',
    '.ytd-channel-name a',
    'ytd-video-owner-renderer #channel-name a',
  ];

  for (const selector of selectors) {
    const el = document.querySelector(selector);
    if (el?.textContent?.trim()) return el.textContent.trim();
  }

  return undefined;
}

// =============================================================================
// Main Export
// =============================================================================

/**
 * Extract transcript from a YouTube video
 * @param videoId - YouTube video ID (11 characters)
 * @returns Extracted content with transcript and metadata
 */
export async function extractYouTubeContent(
  videoId: string
): Promise<ExtractedContent> {
  console.log('[Yori] Extracting content for:', videoId);

  // 1. Fetch ytInitialData from fresh page
  const ytData = await fetchYtInitialData(videoId);

  // 2. Extract metadata
  const title = extractTitle(ytData);
  const channelName = getChannelName();
  console.log('[Yori] Title:', title, '| Channel:', channelName);

  // 3. Get transcript params
  const params = extractTranscriptParams(ytData);
  if (!params) {
    throw new ContentExtractionError(
      'No transcript available for this video. The video may not have captions enabled.',
      'NO_TRANSCRIPT'
    );
  }

  // 4. Fetch transcript via Innertube API
  const clientContext = extractClientContext(ytData);
  const segments = await fetchTranscript(params, clientContext);

  if (segments.length === 0) {
    throw new ContentExtractionError(
      'Failed to parse transcript data.',
      'NO_TRANSCRIPT'
    );
  }

  // 5. Format output
  const transcriptText = segments
    .map((s) => `[${formatTimestamp(s.startMs)}] ${s.text}`)
    .join('\n');

  const wordCount = transcriptText.split(/\s+/).filter((w) => w.length > 0).length;
  console.log('[Yori] Success! Words:', wordCount);

  return {
    type: 'youtube',
    title,
    content: transcriptText,
    url: window.location.href,
    siteName: 'YouTube',
    channelName,
    videoId,
    wordCount,
  };
}
