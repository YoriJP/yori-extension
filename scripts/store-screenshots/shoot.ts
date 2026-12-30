// Captures the real extension on the local fixture pages, with the AI provider's replies mocked,
// then frames each capture into the Chrome Web Store images in store/.
// Run `bun run store:screenshots`, which builds the extension first.
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser } from '@wxt-dev/browser';
import { type BrowserContext, type Page, type Worker, chromium } from 'playwright';

// Code passed to evaluate() runs in the extension's pages, where this global exists.
declare const chrome: typeof Browser;

const ROOT = join(import.meta.dir, '../..');
const EXTENSION = join(ROOT, 'dist/chrome-mv3');
const SITE = join(import.meta.dir, 'site');
const STORE = join(ROOT, 'store');
const ICON = join(ROOT, 'public/icon');
const RAW = await mkdtemp(join(tmpdir(), 'yori-store-'));
const VIEWPORT = { width: 1120, height: 620 };

// Keyed by a property name unique to each request's response schema.
const MOCKS: Record<string, unknown> = {
  polishedText: {
    polishedText:
      "Thanks for sending the itinerary. Could we move the tea ceremony to Thursday? I'd like to keep Wednesday free in case my flight is delayed.",
    insights: [
      { phrase: 'Thanks for sending', note: '“Thanks for” is followed by an -ing verb.' },
      {
        phrase: 'in case my flight is delayed',
        note: '“In case” is a fixed phrase, followed by a full clause.',
      },
    ],
  },
  pronunciation: {
    translation: 'casual; ordinary; everyday',
    pronunciation: 'なにげない (nanigenai)',
    examples: [{ sentence: '何気ない一言に救われた。', translation: 'A casual remark saved me.' }],
  },
  translation: {
    translation:
      'Mornings in Kyoto are wrapped in a stillness that settles before the tourists arrive.',
    insights: [
      {
        phrase: '包まれている',
        note: 'To be wrapped in. Japanese often describes a mood as something that surrounds you.',
      },
    ],
  },
  mainPoint: {
    mainPoint: 'An early walk is the best way to see Kyoto before the crowds.',
    points: [
      {
        title: 'Around 6 a.m.',
        text: 'The city is almost silent, with joggers and dog walkers along the Kamo River.',
      },
      {
        title: 'The back streets',
        text: 'Steam rises from tofu shops while shopkeepers sweep their doorsteps.',
      },
      {
        title: 'By 8 a.m.',
        text: 'Lines form at the famous temples, so getting up early pays off.',
      },
    ],
  },
};

async function mockGoogleAI(context: BrowserContext) {
  await context.route('https://generativelanguage.googleapis.com/**', async (route) => {
    const body = route.request().postData() ?? '';
    const key = Object.keys(MOCKS).find((k) => body.includes(`"${k}"`));
    if (!key) {
      // The settings page's connection check.
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          candidates: [
            { content: { role: 'model', parts: [{ text: 'OK' }] }, finishReason: 'STOP' },
          ],
        }),
      });
    }
    const text = JSON.stringify(MOCKS[key]);
    const size = Math.ceil(text.length / 4);
    const events = [0, 1, 2, 3].map((i) => {
      const last = i === 3;
      const chunk = {
        candidates: [
          {
            content: { role: 'model', parts: [{ text: text.slice(i * size, (i + 1) * size) }] },
            index: 0,
            ...(last && { finishReason: 'STOP' }),
          },
        ],
        ...(last && {
          usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 100, totalTokenCount: 200 },
        }),
      };
      return `data: ${JSON.stringify(chunk)}\r\n\r\n`;
    });
    await route.fulfill({ contentType: 'text/event-stream', body: events.join('') });
  });
}

async function open(context: BrowserContext, origin: string, path: string) {
  const page = await context.newPage();
  await page.goto(`${origin}/${path}`);
  // A late font swap would move the text away from the drag coordinates.
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
  return page;
}

