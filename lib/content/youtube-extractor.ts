import type { ExtractedContent } from './types';
import { ContentExtractionError } from './types';

/**
 * YouTube Transcript Extractor
 *
 * Uses multiple methods to extract transcripts (matching reference implementation):
 * 1. Caption URL + POT (Proof of Origin Token) - Primary method
 * 2. DOM Scraping - Click transcript button and scrape segments
 * 3. YouTube Internal API (get_transcript) - Reliable fallback
 * 4. Direct Caption Fetch - Last resort
 */

interface TranscriptSegment {
  text: string;
  startMs: number;
}

// POT token cache (matches reference)
const potTokenCache = new Map<string, string>();

// CC button selectors for POT extraction
const CC_BUTTON_SELECTOR_1 = '#movie_player > div.ytp-chrome-bottom > div.ytp-chrome-controls > div.ytp-right-controls > button.ytp-subtitles-button.ytp-button';
const CC_BUTTON_SELECTOR_2 = '#movie_player > div.ytp-chrome-bottom > div.ytp-chrome-controls > div.ytp-right-controls > div.ytp-right-controls-left > button.ytp-subtitles-button.ytp-button';

// Transcript button selectors for DOM scraping
const TRANSCRIPT_BUTTON_SELECTORS = [
  'button[aria-label="Show transcript"]',
  '#button[aria-label="Show transcript"]',
  'ytd-video-description-transcript-section-renderer #primary-button button',
  '#primary-button > ytd-button-renderer > yt-button-shape > button',
];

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

/**
 * Extract caption base URL from DOM script tags (matches reference exactly)
 */
function getCaptionBaseUrl(): string | null {
  try {
    const scripts = document.querySelectorAll('script');
    for (const script of scripts) {
      const text = script.textContent || '';
      if (text.includes('ytInitialPlayerResponse')) {
        // Use exact regex from reference with 's' flag
        const match = text.match(/ytInitialPlayerResponse\s*=\s*(\{.+?\});\s*(?:var|let|const|<\/script>)/s);
        if (match) {
          const data = JSON.parse(match[1]);
          const tracks = data?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
          if (tracks?.[0]?.baseUrl) return tracks[0].baseUrl;
        }
      }
    }

    // Fallback: try to find captionTracks directly (from reference)
    for (const script of scripts) {
      const text = script.textContent || '';
      if (text.includes('"baseUrl"') && text.includes('timedtext')) {
        const match = text.match(/"baseUrl"\s*:\s*"(https:\/\/www\.youtube\.com\/api\/timedtext[^"]+)"/);
        if (match) {
          return match[1].replace(/\\u0026/g, '&');
        }
      }
    }
  } catch (e) {
    console.warn('[Yori] getCaptionBaseUrl error:', e);
  }
  return null;
}

/**
 * Extract JSON from HTML string (matches reference)
 */
function extractJsonFromHtml(html: string, key: string): any {
  const regexes = [
    new RegExp(`window\\["${key}"\\]\\s*=\\s*({[\\s\\S]+?})\\s*;`),
    new RegExp(`var ${key}\\s*=\\s*({[\\s\\S]+?})\\s*;`),
    new RegExp(`${key}\\s*=\\s*({[\\s\\S]+?})\\s*;`),
  ];

  for (const regex of regexes) {
    const match = html.match(regex);
    if (match && match[1]) {
      try {
        return JSON.parse(match[1]);
      } catch (err) {
        console.warn(`[Yori] Failed to parse ${key}:`, err);
      }
    }
  }
  return null;
}

/**
 * Setup POT listener and trigger capture (matches reference flow)
 */
function setupPotListener(videoId: string): void {
  const cacheKey = `yt-caption-potoken-${videoId}`;
  try {
    const ccButton = document.querySelector(CC_BUTTON_SELECTOR_1) || document.querySelector(CC_BUTTON_SELECTOR_2);
    if (!ccButton) return;

    (ccButton as HTMLElement).addEventListener('click', async () => {
      performance.clearResourceTimings();
      let pot: string | null = null;
      
      // Poll for 500ms (10 attempts x 50ms)
      for (let i = 0; i <= 500; i += 50) {
        await new Promise(r => setTimeout(r, 50));
        const entry = performance.getEntriesByType('resource')
          .filter(e => e.name.includes('/api/timedtext?')).pop();
        if (entry) {
          pot = new URL(entry.name).searchParams.get('pot');
          if (pot) break;
        }
      }
      if (pot) potTokenCache.set(cacheKey, pot);
    }, { once: true });

    // Click twice to trigger and restore CC state (matches reference)
    (ccButton as HTMLElement).click();
    (ccButton as HTMLElement).click();
  } catch {
    return;
  }
}

/**
 * Get POT from cache with fallback (matches reference)
 */
