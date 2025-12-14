import { streamObject } from 'ai';
import { getModel } from './providers';
import { getSystemPrompt, getSchema, wrapUserInput, wrapContextWordInput, truncateContext } from './prompts';
import { buildThinkingOptions } from './thinking-config';
import { detectLanguage, isSingleWord, determineTargetLanguage } from '../lang';
import { getSettings } from '../storage';
import type { TranslateResult } from './schemas';
import type {
  LangCode,
  TranslateMode,
  ResponseStyle,
  TranslationFormality,
} from '../types';

export interface TranslateOptions {
  text: string;
  mode: TranslateMode;
  sourceLang?: LangCode;
  targetLang?: LangCode;
  responseStyle?: ResponseStyle;
  formality?: TranslationFormality;
  context?: string;
  contextLang?: LangCode;
  explainInLang?: LangCode;
  onPartialResult?: (partial: Partial<TranslateResult>) => void;
  onComplete?: (result: TranslateResult) => void;
  onError?: (error: Error) => void;
  signal?: AbortSignal;
}

export interface TranslateOutput {
  result: TranslateResult;
  sourceLang: LangCode;
  targetLang: LangCode;
  isWordMode: boolean;
  isContextMode: boolean;
}

export async function translate(options: TranslateOptions): Promise<TranslateOutput> {
  const {
    text,
    mode,
    context,
    onPartialResult,
    onComplete,
    onError,
    signal,
  } = options;

  const settings = await getSettings();
  const {
    provider,
    model,
    googleApiKey,
    openaiApiKey,
    nativeLanguage,
    learningLanguage,
    thinkingLevel,
    responseStyle: settingsResponseStyle,
    translationFormality: settingsFormality,
  } = settings;

  const responseStyle = options.responseStyle ?? settingsResponseStyle;
  const formality = options.formality ?? settingsFormality;

  const apiKey = provider === 'google' ? googleApiKey : openaiApiKey;
  if (!apiKey) {
    const error = new Error(`No API key configured for ${provider}`);
    onError?.(error);
    throw error;
  }

  if (!nativeLanguage || !learningLanguage) {
    const error = new Error('Please complete setup in extension settings');
    onError?.(error);
    throw error;
  }

  const sourceLang = options.sourceLang || detectLanguage(text);

  let targetLang = options.targetLang;
  if (!targetLang) {
    targetLang = determineTargetLanguage(sourceLang, nativeLanguage, learningLanguage);
  }

  if (mode === 'polish') {
    targetLang = sourceLang;
  }

  const isContextMode = mode === 'translate' && 
    !!context && 
    context.trim() !== text.trim() &&
    context.length > text.length;

  const isWordMode = mode === 'translate' && !isContextMode && isSingleWord(text);
  const contextLang = options.contextLang || (isContextMode ? detectLanguage(context) : sourceLang);
  const explainInLang = options.explainInLang || nativeLanguage;

  const systemPrompt = getSystemPrompt(
    mode, 
    sourceLang, 
    targetLang, 
    isWordMode, 
    responseStyle, 
    formality,
    explainInLang,
    isContextMode,
    contextLang
  );
  
  const schema = getSchema(mode, isWordMode, responseStyle, isContextMode);
  const modelInstance = getModel(provider, apiKey, model);
  
  let wrappedInput: string;
  if (isContextMode && context) {
    const truncatedContext = truncateContext(context, text);
    wrappedInput = wrapContextWordInput(truncatedContext, text);
  } else {
    wrappedInput = wrapUserInput(text);
  }

  try {
    const thinkingOptions = buildThinkingOptions(provider, model, thinkingLevel);

    const { partialObjectStream, object } = streamObject({
      model: modelInstance,
      schema,
      system: systemPrompt,
      prompt: wrappedInput,
      abortSignal: signal,
      ...(thinkingOptions && { providerOptions: thinkingOptions }),
    } as Parameters<typeof streamObject>[0]);

    for await (const partial of partialObjectStream) {
      onPartialResult?.(partial as Partial<TranslateResult>);
    }

    const finalResult = await object as TranslateResult;

    onComplete?.(finalResult);

    return {
      result: finalResult,
      sourceLang,
      targetLang,
      isWordMode,
      isContextMode,
    };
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

    const { object } = streamObject({
      model: modelInstance,
      schema: getSchema('translate', false, 'simple'),
      prompt: wrapUserInput('Hi'),
      ...(thinkingOptions && { providerOptions: thinkingOptions }),
    } as Parameters<typeof streamObject>[0]);

    await object;

    return true;
  } catch {
    return false;
  }
}
