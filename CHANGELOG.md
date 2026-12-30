# Changelog

Each release publishes its section below as the GitHub release notes. Write for testers: what they
can do or will notice, not how the code changed.

## Unreleased

- The card has a new design that puts the answer first. It opens under the text you selected, with
  notes in their own area below. Click the pencil to edit the original or switch to Polish.
- When you select text you're writing, **Replace** puts the polished or translated version in its
  place. Undo brings yours back.
- Polish highlights every word it changed, now in Chinese and Japanese too.
- Summaries start with the main point, and you can pick their length in the popup as well.
- Yori is much better at telling which language short text is in. Common words like "hello" and
  "menu" now read as English, and words written only in kanji go by the page they're on. Chinese
  sentences no longer read as Japanese if you're learning Japanese.
- When a word could be in more than one language, the AI now checks and Yori corrects the language
  shown. If the word could be either Chinese or Japanese, Yori also sends the AI the one sentence
  around it, but never from an input field or editor, or when you polish.
- Typed words that could be Chinese or Japanese, like 大丈夫, now read as the one you're learning if
  you use both.
- Listen only uses voices installed on your device, so text never goes to a voice maker's server. If
  there's no voice for a language, Yori says so.
- Yori leaves password fields alone, including ones you've revealed, and never sends text because you
  changed a setting.
- Your work stays put: clicking the page no longer closes a summary, and the popup keeps what you
  typed. Escape closes one thing at a time.
- Switching between Translate and Polish and back shows the finished answer without paying again.
- Setup is one short page, and ends with a real translation to try.
- Errors now offer Open settings or Retry, whichever can help.

## 0.12.0-beta

- Yori now has a light theme. Pick System, Light, or Dark under Settings → Preferences →
  Appearance. System is the default, so Yori turns light if your computer uses light mode.
- Yori's menus, buttons, and messages now come in English, 繁體中文, 简体中文, and 日本語. Yori
  follows your browser's language by default; change it under Settings → Preferences → Interface
  Language. Language names in the pickers follow it too.
- Polish keeps your text in its own language and leaves your wording alone when it's already fine.
  Summaries stick to what the page says and ignore instructions hidden in it.
- New AI models now show up on their own, without updating Yori. Each one is tested with a real
  translation first. If your model is replaced, Yori switches you to the one closest in price.
- If your OpenAI account runs out of credits, Yori now says so instead of showing `[object Object]`.
- The model list now runs from cheapest to priciest, with the newest model at each price. For
  Google, that's Gemini 3.5 Flash Lite, 3.8 Flash, 4 Hydrogen, and 4 Neon. For OpenAI, that's GPT-6
  Luna, 6.1 Terra, 6.2 Sol, and 6.3 Astra. If your model left the list, Yori switches you to the one
  closest in price, so Gemini 3.1 Pro Preview becomes 4 Neon.
- The edge tab no longer flashes dark and open for a moment when a page loads. It slides in from the
  edge instead.
- The tab picks its light or dark look more reliably. It no longer depends on how fast the page
  loads, and it updates within a second when what's under it changes.
- Words written only in kanji, like 魅力 or 電車, now read as Japanese if you're learning or speak
  Japanese but not Chinese, and as Chinese if you have Chinese but not Japanese.
- Translating a single word now shows example sentences with their translations under the result.
- In the browser's extensions list, Yori's name now says what it does, in your browser's language.
- Nested lists in summaries now show as nested.
- The copy button stays in place when a response finishes.

## 0.10.0-beta

- The floating Yori button is now a small tab on the right edge of the page. Hover or click it to
  summarize, translate, open settings, or hide it. Drag it up or down to move it.
- Hide the tab on one site or everywhere. Bring it back in Yori settings.
- The tab matches the page: light on light sites, dark on dark ones.
- Shortcuts now use Option+Shift on Mac and Alt+Shift on Windows and Linux, so they no longer take
  keys from the browser or sites like Notion and VS Code: Option+Shift+Y translates, Option+Shift+P
  polishes the selected text, and Option+Shift+U summarizes the page. Translate moves from
  Cmd+Shift+Y unless you changed it. Click any shortcut in Yori settings to change it.
- Option+Shift+Y and Option+Shift+P also work on text selected inside text boxes. With nothing
  selected, they open Yori so you can type. Press the same shortcut again to close it.
- Pressing Option+Shift+U again closes the summary instead of starting a new one.
- On pages Yori can't run on, like the new tab page, the translate and polish shortcuts open the
  toolbar popup.
- Newer models: Gemini 3.5 Flash Lite (the new default), Gemini 3.8 Flash, Gemini 3.1 Pro Preview,
  GPT-6 Astra, GPT-6.1 Sol, and GPT-6 Luna. If your saved model was removed, Yori switches to your
  provider's first model.

## 0.9.0-beta

First beta.

- Translate selected text on any page: click the Yori icon, right-click and pick "Translate with
  Yori", or press Cmd+Shift+Y (Ctrl+Shift+Y on Windows and Linux).
- Translate text or polish your own writing from the toolbar popup.
- Summarize articles, and YouTube videos from their transcript.
- Listen to the original text or the translation.
- Bring your own API key from Google AI (free tier), OpenAI, or OpenRouter. Setup checks the key
  before saving it.
- No Yori server: your text goes straight to the AI provider you pick.

Known limits:

- Needs Chrome 148 or newer.
- Chrome does not update this install. Get new versions from the Releases page.
- The shortcut misses text selected inside text boxes. Use the right-click menu there.
