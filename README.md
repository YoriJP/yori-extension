# Yori Translator & Summarizer

Yori is a modern browser extension built with WXT and React that provides AI-powered translation, text polishing, and content summarization (including YouTube transcripts).

## Features

- **Translation & Polishing**: Select text on any page to translate or improve its writing.
- **Page Summarization**: A floating button or shortcut to quickly summarize long articles.
- **YouTube Integration**: Extract and summarize transcripts directly on the YouTube video page.
- **Draggable UI**: Non-intrusive cards that can be moved around the workspace.

## Install the beta

You need an API key from Google AI Studio (free tier available), OpenAI, or OpenRouter.

**Chrome, Edge, Brave**

1. Download `yori-translator-<version>-chrome.zip` and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the unzipped folder.
4. Yori opens a setup page. Choose your languages and paste your API key.

**Firefox** (140 or newer)

1. Open the signed `.xpi` link you received and confirm the install.
2. Yori opens a setup page. Choose your languages and paste your API key.

Shortcut: select text, then press Cmd+Shift+Y (Mac) or Ctrl+Shift+Y on Chrome, or Alt+Shift+Y on
Firefox. Right-click a selection for "Translate with Yori".

## Privacy

Yori has no server. Text you translate or summarize, and the page or video transcript when you
summarize, goes straight from your browser to the AI provider you choose, using your own key. The
provider's privacy policy applies to that data. Your key and settings stay in your browser.

## Tech Stack

- **Framework**: [WXT](https://wxt.dev/) (Web Extension Tools)
- **UI**: React 19, Tailwind CSS v4, Lucide React
- **Logic**: TypeScript, AI SDK integration
- **Styling**: OKLCH-based design tokens

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/) (recommended) or Node.js

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   bun install
   ```

### Development

Run the development server with hot-reloading:
```bash
bun run dev
```

### Production Build

Create a production-ready extension bundle:
```bash
bun run build
```

Package for sharing (writes zips to `dist/`):
```bash
bun run zip           # Chrome
bun run zip:firefox   # Firefox, plus the sources zip addons.mozilla.org asks for
```

Firefox only installs signed add-ons. Upload the Firefox zip to addons.mozilla.org as an
**unlisted** add-on to get a signed `.xpi` to share.

Type checking:
```bash
bun run compile
```

Refresh and validate the curated model lists:
```bash
GEMINI_API_KEY=... bun run refresh:models
GEMINI_API_KEY=... OPENAI_API_KEY=... bun run validate:models
```

## Documentation

- [AGENTS.md](./AGENTS.md): Detailed architectural patterns and coding guidelines for AI agents and developers.
