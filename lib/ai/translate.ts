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
  // Context-aware word lookup params
  context?: string;        // The full sentence/paragraph containing the word
  contextLang?: LangCode;  // Language of the context
  explainInLang?: LangCode; // Language to explain in (user's native language)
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

  // Determine if this is context-aware word lookup
  // Context mode: we have context AND the context is different from just the text
  const isContextMode = mode === 'translate' && 
    !!context && 
    context.trim() !== text.trim() &&
    context.length > text.length;

  const isWordMode = mode === 'translate' && !isContextMode && isSingleWord(text);
  
  // For context mode, use the context language; otherwise detect from text
  const contextLang = options.contextLang || (isContextMode ? detectLanguage(context) : sourceLang);
  const explainInLang = options.explainInLang || nativeLanguage;

  const systemPrompt = getSystemPrompt(
    mode, 
    sourceLang, 
    targetLang, 
    isWordMode, 
    responseStyle, 
    formality,
    isContextMode,
    contextLang,
    explainInLang
  );
  
  const schema = getSchema(mode, isWordMode, responseStyle, isContextMode);
  const modelInstance = getModel(provider, apiKey, model);
  
  // Prepare input: context word format or regular text format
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

    // Stream partial results
    for await (const partial of partialObjectStream) {
      onPartialResult?.(partial as Partial<TranslateResult>);
    }

    // Get the final complete object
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
