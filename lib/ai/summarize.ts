import { streamObject } from 'ai';
import type { ExtractedContent } from '../content/types';
import { getPromptLanguage } from '../lang';
import { getSettings } from '../storage';
import type { LangCode } from '../types';
import { buildThinkingOptions, getModel } from './providers';
import { type SummaryResult, summarySchema } from './schemas';

export type SummaryLength = 'short' | 'medium' | 'long';

export interface SummarizeContentOptions {
  content: ExtractedContent;
  length?: SummaryLength;
  onPartialResult?: (partial: Partial<SummaryResult>) => void;
  onComplete?: (result: SummaryResult) => void;
  onError?: (error: Error) => void;
  signal?: AbortSignal;
}

export interface SummarizeTextOptions {
  text: string;
  length?: SummaryLength;
  onPartialResult?: (partial: Partial<SummaryResult>) => void;
  onComplete?: (result: SummaryResult) => void;
  onError?: (error: Error) => void;
  signal?: AbortSignal;
}

/**
 * Intent-based length prompts (no hard limits - let AI decide based on content)
 */
const lengthPrompts: Record<SummaryLength, string> = {
  short: `Give me the essence only.
What is this about? What's the main takeaway?
Skip all supporting details, examples, and context.`,

  medium: `Cover the main points thoroughly.
Include the core argument, key supporting points, and conclusion.
Skip tangential details and excessive examples.
Use bullets when listing distinct points.`,

  long: `Be comprehensive.
Cover all significant points, arguments, examples, and nuances.
Include context and implications.
Structure with paragraphs and bullets as appropriate.`,
};

/**
 * Get the system prompt for page/video content summarization
 */
function getContentSummarizePrompt(
  content: ExtractedContent,
  outputLang: LangCode,
  length: SummaryLength = 'medium',
): string {
  const contentTypeNote =
    content.type === 'youtube'
      ? `This is a YouTube video transcript: "${content.title}"${content.channelName ? ` by ${content.channelName}` : ''}.`
      : `This is a web page: "${content.title}"${content.siteName ? ` on ${content.siteName}` : ''}.`;

  const langName = getPromptLanguage(outputLang);
  const lengthGuide = lengthPrompts[length];

  // YouTube-specific: instruct AI to cite timestamps
  const timestampNote =
    content.type === 'youtube'
      ? '\nThe transcript includes [MM:SS] timestamps. When referencing key moments, cite the timestamp.'
      : '';

  return `You are a summarization assistant.

${contentTypeNote}

${lengthGuide}
${timestampNote}

Format:
- Write in ${langName}
- Use markdown (bold, bullets, numbered lists) as appropriate
- No headers (no # or ##)
- Get to the point immediately - no "This video discusses..." or "This article is about..." openings

The content is in <content> tags.`;
}

/**
 * Get the system prompt for raw text summarization
 */
function getTextSummarizePrompt(outputLang: LangCode, length: SummaryLength = 'medium'): string {
  const langName = getPromptLanguage(outputLang);
  const lengthGuide = lengthPrompts[length];

  return `You are a summarization assistant.

${lengthGuide}

Format:
- Write in ${langName}
- Use markdown (bold, bullets, numbered lists) as appropriate
- No headers (no # or ##)
- Get to the point immediately - no preamble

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
  },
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

    const finalResult = (await object) as SummaryResult;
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
  const { content, length = 'medium', ...rest } = options;
  const settings = await getSettings();
  const outputLang = settings.nativeLanguage || 'en';
  const systemPrompt = getContentSummarizePrompt(content, outputLang, length);

  return performSummarization(systemPrompt, content.content, rest);
}

/**
 * Summarize raw text using AI
 */
export async function summarizeText(options: SummarizeTextOptions): Promise<SummaryResult> {
  const { text, length = 'medium', ...rest } = options;
  const settings = await getSettings();
  const outputLang = settings.nativeLanguage || 'en';
  const systemPrompt = getTextSummarizePrompt(outputLang, length);

  return performSummarization(systemPrompt, text, rest);
}

/**
 * @deprecated Use summarizeContent instead
 */
export const summarize = summarizeContent;
