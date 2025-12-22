import { streamObject } from 'ai';
import { getModel, buildThinkingOptions } from './providers';
import { summarySchema, type SummaryResult } from './schemas';
import { getSettings } from '../storage';
import { getPromptLanguage } from '../lang';
import type { ExtractedContent } from '../content/types';
import type { LangCode } from '../types';

export interface SummarizeContentOptions {
  content: ExtractedContent;
  onPartialResult?: (partial: Partial<SummaryResult>) => void;
  onComplete?: (result: SummaryResult) => void;
  onError?: (error: Error) => void;
  signal?: AbortSignal;
}

export interface SummarizeTextOptions {
  text: string;
  onPartialResult?: (partial: Partial<SummaryResult>) => void;
  onComplete?: (result: SummaryResult) => void;
  onError?: (error: Error) => void;
  signal?: AbortSignal;
}

/**
 * Get the system prompt for page/video content summarization
 */
function getContentSummarizePrompt(content: ExtractedContent, outputLang: LangCode): string {
  const contentTypeNote = content.type === 'youtube' 
    ? `This is a YouTube video transcript: "${content.title}"${content.channelName ? ` by ${content.channelName}` : ''}.`
    : `This is a web page: "${content.title}"${content.siteName ? ` on ${content.siteName}` : ''}.`;

  const langName = getPromptLanguage(outputLang);

  return `You are a concise summarization assistant.

${contentTypeNote}

Guidelines:
- Be concise: 2-3 short paragraphs maximum for the summary
- Get to the main point immediately - no filler or preamble
- Key points: 3-5 bullets maximum, one clear sentence each
- Preserve essential information only - skip tangents and repetition
- Write your response in ${langName}
- For technical content, keep key terms but explain briefly

The content is in <content> tags.`;
}

/**
 * Get the system prompt for raw text summarization
 */
function getTextSummarizePrompt(outputLang: LangCode): string {
  const langName = getPromptLanguage(outputLang);

  return `You are a concise summarization assistant.

Guidelines:
- Be concise: 2-3 short paragraphs maximum for the summary
- Get to the main point immediately - no filler or preamble
- Key points: 3-5 bullets maximum, one clear sentence each
- Preserve essential information only - skip tangents and repetition
- Write your response in ${langName}
- For technical content, keep key terms but explain briefly

The text to summarize is in <content> tags.`;
}

/**
 * Wrap content for the prompt
 */
function wrapContent(content: string): string {
  return `<content>\n${content}\n</content>`;
}

/**
 * Core summarization logic shared between content and text summarization
 */
async function performSummarization(
  systemPrompt: string,
  textContent: string,
  options: {
    onPartialResult?: (partial: Partial<SummaryResult>) => void;
    onComplete?: (result: SummaryResult) => void;
    onError?: (error: Error) => void;
    signal?: AbortSignal;
  }
): Promise<SummaryResult> {
  const { onPartialResult, onComplete, onError, signal } = options;

  const settings = await getSettings();
  const { provider, model, apiKeys, baseUrl, thinkingLevel } = settings;

  const apiKey = apiKeys[provider];
  if (!apiKey) {
    const error = new Error(`No API key configured for ${provider}`);
    onError?.(error);
    throw error;
  }

  const modelInstance = getModel(provider, apiKey, model, baseUrl);
  const wrappedContent = wrapContent(textContent);

  try {
    const thinkingOptions = buildThinkingOptions(provider, model, thinkingLevel);

    const { fullStream, object } = streamObject({
      model: modelInstance,
      schema: summarySchema,
      system: systemPrompt,
      prompt: wrappedContent,
      abortSignal: signal,
      ...(thinkingOptions && { providerOptions: thinkingOptions }),
    } as Parameters<typeof streamObject>[0]);

    for await (const part of fullStream) {
      if (part.type === 'object') {
        onPartialResult?.(part.object as Partial<SummaryResult>);
      } else if (part.type === 'error') {
        throw part.error;
      }
    }

    const finalResult = await object as SummaryResult;
    onComplete?.(finalResult);
    return finalResult;
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    onError?.(err);
    throw err;
  }
}

/**
 * Summarize extracted page/video content using AI
 */
export async function summarizeContent(options: SummarizeContentOptions): Promise<SummaryResult> {
  const { content, ...rest } = options;
  const settings = await getSettings();
  const outputLang = settings.nativeLanguage || 'en';
  const systemPrompt = getContentSummarizePrompt(content, outputLang);
  
  return performSummarization(systemPrompt, content.content, rest);
}

/**
 * Summarize raw text using AI
 */
export async function summarizeText(options: SummarizeTextOptions): Promise<SummaryResult> {
  const { text, ...rest } = options;
  const settings = await getSettings();
  const outputLang = settings.nativeLanguage || 'en';
  const systemPrompt = getTextSummarizePrompt(outputLang);
  
  return performSummarization(systemPrompt, text, rest);
}

/**
 * @deprecated Use summarizeContent instead
 */
export const summarize = summarizeContent;
