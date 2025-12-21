import type { ExtractedContent } from './types';
import { ContentExtractionError } from './types';
import { getSettings } from '@/lib/storage';
import type { LangCode } from '@/lib/types';

/**
 * YouTube Transcript Extractor
 *
 * Uses multiple methods to extract transcripts:
 * 1. Caption URL + POT (Proof of Origin Token) - Primary method
 * 2. DOM Scraping - Click transcript button and scrape segments
 */

// =============================================================================
// Types
// =============================================================================

interface TranscriptSegment {
  text: string;
  startMs: number;
}

interface CaptionTrack {
  baseUrl: string;
  name: { simpleText?: string };
  vssId: string;
  languageCode: string;
  kind?: string;
  isTranslatable?: boolean;
}

interface Json3Response {
  events?: Array<{
    tStartMs?: number;
    segs?: Array<{ utf8?: string }>;
  }>;
}

// =============================================================================
// Constants
// =============================================================================

// CC button selectors for POT extraction
const CC_BUTTON_SELECTORS = [
  '#movie_player > div.ytp-chrome-bottom > div.ytp-chrome-controls > div.ytp-right-controls > button.ytp-subtitles-button.ytp-button',
  '#movie_player > div.ytp-chrome-bottom > div.ytp-chrome-controls > div.ytp-right-controls > div.ytp-right-controls-left > button.ytp-subtitles-button.ytp-button',
];

// Transcript button selectors for DOM scraping fallback
const TRANSCRIPT_BUTTON_SELECTORS = [
  'button[aria-label="Show transcript"]',
  '#button[aria-label="Show transcript"]',
  'ytd-video-description-transcript-section-renderer #primary-button button',
  '#primary-button > ytd-button-renderer > yt-button-shape > button',
];

// =============================================================================
// URL Utilities
// =============================================================================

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

export function isYouTubePage(): boolean {
  return (
    window.location.hostname.includes('youtube.com') &&
    (window.location.pathname === '/watch' ||
      window.location.pathname.startsWith('/shorts/'))
  );
}

// =============================================================================
// POT (Proof of Origin Token) Extraction
// =============================================================================

/**
 * Get POT by clicking CC button and capturing from Performance API
 */
async function getPotToken(): Promise<string> {
  try {
    // Find CC button
    let ccButton: HTMLElement | null = null;
    for (const selector of CC_BUTTON_SELECTORS) {
      ccButton = document.querySelector(selector);
      if (ccButton) break;
    }

    if (!ccButton) {
      return '';
    }

    // Clear performance entries
    performance.clearResourceTimings();

    // Remember CC state to restore after
    const wasActive = ccButton.getAttribute('aria-pressed') === 'true';

    // Click CC button to trigger timedtext request
    ccButton.click();

    // Wait and poll for timedtext request in Performance API
    let pot = '';
    for (let i = 0; i <= 500; i += 50) {
      await new Promise((r) => setTimeout(r, 50));

      const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      const timedtextEntry = entries
        .filter((e) => e.name.includes('/api/timedtext?'))
        .pop();

      if (timedtextEntry) {
        try {
          const url = new URL(timedtextEntry.name);
          pot = url.searchParams.get('pot') || '';
          if (pot) break;
        } catch {
          // Invalid URL, continue polling
        }
      }
    }

    // Restore CC state if it changed
    const isNowActive = ccButton.getAttribute('aria-pressed') === 'true';
    if (wasActive !== isNowActive) {
      ccButton.click();
    }

    return pot;
  } catch {
    return '';
  }
}

// =============================================================================
// Caption Track Extraction
// =============================================================================

/**
 * Extract caption tracks from ytInitialPlayerResponse in DOM
 */
function extractCaptionTracksFromDom(): CaptionTrack[] {
  try {
    const scripts = document.querySelectorAll('script');

    for (const script of scripts) {
      const text = script.textContent || '';

      // Look for ytInitialPlayerResponse (has more complete caption data)
      if (text.includes('ytInitialPlayerResponse')) {
        const match = text.match(
          /ytInitialPlayerResponse\s*=\s*(\{.+?\});\s*(?:var|let|const|<\/script>)/s
        );
        if (match) {
          const data = JSON.parse(match[1]);
          const tracks =
            data?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
          if (tracks.length > 0) return tracks;
        }
      }
    }

    // Fallback: try to find baseUrl directly
    for (const script of scripts) {
      const text = script.textContent || '';
      if (text.includes('"baseUrl"') && text.includes('timedtext')) {
        const match = text.match(
          /"baseUrl"\s*:\s*"(https:\/\/www\.youtube\.com\/api\/timedtext[^"]+)"/
        );
        if (match) {
          const baseUrl = match[1].replace(/\\u0026/g, '&');
          return [{ baseUrl, name: { simpleText: 'Unknown' }, vssId: '', languageCode: 'en' }];
        }
      }
    }
  } catch {
    // Failed to extract caption tracks
  }

  return [];
}

/**
 * Sort caption tracks by language preference
 */
function sortCaptionTracks(tracks: CaptionTrack[], preferredLang: string): CaptionTrack[] {
  return [...tracks].sort((a, b) => {
    const scoreA = calculateTrackScore(a, preferredLang);
    const scoreB = calculateTrackScore(b, preferredLang);
    return scoreA - scoreB;
  });
}

function calculateTrackScore(track: CaptionTrack, preferredLang: string): number {
  let languageScore = 9999;

  if (track.languageCode === preferredLang) {
    languageScore = 0;
  } else if (track.languageCode.startsWith(preferredLang.split('-')[0])) {
    languageScore = 1;
  } else if (track.languageCode === 'en' || track.languageCode.startsWith('en')) {
    languageScore = 100;
  }

  const kindPenalty = track.kind === 'asr' ? 0.5 : 0;
  return languageScore + kindPenalty;
}