// Selects an element's text with a real mouse drag, so the content script sees it.
async function dragSelect(page: Page, selector: string) {
  const box = await page.evaluate((sel) => {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector(sel) as Element);
    const rects = range.getClientRects();
    const first = rects[0];
    const last = rects[rects.length - 1];
    return {
      x1: first.left + 1,
      y1: first.top + first.height / 2,
      x2: last.right - 1,
      y2: last.top + last.height / 2,
    };
  }, selector);
  await page.mouse.move(box.x1, box.y1);
  await page.mouse.down();
  await page.mouse.move(box.x2, box.y2, { steps: 8 });
  await page.mouse.up();
  const selected = await page.evaluate(() => getSelection()?.toString());
  const expected = await page.locator(selector).textContent();
  if (selected !== expected) throw new Error(`Selected "${selected}" instead of "${expected}"`);
}

// Dragging the card clears the page selection; put it back so the shot shows what was picked.
async function reselect(page: Page, selector: string) {
  await page.evaluate((sel) => {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector(sel) as Element);
    getSelection()?.removeAllRanges();
    getSelection()?.addRange(range);
  }, selector);
}

async function dragCard(page: Page, wrapper: string, x: number, y: number) {
  const handle = page.locator(`#${wrapper} .cursor-move`).first();
  const box = await handle.boundingBox();
  if (!box) throw new Error(`No drag handle in #${wrapper}`);
  await page.mouse.move(box.x + 60, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + box.height / 2, { steps: 12 });
  await page.mouse.up();
}

async function selectDraft(page: Page) {
  await page.locator('#draft').evaluate((el: HTMLTextAreaElement) => {
    el.focus();
    el.setSelectionRange(10, el.value.indexOf('\n\nBest'));
  });
}

interface Scene {
  context: BrowserContext;
  origin: string;
  extensionId: string;
  worker: Worker;
}

async function translateSelection(scene: Scene, selector: string) {
  const page = await open(scene.context, scene.origin, 'article.html');
  await dragSelect(page, selector);
  await page.waitForTimeout(400);
  await page.locator('#yori-translator-thumb').click();
  await page.waitForTimeout(2500);
  await dragCard(page, 'yori-card-wrapper', 580, 40);
  await reselect(page, selector);
  await page.mouse.move(1110, 610);
  return page;
}

const SCENES: Record<string, (scene: Scene) => Promise<Page>> = {
  translate: (scene) => translateSelection(scene, '#sentence'),
  word: (scene) => translateSelection(scene, '#word'),
  async summarize({ context, origin }) {
    const page = await open(context, origin, 'article.html');
    await page.mouse.move(VIEWPORT.width - 8, 300, { steps: 5 });
    await page.waitForTimeout(600);
    await page
      .getByRole('button', { name: /summarize/i })
      .first()
      .click();
    await page.waitForTimeout(2500);
    await dragCard(page, 'yori-summarize-card-wrapper', 580, 40);
    await page.mouse.move(300, 600);
    return page;
  },
  async polish({ context, origin, worker }) {
    const page = await open(context, origin, 'compose.html');
    await selectDraft(page);
    await page.bringToFront();
    await worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      if (tab.id) await chrome.tabs.sendMessage(tab.id, { type: 'polish-selection' });
    });
    await page.waitForTimeout(2500);
    await dragCard(page, 'yori-card-wrapper', 640, 28);
    await page.waitForTimeout(400);
    await selectDraft(page);
    await page.mouse.move(1110, 610);
    return page;
  },
  async settings({ context, extensionId }) {
    const page = await context.newPage();
    await page.setViewportSize({ width: 620, height: 704 });
    await page.goto(`chrome-extension://${extensionId}/options.html`);
    await page.waitForTimeout(1500);
    return page;
  },
};

