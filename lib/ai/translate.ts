import { streamText } from 'ai';
import { getModel } from './providers';
import { getSystemPrompt } from './prompts';
import { buildThinkingOptions } from './thinking-config';
import { detectLanguage, isSingleWord } from '../lang';
import { getSettings } from '../storage';
import type { LangCode, TranslateMode } from '../types';

export interface TranslateOptions {
  text: string;
  mode: TranslateMode;
  sourceLang?: LangCode;
  targetLang?: LangCode;
  onChunk?: (chunk: string) => void;
  onComplete?: (fullText: string) => void;
  onError?: (error: Error) => void;
  signal?: AbortSignal;
}

export interface TranslateResult {
  text: string;
  sourceLang: LangCode;
  targetLang: LangCode;
  isWordMode: boolean;
}

export async function translate(options: TranslateOptions): Promise<TranslateResult> {
  const { text, mode, onChunk, onComplete, onError, signal } = options;

  const settings = await getSettings();
  const { provider, model, googleApiKey, openaiApiKey, primaryLanguage, thinkingLevel } = settings;

  const apiKey = provider === 'google' ? googleApiKey : openaiApiKey;
  if (!apiKey) {
    const error = new Error(`No API key configured for ${provider}`);
    onError?.(error);
    throw error;
  }

  const sourceLang = options.sourceLang || detectLanguage(text);

  let targetLang = options.targetLang;
  if (!targetLang) {
    if (sourceLang === primaryLanguage) {
      targetLang = primaryLanguage === 'en' ? 'zh-Hans' : 'en';
    } else {
      targetLang = primaryLanguage;
    }
  }

  if (mode === 'polish') {
    targetLang = sourceLang;
  }

  const isWordMode = mode === 'translate' && isSingleWord(text);
  const systemPrompt = getSystemPrompt(mode, sourceLang, targetLang, isWordMode);
  const modelInstance = getModel(provider, apiKey, model);

  let fullText = '';

  try {
    const thinkingOptions = buildThinkingOptions(provider, model, thinkingLevel);

    const result = streamText({
      model: modelInstance,
      system: systemPrompt,
      prompt: text,
      abortSignal: signal,
      ...(thinkingOptions && { providerOptions: thinkingOptions as any }),
    });

    for await (const chunk of result.textStream) {
      fullText += chunk;
      onChunk?.(chunk);
    }

    onComplete?.(fullText);

    return { text: fullText, sourceLang, targetLang, isWordMode };
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    onError?.(err);
    throw err;
  }
}

export async function validateApiKey(
  provider: 'google' | 'openai',
  apiKey: string
): Promise<boolean> {
  try {
    const model = provider === 'google' ? 'gemini-2.5-flash' : 'gpt-4.1-mini';
    const modelInstance = getModel(provider, apiKey, model);
    const thinkingOptions = buildThinkingOptions(provider, model, 'off');

    const result = streamText({
      model: modelInstance,
      prompt: 'Hi',
      ...(thinkingOptions && { providerOptions: thinkingOptions as any }),
    });

    for await (const _ of result.textStream) {
      break;
    }

    return true;
  } catch {
    return false;
  }
}
