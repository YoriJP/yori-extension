# Yori

AI translation and summaries in your browser. Select text on any page to translate it or polish your
writing, or summarize an article or a YouTube video. Yori uses your own API key.

## Install the beta

You need Chrome 148 or newer (Edge and Brave work too) and an API key from
[Google AI Studio](https://aistudio.google.com/apikey) (free tier),
[OpenAI](https://platform.openai.com/api-keys), or [OpenRouter](https://openrouter.ai/keys).

1. Download the `-chrome.zip` from the
   [latest release](https://github.com/YoriJP/yori-extension/releases/latest) and unzip it into a
   folder you will keep.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and pick the
   folder.
3. On the setup page, choose your languages and paste your API key.

To update, unzip the new release over the same folder, then click reload on Yori in
`chrome://extensions`. Your settings and key stay.

To translate, select text and click the Yori icon, press Cmd+Shift+Y (Ctrl+Shift+Y on Windows and
Linux), or right-click and pick "Translate with Yori".

## Privacy

Yori has no server. Text you translate or summarize goes straight from your browser to the AI
provider you pick, with your key. Your key and settings stay in your browser.

## Development

Built with WXT, React 19, Tailwind CSS v4, and the AI SDK. Coding guidelines are in
[AGENTS.md](./AGENTS.md).

```bash
bun install
bun run dev        # dev build with hot reload
bun run compile    # type check
bun run check      # lint and format check
bun test
bun run zip        # Chrome zip in dist/
```

`bun run refresh:models` and `bun run validate:models` update the model lists. They need
`GEMINI_API_KEY` and `OPENAI_API_KEY`.

## Releasing

1. Bump `version` in `package.json`, e.g. `0.9.1-beta`.
2. Add a matching `## 0.9.1-beta` section to `CHANGELOG.md`. It becomes the release notes.
3. Merge to `main`, then tag and push: `git tag v0.9.1-beta && git push origin v0.9.1-beta`.

The `release` workflow builds the zip and publishes the GitHub release.

## License

[MIT](./LICENSE)