async function capture(scheme: 'light' | 'dark', scenes: string[]) {
  const site = Bun.serve({
    port: 0,
    fetch: (req) => new Response(Bun.file(join(SITE, new URL(req.url).pathname))),
  });
  const context = await chromium.launchPersistentContext('', {
    // Full Chromium, not the default headless shell, which cannot load extensions.
    channel: 'chromium',
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    colorScheme: scheme,
    locale: 'en-US',
    args: [
      `--disable-extensions-except=${EXTENSION}`,
      `--load-extension=${EXTENSION}`,
      '--hide-scrollbars',
    ],
  });
  try {
    await mockGoogleAI(context);
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    const extensionId = new URL(worker.url()).host;

    const setup = await context.newPage();
    await setup.goto(`chrome-extension://${extensionId}/options.html`);
    await setup.evaluate(async () => {
      await chrome.runtime.sendMessage({
        type: 'set-api-keys',
        apiKeys: { google: 'AIzaSyMockKeyForStoreScreenshots000' },
      });
      await chrome.storage.local.set({
        settings: {
          nativeLanguage: 'en',
          learningLanguage: 'ja',
          provider: 'google',
          theme: 'system',
          apiKeys: { google: 'saved' },
        },
      });
    });
    await setup.close();

    const scene = { context, origin: site.url.origin, extensionId, worker };
    for (const name of scenes) {
      const page = await SCENES[name](scene);
      await page.screenshot({ path: join(RAW, `${name}.png`) });
      await page.close();
    }
  } finally {
    await context.close();
    site.stop();
  }
}

// Yori's dark tokens (entrypoints/styles.css :root) frame every image; light ones draw light windows.
const T = {
  bg: 'oklch(0.2103 0.0059 286)',
  fg: 'oklch(0.962 0 0)',
  mute: 'oklch(0.7119 0.0129 286)',
  surface: 'oklch(0.2741 0.0055 286)',
  highlight: 'oklch(0.3705 0.012 286)',
  lightBg: 'oklch(0.945 0.003 286)',
  lightSurface: 'oklch(0.993 0 0)',
  lightMute: 'oklch(0.47 0.012 286)',
  lightBorder: 'oklch(0.88 0.006 286)',
};

const CSS = `*{box-sizing:border-box;margin:0}
body{font-family:ui-sans-serif,system-ui,sans-serif;background:${T.bg};color:${T.fg};-webkit-font-smoothing:antialiased;position:relative;overflow:hidden}
h1{font-size:44px;font-weight:600;letter-spacing:-0.025em;line-height:1.1;text-wrap:balance}
.sub{font-size:20px;line-height:1.45;color:${T.mute};margin-top:12px;text-wrap:pretty}
.mark{position:absolute;display:flex;align-items:center;gap:10px;font-weight:600;letter-spacing:-0.01em}
.win{position:absolute;border-radius:12px;overflow:hidden;border:1px solid ${T.highlight}}
.bar{height:40px;display:flex;align-items:center;gap:14px;padding:0 14px}
.dots{display:flex;gap:7px}.dots i{width:11px;height:11px;border-radius:50%;display:block}
.url{flex:1;height:26px;border-radius:13px;display:flex;align-items:center;padding:0 14px;font-size:12.5px}
.shot{display:block;background-repeat:no-repeat}`;

interface Crop {
  w: number;
  h: number;
  x: number;
  y: number;
}

function browserWindow(
  shot: string,
  dark: boolean,
  url: string,
  [x, y, w, h]: number[],
  crop: Crop = { w: 1120, h: 620, x: 0, y: 0 },
) {
  const dot = dark ? T.highlight : T.lightBorder;
  return `<div class="win" style="left:${x}px;top:${y}px;width:${w}px">
  <div class="bar" style="background:${dark ? T.surface : T.lightBg}">
    <div class="dots"><i style="background:${dot}"></i><i style="background:${dot}"></i><i style="background:${dot}"></i></div>
    <div class="url" style="background:${dark ? T.bg : T.lightSurface};color:${dark ? T.mute : T.lightMute}">${url}</div>
    <img src="file://${ICON}/32.png" style="width:16px;height:16px;margin:0 4px">
  </div>
  <div class="shot" style="height:${h}px;background-image:url(file://${RAW}/${shot}.png);background-size:${crop.w}px ${crop.h}px;background-position:${-crop.x}px ${-crop.y}px"></div>
</div>`;
}

