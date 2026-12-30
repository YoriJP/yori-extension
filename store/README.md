# Chrome Web Store listing

Copy and answers for the Chrome Web Store Developer Dashboard, plus the images in this folder.
Reviewers compare the listing and the privacy answers against what the code does, so update both
here when a permission or data flow changes.

## Images

| Dashboard field | File |
| --- | --- |
| Store icon (128×128) | `store-icon-128.png` (the toolbar icon with the 16 px padding Chrome asks for) |
| Screenshots (1280×800, up to 5, in this order) | `screenshot-1-translate.png` … `screenshot-5-your-key.png` |
| Small promo tile (440×280) | `promo-small-440x280.png` |
| Marquee promo tile (1400×560, optional) | `promo-marquee-1400x560.png` |

The screenshots show the real extension on made-up pages, with the AI provider's replies mocked.
They sit on Yori's own dark background token in a plain browser frame, at the UI's real size.
When the cards change visibly, run `bun run store:screenshots` to rebuild every image here (run
`bunx playwright install chromium` once first).

## Store listing tab

**Name and summary** come from the manifest. Their text in each language is in
`public/_locales/<locale>/messages.json`.

**Category:** Productivity → Tools

**Languages:** English is the default. Because the package ships `_locales`, the language menu at
the top of the Store listing tab also offers 日本語, 中文（繁體）, and 中文（简体）. Pick each one
and paste its description:

| Language | Description |
| --- | --- |
| English (default) | `descriptions/en.txt` |
| Japanese | `descriptions/ja.txt` |
| Chinese (Traditional) | `descriptions/zh_TW.txt` |
| Chinese (Simplified) | `descriptions/zh_CN.txt` |

The screenshots and tiles are in English. If a language asks for its own, upload the English
ones.

**Official URL:** none. **Homepage URL:** none, until there is a public page.

**Support email:** yaoandy107@gmail.com (set on the account; it is shown publicly).

## Privacy practices tab

**Single purpose:**

```text
Yori helps users understand and write text in other languages: it translates, polishes, and summarizes text on web pages with an AI provider the user chooses.
```

**Permission justifications:**

| Permission | Justification |
| --- | --- |
| `storage` | Saves the user's languages, provider, model, and preferences. Text typed in the toolbar popup is kept in memory until the browser closes, so closing the popup doesn't lose it. |
| `unlimitedStorage` | Keeps the browser from evicting the IndexedDB database that holds the user's API key, which would sign them out without warning. |
| `activeTab` | When the user opens the toolbar popup or presses a shortcut, reads the current tab's address to tell whether Yori can run there. Browser pages, such as settings, can't be translated or summarized. |
| `contextMenus` | Adds "Translate with Yori" and "Summarize this page with Yori" to the right-click menu. |
| `tts` | Reads the text in the language the user is learning aloud when the user clicks Listen, using only voices installed on the device. |
| Host permission (content script on all sites) | Yori works on whatever page the user is reading: it shows the translate icon next to selected text, the translation card, and the summarize tab on the page's edge. It checks on the device whether text is selected, to show the icon. It sends text to the user's AI provider only when the user asks to translate, polish, or summarize it. |

**Remote code:** No, I am not using remote code. (All JavaScript ships in the package. The
extension calls the AI providers' HTTP APIs and downloads a JSON list of model names and settings, but
never runs code it downloads.)

**Data usage.** Check these, because the user's text and key leave the browser for the AI provider:

- **Authentication information**: the user's API key, sent only to its provider.
- **Website content**: the text the user selects or the page they summarize, sent to their
  provider. For a word that could be either Chinese or Japanese, the sentence around it is sent too.
- **Personal communications**: an email or chat message the user translates or polishes, sent to
  their provider.

Leave the rest unchecked. Yori never collects location, web history, user activity, health,
financial, or personally identifiable information.

Check all three certifications: no selling or transferring data to third parties outside the
approved use cases, no use unrelated to the single purpose, no use for creditworthiness or lending.

**Privacy policy URL:** https://yoridesu.com/en/extension/privacy (the policy's text lives in the
yori-web repo, translated per locale; open it signed out before you submit).

## Distribution tab

- Payments: Free.
- Visibility: Public. Choose Unlisted for a soft launch where only people with the link can install.
- Regions: All regions.

## Test instructions (Account → Test instructions, or the submission's notes)

Reviewers need a working key to try Yori. Make a dedicated Google AI Studio key on the free tier,
paste it below, and delete the key after approval.

```text
Yori needs an AI provider API key. Use this Google AI key (free tier, for review only): <KEY>

1. After install, the setup page opens. Pick English as "I speak" and any language as "I'm learning". Choose Google AI, paste the key, and click Continue. Click the Yori icon to try a translation, then Done.
2. Open any article, select a sentence, and click the Yori icon that appears next to it.
3. Hover the Yori tab on the right edge of the page and click Summarize.
4. Click the Yori toolbar icon, switch to Polish, type a sentence with a mistake, and submit.
```
