import { streamObject } from 'ai';
import { getModel, buildThinkingOptions } from './providers';
import { getSystemPrompt, getSchema, wrapUserInput, wrapContextWordInput, truncateContext } from './prompts';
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
    apiKeys,
    baseUrl,
    nativeLanguage,
    learningLanguage,
    thinkingLevel,
    responseStyle: settingsResponseStyle,
    translationFormality: settingsFormality,
  } = settings;

  const responseStyle = options.responseStyle ?? settingsResponseStyle;
  const formality = options.formality ?? settingsFormality;

  const apiKey = apiKeys[provider];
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
  const modelInstance = getModel(provider, apiKey, model, baseUrl);
  
  let wrappedInput: string;
  if (isContextMode && context) {
    const truncatedContext = truncateContext(context, text);
    wrappedInput = wrapContextWordInput(truncatedContext, text);
  } else {
    wrappedInput = wrapUserInput(text);
  }

  try {
    const thinkingOptions = buildThinkingOptions(provider, model, thinkingLevel);

    let capturedError: Error | null = null;

    const { partialObjectStream } = streamObject({
      model: modelInstance,
      schema,
      system: systemPrompt,
      prompt: wrappedInput,
      abortSignal: signal,
      ...(thinkingOptions && { providerOptions: thinkingOptions }),
      onError: ({ error }) => {
        capturedError = error instanceof Error ? error : new Error(String(error));
      },
    } as Parameters<typeof streamObject>[0]);

    let finalResult: TranslateResult | undefined;
    for await (const partial of partialObjectStream) {
      onPartialResult?.(partial as Partial<TranslateResult>);
      finalResult = partial as TranslateResult;
    }

    if (!finalResult) {
      throw capturedError ?? new Error('Translation failed - no response received');
    }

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
