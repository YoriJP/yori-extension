import { LocalizedError } from '../i18n';
import {
  calculateTargetLang,
  detectLanguage,
  detectSource,
  isSingleWord,
  toLangCode,
} from '../lang';
import { getSettings } from '../storage';
import type {
  LangCode,
  ResponseStyle,
  SelectionContext,
  Settings,
  TranslateMode,
  TranslationFormality,
} from '../types';
import {
  getSchema,
  getSystemPrompt,
  getUnsureSourcePrompt,
  truncateContext,
  withSourceLang,
  wrapContextWordInput,
  wrapSentence,
  wrapUserInput,
} from './prompts';
import type { TranslateResult } from './schemas';
import { streamStructured } from './stream';

export interface TranslateOptions {
  text: string;
  mode: TranslateMode;
  sourceLang?: LangCode;
  targetLang?: LangCode;
  /** The pair the card opened with, which may since have changed in settings. */
  userLangs?: Pick<Settings, 'nativeLanguage' | 'learningLanguage'>;
  responseStyle?: ResponseStyle;
  formality?: TranslationFormality;
  /** Where the text was selected, for telling its language when `sourceLang` isn't set. */
  selectionContext?: SelectionContext;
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
  const { nativeLanguage, learningLanguage } = options.userLangs ?? settings;
  const { responseStyle: settingsResponseStyle, translationFormality: settingsFormality } =
    settings;

  const responseStyle = options.responseStyle ?? settingsResponseStyle;
  const formality = options.formality ?? settingsFormality;

  if (!nativeLanguage || !learningLanguage) {
    throw new LocalizedError('error.setupIncomplete');
  }

  const userLangs = [nativeLanguage, learningLanguage];
  const detection = options.sourceLang
    ? { lang: options.sourceLang, isAmbiguous: false }
    : detectSource(text, userLangs, options.selectionContext);
  const sourceLang = detection.lang;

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

  const asksSourceLang = mode === 'translate' && !isContextMode && detection.isAmbiguous;
  // Only words in Chinese characters can need their sentence: 勉強 is spelled the same in Chinese
  // and Japanese, while the AI can place a word like "bonjour" on its own.
  const sentence = /^(?:\p{Script=Han}|\P{L})+$/u.test(text)
    ? options.selectionContext?.sentence
    : '';

  const { sourceLang: reportedLang, ...result } = await streamStructured<
    TranslateResult & { sourceLang?: string }
  >({
    settings,
    schema: asksSourceLang ? withSourceLang(schema) : schema,
    system: asksSourceLang
      ? getUnsureSourcePrompt({
          sourceLang,
          targetLang,
          isTargetFixed: !!options.targetLang,
          nativeLang: nativeLanguage,
          learningLang: learningLanguage,
          explainInLang,
          formality,
          isWordMode,
          isEducational: responseStyle === 'educational',
        })
      : systemPrompt,
    prompt: asksSourceLang && sentence ? `${prompt}\n${wrapSentence(sentence)}` : prompt,
    signal,
    onPartialResult: ({ sourceLang: _, ...partial }) =>
      onPartialResult?.(partial as Partial<TranslateResult>),
  });

  // Models sometimes answer with something other than a listed code; the guess stands then.
  const actualLang = asksSourceLang ? toLangCode(reportedLang, userLangs) : null;
  if (actualLang && actualLang !== sourceLang) {
    return {
      result: result as TranslateResult,
      sourceLang: actualLang,
      targetLang:
        options.targetLang ?? calculateTargetLang(actualLang, nativeLanguage, learningLanguage),
      isWordMode,
      isContextMode,
    };
  }
  return { result: result as TranslateResult, sourceLang, targetLang, isWordMode, isContextMode };
}