function getPotFromCache(videoId: string): string {
  try {
    const cacheKey = `yt-caption-potoken-${videoId}`;
    const cached = potTokenCache.get(cacheKey);
    if (cached) return cached;

    // Fallback: click CC button twice again
    const ccButton = document.querySelector(CC_BUTTON_SELECTOR_1) || document.querySelector(CC_BUTTON_SELECTOR_2);
    if (!ccButton) return '';
    (ccButton as HTMLElement).click();
    (ccButton as HTMLElement).click();

    return potTokenCache.get(cacheKey) || '';
  } catch {
    return '';
  }
}

/**
 * Main POT function (matches reference exactly)
 */
async function getPotToken(videoId: string): Promise<string> {
  try {
    setupPotListener(videoId);
    await new Promise(r => setTimeout(r, 350));
    return getPotFromCache(videoId);
  } catch {
    return '';
  }
}

/**
 * Wait for element to appear (for DOM scraping)
 */
function waitForElement(selector: string, timeout = 3000): Promise<boolean> {
  return new Promise((resolve) => {
    if (document.querySelector(selector)) return resolve(true);
    const observer = new MutationObserver(() => {
      if (document.querySelector(selector)) {
        observer.disconnect();
        resolve(true);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => { observer.disconnect(); resolve(false); }, timeout);
  });
}

/**
 * DOM scraping fallback - clicks transcript button and scrapes segments
 */
async function scrapeTranscriptFromDOM(): Promise<TranscriptSegment[] | null> {
  let button: HTMLElement | null = null;
  for (const sel of TRANSCRIPT_BUTTON_SELECTORS) {
    button = document.querySelector(sel);
    if (button) break;
  }
  if (!button) return null;

  button.click();

  const segmentSelector = '#segments-container > ytd-transcript-segment-renderer';
  const found = await waitForElement(segmentSelector, 3000);
  if (!found) return null;

  await new Promise(r => setTimeout(r, 300));

  const segmentElements = document.querySelectorAll(segmentSelector);
  if (!segmentElements.length) return null;

  const segments: TranscriptSegment[] = [];
  segmentElements.forEach((seg) => {
    const timestamp = (seg.querySelector('div.segment-timestamp') as HTMLElement)?.textContent?.trim();
    const text = (seg.querySelector('yt-formatted-string') as HTMLElement)?.textContent?.trim();
    if (timestamp && text) {
      segments.push({
        startMs: parseTimestampToMs(timestamp),
        text,
      });
    }
  });

  return segments.length > 0 ? segments : null;
}

function parseTimestampToMs(ts: string): number {
  const parts = ts.split(':').map(Number);
  if (parts.length === 2) return (parts[0] * 60 + parts[1]) * 1000;
  if (parts.length === 3) return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
  return 0;
}

function formatTimestamp(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * Generate dynamic client version for YouTube API
 */
function getClientVersion(): string {
  const dates = Array.from({ length: 30 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return d.toISOString().split('T')[0].replace(/-/g, '');
  });
  return `2.${dates[Math.floor(Math.random() * dates.length)]}.00.00`;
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

function parseJson3Events(events: Array<{ tStartMs?: number; segs?: Array<{ utf8?: string }> }>): TranscriptSegment[] {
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

/**
 * Get transcript items using multiple methods (matches reference flow)
 */
async function getTranscriptItems(videoId: string): Promise<TranscriptSegment[]> {
  const errors: string[] = [];

  // METHOD 1 (Primary): Caption URL with POT token - FAST (from DOM)
  try {
    let baseUrl = getCaptionBaseUrl();

    // Fallback: fetch page if DOM parsing failed
    if (!baseUrl) {
      console.log('[Yori] Method 1: DOM parsing failed, fetching page HTML...');
      const html = await fetch(window.location.href).then(r => r.text());
      const playerData = extractJsonFromHtml(html, 'ytInitialPlayerResponse');
      baseUrl = playerData?.captions?.playerCaptionsTracklistRenderer?.captionTracks?.[0]?.baseUrl;
    }

    if (baseUrl) {
      const pot = await getPotToken(videoId);
      const captionUrl = pot
        ? `${baseUrl}&fmt=json3&pot=${pot}&c=WEB`
        : `${baseUrl}&fmt=json3`;

      console.log(`[Yori] Method 1: Fetching captions (POT: ${pot ? 'yes' : 'no'})`);
      const captionRes = await fetch(captionUrl);
      if (captionRes.ok) {
        const captionJson = await captionRes.json();
        if (captionJson.events?.length > 0) {
          console.log(`[Yori] Method 1 success: ${captionJson.events.length} events`);
          return parseJson3Events(captionJson.events);
        }
      }
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.warn('[Yori] Method 1 (Caption URL with POT) failed:', msg);
    errors.push(`POT: ${msg}`);
  }

  // METHOD 2 (Fallback): DOM Scraping - click transcript button and scrape
  try {
    console.log('[Yori] Method 2: Trying DOM scraping...');
    const domTranscript = await scrapeTranscriptFromDOM();
    if (domTranscript && domTranscript.length > 0) {
      console.log(`[Yori] Method 2 success: ${domTranscript.length} segments`);
      return domTranscript;
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.warn('[Yori] Method 2 (DOM Scraping) failed:', msg);
    errors.push(`DOM: ${msg}`);
  }

  // METHOD 3 (Fallback): get_transcript API
  try {
    console.log('[Yori] Method 3: Trying get_transcript API...');
    const html = await fetch(window.location.href).then(r => r.text());
    const ytData = extractJsonFromHtml(html, 'ytInitialData');

    if (ytData) {
      const continuationParams = ytData.engagementPanels?.find((p: any) =>
        p.engagementPanelSectionListRenderer?.content?.continuationItemRenderer?.continuationEndpoint?.getTranscriptEndpoint
      )?.engagementPanelSectionListRenderer?.content?.continuationItemRenderer?.continuationEndpoint?.getTranscriptEndpoint?.params;

      if (continuationParams) {
        const hl = ytData.topbar?.desktopTopbarRenderer?.searchbox?.fusionSearchboxRenderer?.config?.webSearchboxConfig?.requestLanguage || 'en';
        const visitorData = ytData.responseContext?.webResponseContextExtensionData?.ytConfigData?.visitorData;

        const body = {
          context: {
            client: {
              hl,
              visitorData,
              clientName: 'WEB',
              clientVersion: getClientVersion(),
            },
            request: { useSsl: true },
          },
          params: continuationParams,
        };

        const res = await fetch('https://www.youtube.com/youtubei/v1/get_transcript?prettyPrint=false', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });

        if (res.ok) {
          const json = await res.json();
          const segments = json.actions?.[0]?.updateEngagementPanelAction?.content?.transcriptRenderer
            ?.content?.transcriptSearchPanelRenderer?.body?.transcriptSegmentListRenderer?.initialSegments || [];
          if (segments.length > 0) {
            console.log(`[Yori] Method 3 success: ${segments.length} segments`);
            return segments.map((item: any) => {
              const seg = item.transcriptSegmentRenderer;
              return {
                text: seg.snippet?.runs?.map((r: any) => r.text).join(' ') || '',
                startMs: parseTimestampToMs(seg.startTimeText?.simpleText || '0:00'),
              };
            });
          }
        }
      }
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.warn('[Yori] Method 3 (get_transcript API) failed:', msg);
    errors.push(`API: ${msg}`);
  }

  // METHOD 4 (Last resort): Direct caption URL without POT
  try {
    console.log('[Yori] Method 4: Trying direct caption URL...');
    const html = await fetch(window.location.href).then(r => r.text());
    const playerData = extractJsonFromHtml(html, 'ytInitialPlayerResponse');
    const baseUrl = playerData?.captions?.playerCaptionsTracklistRenderer?.captionTracks?.[0]?.baseUrl;

    if (baseUrl) {
      const captionUrl = baseUrl + '&fmt=json3';
      const res = await fetch(captionUrl);
      if (res.ok) {
        const json = await res.json();
        if (json.events?.length > 0) {
          console.log(`[Yori] Method 4 success: ${json.events.length} events`);
          return parseJson3Events(json.events);
        }
      }
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.warn('[Yori] Method 4 (Direct caption URL) failed:', msg);
    errors.push(`Direct: ${msg}`);
  }

  throw new Error(`No captions found. Tried: ${errors.join('; ')}`);
}

export async function extractYouTubeContent(
  videoId: string
): Promise<ExtractedContent> {
  console.log(`[Yori] Starting transcript extraction for video: ${videoId}`);

  const title = document.title?.replace(' - YouTube', '').trim() || 'Untitled Video';
  const channelName = getChannelName();

  try {
    const segments = await getTranscriptItems(videoId);

    if (segments.length === 0) {
      throw new ContentExtractionError(
        'No transcript segments found for this video.',
        'NO_TRANSCRIPT'
      );
    }

    // Format output
    const transcriptText = segments
      .map((s) => `[${formatTimestamp(s.startMs)}] ${s.text}`)
      .join('\n');

    const wordCount = transcriptText.split(/\s+/).filter((w) => w.length > 0).length;
    console.log(`[Yori] Extraction successful. Word count: ${wordCount}`);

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
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error('[Yori] Extraction failed:', msg);
    throw new ContentExtractionError(
      `Failed to extract transcript. ${msg}`,
      'NO_TRANSCRIPT'
    );
  }
}