function langCodeToYouTube(langCode: LangCode): string {
  const mapping: Partial<Record<LangCode, string>> = {
    'zh-Hans': 'zh-Hans',
    'zh-Hant': 'zh-Hant',
  };
  return mapping[langCode] || langCode.split('-')[0];
}

// =============================================================================
// Method 1: Caption URL + POT (Primary)
// =============================================================================

async function fetchWithPot(baseUrl: string): Promise<TranscriptSegment[]> {
  const pot = await getPotToken();
  const captionUrl = pot
    ? `${baseUrl}&fmt=json3&pot=${pot}&c=WEB`
    : `${baseUrl}&fmt=json3`;

  const response = await fetch(captionUrl, { credentials: 'include' });
  if (!response.ok) {
    throw new Error(`Fetch failed: ${response.status}`);
  }

  const json: Json3Response = await response.json();

  if (!json.events || json.events.length === 0) {
    throw new Error('No events in response');
  }

  return parseJson3Events(json.events);
}

function parseJson3Events(
  events: NonNullable<Json3Response['events']>
): TranscriptSegment[] {
  const segments: TranscriptSegment[] = [];

  for (const event of events) {
    if (!event.segs) continue;

    const text = event.segs
      .map((seg) => seg.utf8 || '')
      .join('')
      .replace(/\n/g, ' ')
      .trim();

    if (text && event.tStartMs !== undefined) {
      segments.push({
        text,
        startMs: event.tStartMs,
      });
    }
  }

  return segments;
}

// =============================================================================
// Method 2: DOM Scraping Fallback
// =============================================================================

async function scrapeTranscriptFromDom(): Promise<TranscriptSegment[]> {
  // Find transcript button
  let button: HTMLElement | null = null;
  for (const selector of TRANSCRIPT_BUTTON_SELECTORS) {
    button = document.querySelector(selector);
    if (button) break;
  }

  if (!button) {
    throw new Error('Transcript button not found');
  }

  // Click to open transcript panel
  button.click();

  // Wait for transcript segments to load
  const segmentSelector = '#segments-container > ytd-transcript-segment-renderer';
  const found = await waitForElement(segmentSelector, 3000);
  if (!found) {
    throw new Error('Transcript segments not found');
  }

  await new Promise((r) => setTimeout(r, 300));

  // Scrape segments
  const segmentElements = document.querySelectorAll(segmentSelector);
  if (segmentElements.length === 0) {
    throw new Error('No transcript segments found');
  }

  const segments: TranscriptSegment[] = [];

  segmentElements.forEach((seg) => {
    const timestampEl = seg.querySelector('div.segment-timestamp');
    const textEl = seg.querySelector('yt-formatted-string');

    const timestamp = timestampEl?.textContent?.trim() || '';
    const text = textEl?.textContent?.trim() || '';

    if (timestamp && text) {
      segments.push({
        text,
        startMs: parseTimestampToMs(timestamp),
      });
    }
  });

  return segments;
}

function waitForElement(selector: string, timeout = 3000): Promise<boolean> {
  return new Promise((resolve) => {
    if (document.querySelector(selector)) {
      return resolve(true);
    }

    const observer = new MutationObserver(() => {
      if (document.querySelector(selector)) {
        observer.disconnect();
        resolve(true);
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => {
      observer.disconnect();
      resolve(false);
    }, timeout);
  });
}

function parseTimestampToMs(ts: string): number {
  const parts = ts.split(':').map(Number);
  if (parts.length === 2) return (parts[0] * 60 + parts[1]) * 1000;
  if (parts.length === 3) return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
  return 0;
}

// =============================================================================
// Utilities
// =============================================================================

function formatTimestamp(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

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

export async function extractYouTubeContent(
  videoId: string
): Promise<ExtractedContent> {
  const settings = await getSettings();
  const preferredLang = langCodeToYouTube(settings.nativeLanguage || 'en');

  const title = document.title?.replace(' - YouTube', '').trim() || 'Untitled Video';
  const channelName = getChannelName();

  // Extract caption tracks
  const tracks = extractCaptionTracksFromDom();

  if (tracks.length === 0) {
    throw new ContentExtractionError(
      'No transcript available for this video. The video may not have captions enabled.',
      'NO_TRANSCRIPT'
    );
  }

  const sortedTracks = sortCaptionTracks(tracks, preferredLang);
  const bestTrack = sortedTracks[0];

  // Try multiple methods to get transcript
  let segments: TranscriptSegment[] = [];
  const errors: string[] = [];

  // Method 1: Caption URL + POT (primary)
  try {
    segments = await fetchWithPot(bestTrack.baseUrl);
  } catch (e) {
    errors.push(`POT: ${e instanceof Error ? e.message : String(e)}`);
  }

  // Method 2: DOM scraping fallback
  if (segments.length === 0) {
    try {
      segments = await scrapeTranscriptFromDom();
    } catch (e) {
      errors.push(`DOM: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  if (segments.length === 0) {
    throw new ContentExtractionError(
      `Failed to extract transcript. Tried: ${errors.join('; ')}`,
      'NO_TRANSCRIPT'
    );
  }

  // Format output
  const transcriptText = segments
    .map((s) => `[${formatTimestamp(s.startMs)}] ${s.text}`)
    .join('\n');

  const wordCount = transcriptText.split(/\s+/).filter((w) => w.length > 0).length;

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