function wordmark(iconSize: number, textSize: number, gap: number) {
  return `<div style="display:flex;align-items:center;gap:${gap}px"><img src="file://${ICON}/128.png" style="width:${iconSize}px;height:${iconSize}px"><span style="font-size:${textSize}px;font-weight:600;letter-spacing:-0.025em">Yori</span></div>`;
}

const ARTICLE_URL = 'example.com/kyoto-morning-walk';

function slide(title: string, sub: string, shot: string, dark: boolean, url = ARTICLE_URL) {
  return {
    width: 1280,
    height: 800,
    html: `<div style="position:absolute;left:80px;top:56px;width:900px"><h1>${title}</h1><p class="sub">${sub}</p></div>
<div class="mark" style="left:1102px;top:64px;font-size:20px"><img src="file://${ICON}/128.png" style="width:26px;height:26px">Yori</div>
${browserWindow(shot, dark, url, [80, 196, 1120, 620])}`,
  };
}

const IMAGES: Record<string, { width: number; height: number; html: string }> = {
  'screenshot-1-translate': slide(
    'Translate what you select',
    'Natural translations, with short notes on grammar and nuance.',
    'translate',
    false,
  ),
  'screenshot-2-words': slide(
    'Look up words as you read',
    'The meaning and reading of the word you picked, with an example sentence.',
    'word',
    true,
  ),
  'screenshot-3-summarize': slide(
    'Summarize any page',
    'Get the gist of an article, or of a YouTube video from its transcript.',
    'summarize',
    false,
  ),
  'screenshot-4-polish': slide(
    'Polish your writing',
    'Select your draft, fix grammar and wording, and see exactly what changed.',
    'polish',
    false,
    'mail.example.com',
  ),
  'screenshot-5-your-key': {
    width: 1280,
    height: 800,
    html: `<div style="position:absolute;left:80px;top:0;bottom:0;width:420px;display:flex;flex-direction:column;justify-content:center"><h1>Your key.<br>No Yori server.</h1><p class="sub">Use Google AI, OpenAI, or OpenRouter. Your text goes straight to the provider you pick.</p></div>
${browserWindow('settings', false, 'chrome-extension://…/options.html', [580, 96, 620, 704], { w: 620, h: 704, x: 0, y: 0 })}`,
  },
  'promo-small-440x280': {
    width: 440,
    height: 280,
    html: `<div style="position:absolute;inset:0 40px;display:flex;flex-direction:column;justify-content:center">
${wordmark(60, 44, 16)}
<p style="font-size:21px;line-height:1.35;font-weight:500;margin-top:22px;text-wrap:balance">Translate, polish, and summarize with your own AI key.</p></div>`,
  },
  'promo-marquee-1400x560': {
    width: 1400,
    height: 560,
    html: `<div style="position:absolute;left:96px;top:0;bottom:0;width:440px;display:flex;flex-direction:column;justify-content:center">
${wordmark(76, 58, 20)}
<p style="font-size:30px;line-height:1.3;font-weight:500;margin-top:28px;text-wrap:balance">Translate, polish, and summarize with your own AI key.</p></div>
${browserWindow('translate', false, ARTICLE_URL, [600, 64, 820, 560], { w: 840, h: 465, x: 20, y: 0 })}`,
  },
};

async function compose() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [name, { width, height, html }] of Object.entries(IMAGES)) {
    await page.setViewportSize({ width, height });
    const file = join(RAW, `${name}.html`);
    await Bun.write(
      file,
      `<!doctype html><meta charset="utf-8"><style>${CSS}</style><body style="width:${width}px;height:${height}px">${html}</body>`,
    );
    await page.goto(`file://${file}`);
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(STORE, `${name}.png`) });
  }
  await browser.close();
}

await capture('light', ['translate', 'summarize', 'polish', 'settings']);
await capture('dark', ['word']);
await compose();
console.log(`Wrote store images. Raw captures are in ${RAW}`);
