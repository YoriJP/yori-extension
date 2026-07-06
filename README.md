# Yori Translator & Summarizer

Yori is a modern browser extension built with WXT and React that provides AI-powered translation, text polishing, and content summarization (including YouTube transcripts).

## Features

- **Translation & Polishing**: Select text on any page to translate or improve its writing.
- **Page Summarization**: A floating button or shortcut to quickly summarize long articles.
- **YouTube Integration**: Extract and summarize transcripts directly on the YouTube video page.
- **Draggable UI**: Non-intrusive cards that can be moved around the workspace.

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
