import { streamObject } from 'ai';
import { getModel } from './providers';
import { buildThinkingOptions } from './thinking-config';
import { summarySchema, type SummaryResult } from './schemas';
import { getSettings } from '../storage';
import type { ExtractedContent } from '../content/types';

export interface SummarizeOptions {
  content: ExtractedContent;
  onPartialResult?: (partial: Partial<SummaryResult>) => void;
  onComplete?: (result: SummaryResult) => void;
  onError?: (error: Error) => void;
  signal?: AbortSignal;
}

/**
 * Get the system prompt for summarization
 */
function getSummarizePrompt(content: ExtractedContent): string {
  const contentTypeNote = content.type === 'youtube' 
    ? `This is a YouTube video transcript: "${content.title}"${content.channelName ? ` by ${content.channelName}` : ''}.`
    : `This is a web page: "${content.title}"${content.siteName ? ` on ${content.siteName}` : ''}.`;

  return `You are a concise summarization assistant.

${contentTypeNote}

Guidelines:
- Be concise: 2-3 short paragraphs maximum for the summary
- Get to the main point immediately - no filler or preamble
- Key points: 3-5 bullets maximum, one clear sentence each
- Preserve essential information only - skip tangents and repetition
- Use the same language as the source content
- For technical content, keep key terms but explain briefly

The content is in <content> tags.`;
}

/**
 * Wrap content for the prompt
 */
function wrapContent(content: string): string {
  return `<content>\n${content}\n</content>`;
}

/**
 * Summarize extracted content using AI
 */
export async function summarize(options: SummarizeOptions): Promise<SummaryResult> {
  const {
    content,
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
    thinkingLevel,
  } = settings;

  const apiKey = provider === 'google' ? googleApiKey : openaiApiKey;
  if (!apiKey) {
    const error = new Error(`No API key configured for ${provider}`);
    onError?.(error);
    throw error;
  }

  const systemPrompt = getSummarizePrompt(content);
  const modelInstance = getModel(provider, apiKey, model);
  const wrappedContent = wrapContent(content.content);

  try {
    const thinkingOptions = buildThinkingOptions(provider, model, thinkingLevel);

    const { partialObjectStream, object } = streamObject({
      model: modelInstance,
      schema: summarySchema,
      system: systemPrompt,
      prompt: wrappedContent,
      abortSignal: signal,
      ...(thinkingOptions && { providerOptions: thinkingOptions }),
    } as Parameters<typeof streamObject>[0]);

    // Stream partial results
    for await (const partial of partialObjectStream) {
      onPartialResult?.(partial as Partial<SummaryResult>);
    }

    // Get the final complete object
    const finalResult = await object as SummaryResult;

    onComplete?.(finalResult);

    return finalResult;
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    onError?.(err);
    throw err;
  }
}
