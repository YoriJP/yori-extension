# Yori Translator & Summarizer

Yori is a modern browser extension built with WXT and React that provides AI-powered translation, text polishing, and content summarization (including YouTube transcripts).

## Features

- **Translation & Polishing**: Select text on any page to translate or improve its writing.
- **Page Summarization**: A floating button or shortcut to quickly summarize long articles.
- **YouTube Integration**: Extract and summarize transcripts directly on the YouTube video page.
- **Draggable UI**: Non-intrusive cards that can be moved around the workspace.

## Install the beta

You need an API key from Google AI Studio (free tier available), OpenAI, or OpenRouter. Download
builds from the [latest release](https://github.com/YoriJP/yori-extension/releases/latest).

**Chrome, Edge, Brave** (Chrome 148 or newer)

1. Download `yori-translator-<version>-chrome.zip` and unzip it into a folder you will keep.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the unzipped folder.
4. Yori opens a setup page. Choose your languages and paste your API key.

Chrome does not update this kind of install. To update, unzip the new release over the same folder,
then click the reload icon on Yori's card in `chrome://extensions`. Your settings and key stay.

**Firefox** (140 or newer)

1. Click `yori-translator-<version>-firefox.xpi` in the release and confirm the install.
2. Yori opens a setup page. Choose your languages and paste your API key.

Firefox updates Yori by itself when a new release comes out.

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

Package locally (writes zips to `dist/`):
```bash
bun run zip           # Chrome
bun run zip:firefox   # Firefox, plus the sources zip addons.mozilla.org asks for
```

### Releasing

1. Set `version` in `package.json`, e.g. `0.9.1-beta`. Every release needs a new number:
   addons.mozilla.org never signs the same version twice.
2. Add a `## 0.9.1-beta` section to `CHANGELOG.md` with a few lines for testers. It becomes the
   release notes, and the release fails without it.
3. Merge to `main`, then tag and push: `git tag v0.9.1-beta && git push origin v0.9.1-beta`.
4. The `release` workflow checks, builds, signs the Firefox build as an unlisted add-on, and
   publishes a GitHub release with the Chrome zip, the signed `.xpi`, and the `updates.json`
   Firefox uses to find updates.

Firefox signing needs `AMO_JWT_ISSUER` and `AMO_JWT_SECRET` repository secrets, from
[addons.mozilla.org API keys](https://addons.mozilla.org/developers/addon/api/key/). Without them
the release has only the Chrome zip.

Type checking:
```bash
bun run compile
```

Refresh and validate the curated model lists:
```bash
GEMINI_API_KEY=... bun run refresh:models
GEMINI_API_KEY=... OPENAI_API_KEY=... bun run validate:models
```

## License

[MIT](./LICENSE)

## Documentation

- [AGENTS.md](./AGENTS.md): Detailed architectural patterns and coding guidelines for AI agents and developers.
