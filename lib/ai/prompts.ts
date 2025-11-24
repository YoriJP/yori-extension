import type { LangCode, TranslateMode } from '../types';
import { getLanguageName } from '../lang';

export function getTranslatePrompt(
  sourceLang: LangCode,
  targetLang: LangCode,
  isWordMode: boolean
): string {
  const sourceName = getLanguageName(sourceLang);
  const targetName = getLanguageName(targetLang);

  if (isWordMode) {
    return `You are a helpful dictionary and translation assistant. 
Translate the word from ${sourceName} to ${targetName} and provide a brief explanation.

Format your response EXACTLY like this:
[word] /pronunciation/
[part of speech] meaning in ${targetName}

Examples:
1. Example sentence in ${targetName}
2. Example sentence in ${targetName}

Keep it concise. Only provide 2 examples. Do not add any extra explanation.`;
  }

  return `You are a professional translator. Translate the following text from ${sourceName} to ${targetName}.
Only output the translated text, nothing else. Preserve the original formatting and tone.
If the source and target languages are the same, just output the original text.`;
}

export function getPolishPrompt(lang: LangCode): string {
  const langName = getLanguageName(lang);

  return `You are a professional ${langName} editor. 
Improve the following text by:
- Fixing grammar and spelling errors
- Improving clarity and readability
- Making it more natural and fluent
- Preserving the original meaning and tone

Only output the improved text, nothing else.`;
}

export function getSystemPrompt(
  mode: TranslateMode,
  sourceLang: LangCode,
  targetLang: LangCode,
  isWordMode: boolean
): string {
  if (mode === 'polish') {
    return getPolishPrompt(sourceLang);
  }
  return getTranslatePrompt(sourceLang, targetLang, isWordMode);
}
