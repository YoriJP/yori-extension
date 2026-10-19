import { LocalizedError } from '../i18n';
import { calculateTargetLang, detectLanguage, isSingleWord } from '../lang';
import { getSettings } from '../storage';
import type { LangCode, ResponseStyle, TranslateMode, TranslationFormality } from '../types';
import {
  getSchema,
  getSystemPrompt,
  truncateContext,
  wrapContextWordInput,
  wrapUserInput,
} from './prompts';
import type { TranslateResult } from './schemas';
import { streamStructured } from './stream';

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
  const { text, mode, context, onPartialResult, signal } = options;

  const settings = await getSettings();
  const {
    nativeLanguage,
    learningLanguage,
    responseStyle: settingsResponseStyle,
    translationFormality: settingsFormality,
  } = settings;

  const responseStyle = options.responseStyle ?? settingsResponseStyle;
  const formality = options.formality ?? settingsFormality;

  if (!nativeLanguage || !learningLanguage) {
    throw new LocalizedError('error.setupIncomplete');
  }

  const userLangs = [nativeLanguage, learningLanguage];
  const sourceLang = options.sourceLang || detectLanguage(text, userLangs);

  let targetLang = options.targetLang;
  if (!targetLang) {
    targetLang = calculateTargetLang(sourceLang, nativeLanguage, learningLanguage);
  }

  if (mode === 'polish') {
    targetLang = sourceLang;
  }

  const isContextMode =
    mode === 'translate' &&
    !!context &&
    context.trim() !== text.trim() &&
    context.length > text.length;

  const isWordMode = mode === 'translate' && !isContextMode && isSingleWord(text);
  const contextLang =
    options.contextLang || (isContextMode ? detectLanguage(context, userLangs) : sourceLang);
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
    contextLang,
  );

  const schema = getSchema(mode, isWordMode, responseStyle, isContextMode);
  const prompt =
    isContextMode && context
      ? wrapContextWordInput(truncateContext(context, text), text)
      : wrapUserInput(text);

  const result = await streamStructured<TranslateResult>({
    settings,
    schema,
    system: systemPrompt,
    prompt,
    signal,
    onPartialResult,
  });

  return { result, sourceLang, targetLang, isWordMode, isContextMode };
}
