# Changelog

Each release publishes its section below as the GitHub release notes. Write for testers: what they
can do or will notice, not how the code changed.

## Unreleased

- The floating Yori button is now a small tab on the right edge of the page. Click it to summarize,
  or hover it to translate, open settings, or hide it. Drag it up or down to move it.
- Hide the tab on one site or everywhere. Bring it back in Yori settings.
- The tab matches the page: light on light sites, dark on dark ones.
- New shortcuts: Cmd+Shift+P (Ctrl+Shift+P on Windows and Linux) polishes the selected text, and
  Cmd+Shift+U (Ctrl+Shift+U) summarizes the page. Change any of them from Yori settings.
- Cmd+Shift+Y and Cmd+Shift+P also work on text selected inside text boxes. With nothing selected,
  they open Yori so you can type.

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
