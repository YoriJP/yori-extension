# Yori Extension

AI translation and summaries in your browser, with your own API key.

## Features

- **Translate**: select text on any page and get a translation with short learning notes.
- **Polish**: improve your own writing from the toolbar popup or with a shortcut.
- **Summarize**: summarize an article, or a YouTube video from its transcript.
- **Listen**: hear the text in the language you're learning.
- **Your own key**: Google AI, OpenAI, or OpenRouter. There is no Yori server.

## Install the beta

**You need:** Chrome 148 or newer (Edge and Brave work too), and an API key from
[Google AI Studio](https://aistudio.google.com/apikey) (free tier),
[OpenAI](https://platform.openai.com/api-keys), or [OpenRouter](https://openrouter.ai/keys).

1. Download the `-chrome.zip` from the
   [latest release](https://github.com/YoriJP/yori-extension/releases/latest) and unzip it into a
   folder you will keep.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and pick the
   folder.
3. On the setup page, choose your languages, paste your API key, and try your first translation.

**To update:** unzip the new release over the same folder, then click reload on Yori in
`chrome://extensions`. Your settings and key stay.

## Usage

| To | Do this |
| --- | --- |
| Translate a selection | Click the Yori icon next to it, or press Option+Shift+Y (Alt+Shift+Y on Windows and Linux) |
| Translate from the menu | Right-click the selection, then **Translate with Yori** |
| Summarize a page | Hover the Yori tab on the right edge of the page and click **Summarize**, press Option+Shift+U (Alt+Shift+U), or right-click, then **Summarize this page with Yori** |
| Move or hide the edge tab | Drag it up or down. Hover it and click the eye icon to hide it on a site or everywhere |
| Summarize a YouTube video | Click the Yori button on the video page |
| Polish your writing | Select it and press Option+Shift+P (Alt+Shift+P), or click Yori in the browser toolbar |
| Put the answer in your text | Click **Replace** in the card. It shows when the text you selected can be edited |
| Translate your own text | Click Yori in the browser toolbar |
| Change a shortcut | Yori settings → Quick Access, then click the shortcut |

## Privacy

Yori has no server. Text you translate or summarize goes straight from your browser to the AI
provider you pick, with your key. When you translate a word on a page that could be either Chinese or
Japanese, Yori also sends the sentence around it so the AI can tell which. Your key and settings stay in your browser. Yori also downloads its
model list from this GitHub repo, at most once an hour. That request carries no text, key, or
settings.

## Tech Stack

- [WXT](https://wxt.dev/) for the extension (Manifest V3)
- React 19, TypeScript, and Tailwind CSS v4
- [AI SDK](https://ai-sdk.dev/) with Google, OpenAI, and OpenRouter providers
- Bun for packages, scripts, and tests; Biome for lint and format

## Development

```bash
bun install
bun run dev
```

| Command | What it does |
| --- | --- |
| `bun run dev` | Dev build with hot reload |
| `bun run build` | Production build in `dist/` |
| `bun run zip` | Chrome zip in `dist/` |
| `bun run compile` | Type check |
| `bun run check` | Lint and format check |
| `bun test` | Run tests |
| `bun run refresh:models` | Refresh the model list from models.dev |
| `bun run validate:models` | Check the model lists against the providers (needs their API keys) |

Architecture and code style: [AGENTS.md](./AGENTS.md).

## Model updates

The `refresh-models` workflow looks for new models once a day. It tests each new or changed model with
a real translation at every thinking level, then publishes the list to the `models` branch. Installed
copies pick it up within an hour of use, without a new release. Unchanged models aren't tested, and a
failed one is retested weekly, to save credit.

An update waits for approval if it changes the default model, moves users to a model that costs over
1.5 times as much, removes most of a provider's models, or needs more than three models tested. An
issue explains why and gives a code for that exact update. To publish it, run the workflow with the
code.

To undo an update, revert its commit on `models` and disable the workflow until the cause is fixed.
Otherwise the next run publishes it again.

## Releasing

1. Bump `version` in `package.json`, e.g. `0.9.1-beta`.
2. Add a matching `## 0.9.1-beta` section to `CHANGELOG.md`. It becomes the release notes.
3. Merge to `main`, then tag and push: `git tag v0.9.1-beta && git push origin v0.9.1-beta`.

The `release` workflow builds the zip and publishes the GitHub release.

## License

[MIT](./LICENSE)
